import { mkdir, readdir, readFile, rm, writeFile, stat } from 'node:fs/promises'
import path from 'node:path'

export const LIBRARY_KINDS = ['characters', 'personas', 'images']

export function libraryRoot(appRoot) {
  return path.join(appRoot, 'library')
}

export async function ensureLibraryDirs(appRoot) {
  for (const kind of LIBRARY_KINDS) {
    await mkdir(path.join(libraryRoot(appRoot), kind), { recursive: true })
  }
}

function assertKind(kind) {
  if (!LIBRARY_KINDS.includes(kind)) {
    const error = new Error(`Unknown library kind: ${kind}`)
    error.status = 400
    throw error
  }
}

function assertId(id) {
  if (!/^[a-zA-Z0-9._-]+$/.test(id) || id.includes('..')) {
    const error = new Error('Invalid library id')
    error.status = 400
    throw error
  }
}

function itemDir(appRoot, kind, id) {
  assertKind(kind)
  assertId(id)
  return path.join(libraryRoot(appRoot), kind, id)
}

export async function listLibraryItems(appRoot, kind) {
  assertKind(kind)
  await ensureLibraryDirs(appRoot)
  const dir = path.join(libraryRoot(appRoot), kind)
  const entries = await readdir(dir, { withFileTypes: true })
  const items = []
  for (const entry of entries) {
    if (!entry.isDirectory()) continue
    try {
      items.push(await readLibraryItem(appRoot, kind, entry.name))
    } catch {
      // Skip incomplete folders.
    }
  }
  return items
}

export async function readLibraryItem(appRoot, kind, id) {
  const dir = itemDir(appRoot, kind, id)
  const meta = JSON.parse(await readFile(path.join(dir, 'meta.json'), 'utf8'))
  let imageName = null
  try {
    const files = await readdir(dir)
    imageName = files.find((file) => file !== 'meta.json') ?? null
  } catch {
    imageName = null
  }
  return { id, kind, folder: id, meta, imageName }
}

export async function writeLibraryItem(appRoot, kind, id, payload) {
  const dir = itemDir(appRoot, kind, id)
  await mkdir(dir, { recursive: true })
  const meta = { ...(payload.meta ?? {}), id, kind, updatedAt: Date.now() }
  await writeFile(path.join(dir, 'meta.json'), JSON.stringify(meta, null, 2))
  if (payload.imageBase64) {
    const imageName = payload.imageName || 'image.bin'
    if (!/^[a-zA-Z0-9._-]+$/.test(imageName)) {
      const error = new Error('Invalid image name')
      error.status = 400
      throw error
    }
    await writeFile(path.join(dir, imageName), Buffer.from(payload.imageBase64, 'base64'))
  }
  return readLibraryItem(appRoot, kind, id)
}

export async function deleteLibraryItem(appRoot, kind, id) {
  const dir = itemDir(appRoot, kind, id)
  await rm(dir, { recursive: true, force: true })
}

export function mimeTypeFor(filename) {
  const lower = String(filename || '').toLowerCase()
  if (lower.endsWith('.png')) return 'image/png'
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg'
  if (lower.endsWith('.webp')) return 'image/webp'
  if (lower.endsWith('.gif')) return 'image/gif'
  if (lower.endsWith('.avif')) return 'image/avif'
  if (lower.endsWith('.bmp')) return 'image/bmp'
  if (lower.endsWith('.svg')) return 'image/svg+xml'
  return 'application/octet-stream'
}

export async function readLibraryImage(appRoot, kind, id) {
  const item = await readLibraryItem(appRoot, kind, id)
  if (!item.imageName) return null
  const filePath = path.join(itemDir(appRoot, kind, id), item.imageName)
  const info = await stat(filePath)
  if (!info.isFile()) return null
  return {
    name: item.imageName,
    bytes: await readFile(filePath),
  }
}

function sendJson(res, status, body) {
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.end(JSON.stringify(body))
}

async function readBody(req) {
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  if (!chunks.length) return {}
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}

export async function handleLibraryRequest(req, res, appRoot) {
  const url = new URL(req.url ?? '/', 'http://127.0.0.1')
  if (!url.pathname.startsWith('/api/library')) return false

  try {
    await ensureLibraryDirs(appRoot)
    if (url.pathname === '/api/library/status' && req.method === 'GET') {
      sendJson(res, 200, { ok: true, bridge: 'filesystem', root: libraryRoot(appRoot) })
      return true
    }

    const parts = url.pathname.split('/').filter(Boolean)
    // api / library / kind / id? / image?
    const kind = parts[2]
    const id = parts[3]
    const leaf = parts[4]

    if (kind && !id && req.method === 'GET') {
      sendJson(res, 200, { items: await listLibraryItems(appRoot, kind) })
      return true
    }

    if (kind && id && leaf === 'image' && req.method === 'GET') {
      const image = await readLibraryImage(appRoot, kind, id)
      if (!image) {
        sendJson(res, 404, { error: 'Image not found' })
        return true
      }
      res.statusCode = 200
      res.setHeader('content-type', mimeTypeFor(image.name))
      res.end(image.bytes)
      return true
    }

    if (kind && id && req.method === 'GET') {
      sendJson(res, 200, await readLibraryItem(appRoot, kind, id))
      return true
    }

    if (kind && id && (req.method === 'PUT' || req.method === 'POST')) {
      const payload = await readBody(req)
      sendJson(res, 200, await writeLibraryItem(appRoot, kind, id, payload))
      return true
    }

    if (kind && id && req.method === 'DELETE') {
      await deleteLibraryItem(appRoot, kind, id)
      sendJson(res, 200, { ok: true })
      return true
    }

    sendJson(res, 404, { error: 'Unknown library route' })
    return true
  } catch (error) {
    const { printErrorBlock } = await import('./error-log.mjs')
    printErrorBlock({
      source: 'library',
      message: error instanceof Error ? error.message : 'Library bridge failed',
      status: error.status ?? 500,
      stack: error instanceof Error ? error.stack : '',
    })
    sendJson(res, error.status ?? 500, { error: error instanceof Error ? error.message : 'Library bridge failed' })
    return true
  }
}
