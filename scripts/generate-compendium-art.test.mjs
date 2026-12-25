import { mkdtemp, writeFile, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { verifyCompendiumPrompts } from './verify-compendium-prompts.mjs'
import { buildNovelAiPayload, parseArgs, runGenerator, selectEntries, loadPromptPack, unzipFirstImage } from './generate-compendium-art.mjs'
import { artFilename, buildArtManifest, handleCompendiumArtRequest } from './compendium-art-fs.mjs'
import { packCompendiumArt } from './pack-compendium-art.mjs'
import { extractZip } from './download-compendium-art.mjs'

describe('compendium prompt verifier', () => {
  it('accepts the generated 1,400-entry pack', () => {
    const result = verifyCompendiumPrompts()
    expect(result.errors).toEqual([])
    expect(result.ok).toBe(true)
    expect(result.count).toBe(1400)
  })
})

describe('NovelAI batch generator', () => {
  it('parses CLI flags and builds a V5 1024 payload', () => {
    const options = parseArgs(['--category', 'monsters', '--limit', '2', '--dry-run', '--steps', '28', '--model', 'nai-diffusion-5-full'])
    expect(options.category).toBe('monsters')
    expect(options.limit).toBe(2)
    expect(options.dryRun).toBe(true)
    const payload = buildNovelAiPayload({
      prompt: 'dark fantasy anime, aboleth',
      negative: 'text, watermark',
      model: 'nai-diffusion-5-full',
      steps: 28,
      width: 1024,
      height: 1024,
    })
    expect(payload.parameters.width).toBe(1024)
    expect(payload.parameters.height).toBe(1024)
    expect(payload.parameters.steps).toBe(28)
    expect(payload.parameters.params_version).toBe(4)
    expect(payload.parameters.v4_prompt.caption.base_caption).toContain('aboleth')
  })

  it('dry-runs a limited category without an API key', async () => {
    const pack = loadPromptPack()
    expect(selectEntries(pack, 'classes').length).toBe(12)
    const result = await runGenerator({ category: 'classes', limit: 2, dryRun: true, yes: true, delay: 0 })
    expect(result.ok).toBe(true)
    expect(result.total).toBe(2)
    expect(result.results.every((item) => item.dryRun)).toBe(true)
  })

  it('unpacks a stored PNG from a NovelAI-style zip', () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    expect(unzipFirstImage(png)[0]).toBe(0x89)
  })
})

describe('compendium art files', () => {
  it('loads a webp manifest and serves art through the API helper', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'vq-art-'))
    const sharp = (await import('sharp')).default
    await writeFile(path.join(dir, 'keep'), '')
    const { mkdir } = await import('node:fs/promises')
    await mkdir(path.join(dir, 'compendium-art'), { recursive: true })
    const webp = await sharp({ create: { width: 32, height: 32, channels: 3, background: '#442266' } }).webp().toBuffer()
    await writeFile(path.join(dir, 'compendium-art', artFilename('monsters', 'aboleth')), webp)
    const manifest = await buildArtManifest(dir)
    expect(manifest.files['monsters:aboleth']).toBe('monsters__aboleth.webp')

    const chunks = []
    const res = {
      statusCode: 0,
      headers: {},
      setHeader(key, value) { this.headers[key] = value },
      end(body) { if (body) chunks.push(body) },
    }
    const handled = await handleCompendiumArtRequest({ url: '/api/compendium-art/manifest.json', method: 'GET' }, res, dir)
    expect(handled).toBe(true)
    expect(res.statusCode).toBe(200)
  })

  it('packs and extracts a tiny art zip', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'vq-pack-'))
    const { mkdir } = await import('node:fs/promises')
    await mkdir(path.join(dir, 'compendium-art'), { recursive: true })
    await writeFile(path.join(dir, 'compendium-art', 'README.md'), 'art pack\n')
    const packed = await packCompendiumArt(dir, path.join(dir, 'compendium-art-pack.zip'))
    expect(packed.files).toBeGreaterThan(0)
    const extracted = await extractZip(await readFile(packed.outFile), path.join(dir, 'out'))
    expect(extracted).toBeGreaterThan(0)
  })
})
