import { createServer } from 'node:http'
import { createReadStream, readFileSync } from 'node:fs'
import { stat } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { ensureLibraryDirs, handleLibraryRequest } from './library-fs.mjs'
import { handleProxyRequest } from './proxy.mjs'
import { handleLogErrorRequest } from './log-error.mjs'
import { handleWebSearchRequest } from './web-search.mjs'
import { handleChatSearchRequest } from './chat-search.mjs'
import { handleFetchImageRequest } from './fetch-image.mjs'
import { handleCompendiumPromptRequest } from './compendium-prompt.mjs'
import { ensureArtDir, handleCompendiumArtRequest } from './compendium-art-fs.mjs'
import { printErrorBlock } from './error-log.mjs'
import { seedDemoLibrary } from './seed-library.mjs'
import { handleSettingsRequest } from './settings-fs.mjs'
import { handleUserDataRequest } from './userdata-fs.mjs'
import { handleEmbedRequest } from './embed-server.mjs'
import { handleEnvConnectionRequest } from './env-connection.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const appRoot = path.resolve(here, '..')
const distRoot = path.join(appRoot, 'dist')
const port = Number(process.env.PORT || 4173)
const host = process.env.HOST || '127.0.0.1'
const APP_VERSION = JSON.parse(readFileSync(path.join(appRoot, 'package.json'), 'utf8')).version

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
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
}

function safeJoin(root, requestPath) {
  const decoded = decodeURIComponent(String(requestPath || '/').split('?')[0])
  const relative = decoded.replace(/^[/\\]+/, '')
  const resolved = path.normalize(path.join(root, relative))
  const rootNorm = path.normalize(root)
  const resolvedCmp = process.platform === 'win32' ? resolved.toLowerCase() : resolved
  const rootCmp = process.platform === 'win32' ? rootNorm.toLowerCase() : rootNorm
  if (resolvedCmp !== rootCmp && !resolvedCmp.startsWith(rootCmp + path.sep)) return null
  return resolved
}

async function serveStatic(req, res) {
  const urlPath = !req.url || req.url === '/' ? '/index.html' : req.url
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
  try {
    await stat(filePath)
  } catch (error) {
    printErrorBlock({
      source: 'server',
      message: 'Built app is missing. Run install.bat or npm run build so dist/index.html exists.',
      details: { filePath, error: error instanceof Error ? error.message : String(error) },
    })
    res.statusCode = 500
    res.end('Vespera Quill is not built. Run install.bat or npm run build.')
    return
  }
  const ext = path.extname(filePath)
  res.statusCode = 200
  res.setHeader('content-type', MIME[ext] || 'application/octet-stream')
  createReadStream(filePath).pipe(res)
}

await ensureLibraryDirs(appRoot)
await ensureArtDir(appRoot)
await seedDemoLibrary(appRoot)

const server = createServer(async (req, res) => {
  try {
    if (await handleLogErrorRequest(req, res)) return
    if (await handleWebSearchRequest(req, res)) return
    if (await handleChatSearchRequest(req, res)) return
    if (await handleFetchImageRequest(req, res, appRoot)) return
    if (await handleCompendiumPromptRequest(req, res)) return
    if (await handleCompendiumArtRequest(req, res, appRoot)) return
    if (await handleProxyRequest(req, res)) return
    if (await handleSettingsRequest(req, res, appRoot)) return
    if (await handleUserDataRequest(req, res, appRoot)) return
    if (await handleEnvConnectionRequest(req, res)) return
    if (await handleEmbedRequest(req, res, appRoot)) return
    if (await handleLibraryRequest(req, res, appRoot)) return
    await serveStatic(req, res)
  } catch (error) {
    printErrorBlock({
      source: 'server',
      message: error instanceof Error ? error.message : 'Server request failed',
      stack: error instanceof Error ? error.stack : '',
    })
    if (!res.headersSent) {
      res.statusCode = 500
      res.end('Internal server error')
    }
  }
})

server.on('error', (error) => {
  printErrorBlock({
    source: 'server',
    message: error instanceof Error ? error.message : 'Server failed to start',
    stack: error instanceof Error ? error.stack : '',
  })
})

server.listen(port, host, () => {
  console.log(`Vespera Quill v${APP_VERSION} running at http://${host}:${port}`)
  console.log(`Library folders: ${path.join(appRoot, 'library')}`)
  console.log('Errors are printed in this window. Copy the Vespera Quill error blocks when reporting issues.')
})
