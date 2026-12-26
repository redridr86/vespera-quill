#!/usr/bin/env node
import { createInterface } from 'node:readline'
import { existsSync, readFileSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { inflateRawSync } from 'node:zlib'
import { artFilename, ensureArtDir, writeArtManifest } from './compendium-art-fs.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..')
const PROMPT_PATH = path.join(root, 'src/data/compendium-prompts.json')
const ART_DIR = path.join(root, 'compendium-art')
const NAI_URL = 'https://image.novelai.net/ai/generate-image'

const CATEGORY_ALIASES = {
  all: 'all',
  backgrounds: 'backgrounds',
  classes: 'classes',
  subclasses: 'subclasses',
  species: 'species',
  monsters: 'monsters',
  spells: 'spells',
  'magic-items': 'magicItems',
  magicitems: 'magicItems',
  magicItems: 'magicItems',
  equipment: 'equipment',
  feats: 'feats',
  conditions: 'conditions',
  rules: 'rules',
  glossary: 'glossary',
}

export function parseArgs(argv) {
  const options = {
    category: null,
    limit: null,
    model: 'nai-diffusion-5-full',
    steps: 28,
    delay: 1500,
    overwrite: false,
    dryRun: false,
    tokenFile: null,
    pack: false,
    help: false,
    yes: false,
  }
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    const next = () => argv[++i]
    if (arg === '--category' || arg === '-c') options.category = next()
    else if (arg === '--limit' || arg === '-n') options.limit = Number(next())
    else if (arg === '--model') options.model = next()
    else if (arg === '--steps') options.steps = Number(next())
    else if (arg === '--delay') options.delay = Number(next())
    else if (arg === '--overwrite') options.overwrite = true
    else if (arg === '--dry-run') options.dryRun = true
    else if (arg === '--token-file') options.tokenFile = next()
    else if (arg === '--pack') options.pack = true
    else if (arg === '--yes' || arg === '-y') options.yes = true
    else if (arg === '--help' || arg === '-h') options.help = true
  }
  return options
}

export function novelAiModelFamily(model) {
  const id = String(model || '').toLowerCase()
  if (id.includes('diffusion-5') || id.includes('nai-diffusion-5')) return 'v5'
  if (id.includes('4.5') || id.includes('4-5')) return 'v45'
  if (id.includes('diffusion-4') || id.includes('nai-diffusion-4')) return 'v4'
  return 'v3'
}

function caption(text) {
  return { base_caption: text, char_captions: [] }
}

export function buildNovelAiPayload({ prompt, negative, model, steps, seed = -1, width = 1024, height = 1024 }) {
  const family = novelAiModelFamily(model)
  const parameters = {
    params_version: family === 'v5' ? 4 : 3,
    width,
    height,
    scale: 5,
    sampler: 'k_euler_ancestral',
    steps,
    seed: seed < 0 ? Math.floor(Math.random() * 2 ** 32) : seed,
    n_samples: 1,
    ucPreset: 0,
    qualityToggle: true,
    negative_prompt: negative,
    cfg_rescale: 0,
    noise_schedule: family === 'v3' ? 'native' : 'karras',
    dynamic_thresholding: false,
  }
  if (family === 'v3') {
    parameters.sm = false
    parameters.sm_dyn = false
  } else {
    parameters.v4_prompt = { caption: caption(prompt), use_coords: false, use_order: true }
    parameters.v4_negative_prompt = { caption: caption(negative), legacy_uc: false }
    parameters.legacy_v3_extend = false
    parameters.prefer_brownian = true
    parameters.deliberate_euler_ancestral_bug = false
    parameters.use_coords = false
    parameters.characterPrompts = []
  }
  return { input: prompt, model, action: 'generate', parameters }
}

function readU32(bytes, offset) {
  return bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16) | (bytes[offset + 3] << 24)
}

function findEocd(bytes) {
  for (let i = bytes.length - 22; i >= 0; i -= 1) {
    if (bytes[i] === 0x50 && bytes[i + 1] === 0x4b && bytes[i + 2] === 0x05 && bytes[i + 3] === 0x06) return i
  }
  return -1
}

export function unzipFirstImage(buffer) {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer)
  if (bytes[0] === 0x89 && bytes[1] === 0x50) return Buffer.from(bytes)
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return Buffer.from(bytes)
  const eocd = findEocd(bytes)
  const entries = []
  if (eocd >= 0) {
    const count = bytes[eocd + 10] | (bytes[eocd + 11] << 8)
    let offset = readU32(bytes, eocd + 16)
    for (let i = 0; i < count && offset + 46 <= bytes.length; i += 1) {
      if (!(bytes[offset] === 0x50 && bytes[offset + 1] === 0x4b && bytes[offset + 2] === 0x01 && bytes[offset + 3] === 0x02)) break
      const method = bytes[offset + 10] | (bytes[offset + 11] << 8)
      const compressed = readU32(bytes, offset + 20)
      const nameLen = bytes[offset + 28] | (bytes[offset + 29] << 8)
      const extraLen = bytes[offset + 30] | (bytes[offset + 31] << 8)
      const commentLen = bytes[offset + 32] | (bytes[offset + 33] << 8)
      const localOffset = readU32(bytes, offset + 42)
      const name = new TextDecoder().decode(bytes.slice(offset + 46, offset + 46 + nameLen))
      entries.push({ name, method, compressed, localOffset })
      offset += 46 + nameLen + extraLen + commentLen
    }
  }
  for (const entry of entries) {
    if (entry.name && !/\.(png|jpg|jpeg|webp)$/i.test(entry.name) && entry.name.includes('.')) continue
    const local = entry.localOffset
    if (local + 30 > bytes.length) continue
    const nameLen = bytes[local + 26] | (bytes[local + 27] << 8)
    const extraLen = bytes[local + 28] | (bytes[local + 29] << 8)
    const dataStart = local + 30 + nameLen + extraLen
    const data = bytes.slice(dataStart, dataStart + entry.compressed)
    if (entry.method === 0) return Buffer.from(data)
    if (entry.method === 8) return Buffer.from(inflateRawSync(data))
  }
  throw new Error('NovelAI response did not contain an image.')
}

export function redactSecrets(text, token) {
  let out = String(text || '')
  if (token) out = out.split(token).join('[redacted]')
  return out.replace(/Bearer\s+[A-Za-z0-9._\-]+/gi, 'Bearer [redacted]')
}

function loadDotEnv(file) {
  if (!existsSync(file)) return {}
  const env = {}
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eq = trimmed.indexOf('=')
    if (eq < 1) continue
    env[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '')
  }
  return env
}

export function resolveToken({ tokenFile } = {}) {
  if (process.env.NOVELAI_API_KEY) return process.env.NOVELAI_API_KEY.trim()
  if (tokenFile && existsSync(tokenFile)) return readFileSync(tokenFile, 'utf8').trim()
  const local = loadDotEnv(path.join(root, '.env.local'))
  if (local.NOVELAI_API_KEY) return local.NOVELAI_API_KEY.trim()
  const env = loadDotEnv(path.join(root, '.env'))
  if (env.NOVELAI_API_KEY) return env.NOVELAI_API_KEY.trim()
  return ''
}

function ask(question, { hidden = false } = {}) {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout })
    if (hidden && process.stdin.isTTY) {
      const stdin = process.stdin
      const onData = (char) => {
        const str = String(char)
        if (str === '\n' || str === '\r' || str === '\u0004') stdin.removeListener('data', onData)
        else process.stdout.write('*')
      }
      stdin.on('data', onData)
    }
    rl.question(question, (answer) => {
      rl.close()
      if (hidden) process.stdout.write('\n')
      resolve(String(answer || '').trim())
    })
  })
}

async function promptForToken() {
  console.log('NovelAI API key was not found in NOVELAI_API_KEY, --token-file, or .env.local.')
  const token = await ask('Paste your NovelAI API key (input is hidden): ', { hidden: true })
  return token
}

export function loadPromptPack(file = PROMPT_PATH) {
  return JSON.parse(readFileSync(file, 'utf8'))
}

export function selectEntries(pack, category = 'all', limit = null) {
  const key = CATEGORY_ALIASES[category] || category
  const collections = key === 'all' ? Object.keys(pack.collections) : [key]
  const entries = collections.flatMap((name) => pack.collections[name] || [])
  return Number.isFinite(limit) && limit > 0 ? entries.slice(0, limit) : entries
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function convertToWebp(pngBuffer, dest) {
  try {
    const sharp = (await import('sharp')).default
    await sharp(pngBuffer).resize(1024, 1024, { fit: 'cover' }).webp({ quality: 86 }).toFile(dest)
    return
  } catch (error) {
    throw new Error(`WebP conversion failed. Run npm install so sharp is available. ${error instanceof Error ? error.message : error}`)
  }
}

async function generateOne({ token, entry, pack, model, steps }) {
  const style = pack.styles[entry.styleKey] || pack.styles.fantasy_anime
  const prompt = entry.prompt || `${style.prompt}, ${entry.visualPrompt}`
  const negative = entry.negativePrompt || style.negativePrompt
  const payload = buildNovelAiPayload({ prompt, negative, model, steps, width: 1024, height: 1024 })
  let attempt = 0
  while (attempt < 6) {
    attempt += 1
    const res = await fetch(NAI_URL, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    })
    if (res.status === 429 || res.status >= 500) {
      const wait = Math.min(30000, 1000 * 2 ** attempt)
      console.log(`  retry ${attempt} after HTTP ${res.status}, waiting ${wait}ms`)
      await sleep(wait)
      continue
    }
    if (!res.ok) {
      const detail = redactSecrets(await res.text(), token).slice(0, 240)
      throw new Error(`NovelAI HTTP ${res.status}${detail ? `: ${detail}` : ''}`)
    }
    return unzipFirstImage(Buffer.from(await res.arrayBuffer()))
  }
  throw new Error('NovelAI kept returning 429/5xx after retries.')
}

async function interactiveMenu(options) {
  if (options.category || options.dryRun || options.yes || !process.stdin.isTTY) return options
  console.log('Vespera Quill compendium art generator')
  console.log('1) all   2) monsters   3) classes   4) spells   5) magic-items   6) equipment')
  const choice = await ask('Choose a category [1]: ')
  const map = { '': 'all', 1: 'all', 2: 'monsters', 3: 'classes', 4: 'spells', 5: 'magic-items', 6: 'equipment' }
  options.category = map[choice] || choice || 'all'
  const limit = await ask('Limit how many images? [all]: ')
  if (limit) options.limit = Number(limit)
  return options
}

export async function runGenerator(rawOptions = {}) {
  const options = { ...parseArgs([]), ...rawOptions }
  if (options.help) {
    console.log(`Usage: node scripts/generate-compendium-art.mjs [options]
  --category all|monsters|classes|spells|magic-items|equipment|...
  --limit N
  --model nai-diffusion-5-full
  --steps 28
  --delay 1500
  --overwrite
  --dry-run
  --token-file path
  --pack
  --yes`)
    return { ok: true, help: true }
  }
  if (options.pack) {
    const { packCompendiumArt } = await import('./pack-compendium-art.mjs')
    const packed = await packCompendiumArt(root)
    console.log(`Packed art into ${packed.outFile}`)
    return { ok: true, packed }
  }

  await interactiveMenu(options)
  const pack = loadPromptPack()
  const category = options.category || 'all'
  options.category = category
  const entries = selectEntries(pack, category, options.limit)
  await ensureArtDir(root)
  await mkdir(ART_DIR, { recursive: true })

  let token = ''
  if (!options.dryRun) {
    token = resolveToken(options)
    if (!token) token = await promptForToken()
    if (!token) throw new Error('A NovelAI API key is required unless --dry-run is set.')
  }

  const total = entries.length
  let done = 0
  let saved = 0
  let skipped = 0
  const results = []

  for (const entry of entries) {
    done += 1
    const filename = artFilename(entry.collection, entry.id)
    const dest = path.join(ART_DIR, filename)
    const label = `${entry.collection}/${entry.id}`
    if (!options.overwrite && existsSync(dest)) {
      skipped += 1
      console.log(`[${done}/${total}] ${label} -> skip existing ${filename}`)
      results.push({ id: entry.id, skipped: true })
      continue
    }
    if (options.dryRun) {
      console.log(`[${done}/${total}] ${label} -> dry-run ${filename} (${entry.styleKey})`)
      results.push({ id: entry.id, dryRun: true, filename, styleKey: entry.styleKey })
      continue
    }
    try {
      const png = await generateOne({ token, entry, pack, model: options.model, steps: options.steps })
      await convertToWebp(png, dest)
      const size = (await readFile(dest)).length
      saved += 1
      console.log(`[${done}/${total}] ${label} -> saved ${Math.max(1, Math.round(size / 1024))} KB`)
      results.push({ id: entry.id, saved: true, filename, size })
      await writeArtManifest(root)
    } catch (error) {
      const message = redactSecrets(error instanceof Error ? error.message : String(error), token)
      console.error(`[${done}/${total}] ${label} -> error: ${message}`)
      results.push({ id: entry.id, error: message })
    }
    if (options.delay > 0) await sleep(options.delay)
  }

  await writeArtManifest(root)
  console.log(`Done. saved=${saved} skipped=${skipped} dryRun=${options.dryRun ? total - skipped : 0} total=${total}`)
  return { ok: true, saved, skipped, total, results }
}

const isDirect = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isDirect) {
  runGenerator(parseArgs(process.argv.slice(2))).catch((error) => {
    console.error(redactSecrets(error instanceof Error ? error.message : String(error)))
    process.exit(1)
  })
}
