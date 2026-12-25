import { createServer } from 'node:http'
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { ensureLibraryDirs, handleLibraryRequest } from './library-fs.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const appRoot = path.resolve(here, '..')
const distRoot = path.join(appRoot, 'dist')
const port = Number(process.env.PORT || 4173)
const host = process.env.HOST || '127.0.0.1'

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
}

function safeJoin(root, requestPath) {
  const decoded = decodeURIComponent(requestPath.split('?')[0])
  const resolved = path.normalize(path.join(root, decoded))
  if (!resolved.startsWith(root)) return null
  return resolved
}

async function serveStatic(req, res) {
  const urlPath = req.url === '/' ? '/index.html' : req.url ?? '/index.html'
  let filePath = safeJoin(distRoot, urlPath)
  if (!filePath) {
    res.statusCode = 400
    res.end('Bad path')
    return
  }
  try {
    const info = await stat(filePath)
    if (info.isDirectory()) filePath = path.join(filePath, 'index.html')
  } catch {
    filePath = path.join(distRoot, 'index.html')
  }
  const ext = path.extname(filePath)
  res.statusCode = 200
  res.setHeader('content-type', MIME[ext] || 'application/octet-stream')
  createReadStream(filePath).pipe(res)
}

await ensureLibraryDirs(appRoot)

const server = createServer(async (req, res) => {
  if (await handleLibraryRequest(req, res, appRoot)) return
  await serveStatic(req, res)
})

server.listen(port, host, () => {
  console.log(`Vespera Quill v0.0.1 running at http://${host}:${port}`)
  console.log(`Library folders: ${path.join(appRoot, 'library')}`)
})
