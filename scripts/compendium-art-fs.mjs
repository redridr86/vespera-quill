import { createReadStream } from 'node:fs'
import { mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'

const MIME = {
  '.json': 'application/json; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
}

export function artFilename(collection, id) {
  const folder = collection === 'magicItems' ? 'magic-items' : collection
  return `${folder}__${id}.webp`
}

export function artKey(collection, id) {
  return `${collection}:${id}`
}

export function parseArtFilename(filename) {
  const match = String(filename || '').match(/^([a-z0-9-]+)__([a-zA-Z0-9._-]+)\.webp$/i)
  if (!match) return null
  const collection = match[1] === 'magic-items' ? 'magicItems' : match[1]
  return { collection, id: match[2], filename: match[0] }
}

function safeArtName(name) {
  const base = path.basename(String(name || ''))
  if (!base || base !== name || base.includes('..')) return null
  if (base === 'manifest.json') return base
  if (!/^[a-zA-Z0-9._-]+\.webp$/i.test(base)) return null
  return base
}

export function artRoots(appRoot) {
  return [
    path.join(appRoot, 'compendium-art'),
    path.join(appRoot, 'public', 'compendium-art'),
    path.join(appRoot, 'dist', 'compendium-art'),
  ]
}

export async function ensureArtDir(appRoot) {
  await mkdir(path.join(appRoot, 'compendium-art'), { recursive: true })
}

export async function findArtFile(appRoot, filename) {
  const safe = safeArtName(filename)
  if (!safe) return null
  for (const root of artRoots(appRoot)) {
    const filePath = path.join(root, safe)
    try {
      const info = await stat(filePath)
      if (info.isFile()) return filePath
    } catch {
      // try next root
    }
  }
  return null
}

export async function buildArtManifest(appRoot) {
  const files = {}
  for (const root of artRoots(appRoot)) {
    let names = []
    try {
      names = await readdir(root)
    } catch {
      continue
    }
    for (const name of names) {
      const parsed = parseArtFilename(name)
      if (!parsed) continue
      files[artKey(parsed.collection, parsed.id)] = parsed.filename
    }
  }
  return {
    version: 1,
    generatedAt: new Date().toISOString(),
    count: Object.keys(files).length,
    files,
  }
}

export async function writeArtManifest(appRoot) {
  await ensureArtDir(appRoot)
  const manifest = await buildArtManifest(appRoot)
  await writeFile(path.join(appRoot, 'compendium-art', 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`)
  return manifest
}

export async function handleCompendiumArtRequest(req, res, appRoot) {
  const url = new URL(req.url ?? '/', 'http://127.0.0.1')
  if (!url.pathname.startsWith('/api/compendium-art')) return false
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.statusCode = 405
    res.end('Use GET')
    return true
  }
  const rest = decodeURIComponent(url.pathname.slice('/api/compendium-art'.length).replace(/^\/+/, ''))
  if (!rest || rest === 'manifest.json') {
    const manifest = await buildArtManifest(appRoot)
    res.statusCode = 200
    res.setHeader('content-type', MIME['.json'])
    res.setHeader('cache-control', 'no-cache')
    res.end(JSON.stringify(manifest))
    return true
  }
  const filePath = await findArtFile(appRoot, rest)
  if (!filePath) {
    res.statusCode = 404
    res.end('Not found')
    return true
  }
  const ext = path.extname(filePath)
  res.statusCode = 200
  res.setHeader('content-type', MIME[ext] || 'application/octet-stream')
  res.setHeader('cache-control', 'public, max-age=3600')
  if (req.method === 'HEAD') {
    res.end()
    return true
  }
  createReadStream(filePath).pipe(res)
  return true
}

export async function artDirIsEmpty(appRoot) {
  const dir = path.join(appRoot, 'compendium-art')
  try {
    const names = await readdir(dir)
    return !names.some((name) => name.endsWith('.webp'))
  } catch {
    return true
  }
}

export async function readLocalManifest(appRoot) {
  try {
    return JSON.parse(await readFile(path.join(appRoot, 'compendium-art', 'manifest.json'), 'utf8'))
  } catch {
    return buildArtManifest(appRoot)
  }
}
