import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

export function settingsPath(appRoot) {
  return path.join(appRoot, 'library', 'settings.json')
}

export async function readLauncherSettings(appRoot) {
  try {
    const raw = await readFile(settingsPath(appRoot), 'utf8')
    const parsed = JSON.parse(raw)
    return { openBrowserOnStart: parsed.openBrowserOnStart !== false }
  } catch {
    return { openBrowserOnStart: true }
  }
}

export async function writeLauncherSettings(appRoot, patch) {
  await mkdir(path.join(appRoot, 'library'), { recursive: true })
  const current = await readLauncherSettings(appRoot)
  const next = { ...current, ...patch, openBrowserOnStart: patch.openBrowserOnStart !== false }
  await writeFile(settingsPath(appRoot), JSON.stringify(next, null, 2))
  return next
}

export async function handleSettingsRequest(req, res, appRoot) {
  const url = new URL(req.url || '/', 'http://127.0.0.1')
  if (url.pathname !== '/api/settings') return false
  if (req.method === 'GET') {
    const settings = await readLauncherSettings(appRoot)
    res.statusCode = 200
    res.setHeader('content-type', 'application/json; charset=utf-8')
    res.end(JSON.stringify(settings))
    return true
  }
  if (req.method === 'PUT' || req.method === 'POST') {
    const chunks = []
    for await (const chunk of req) chunks.push(chunk)
    const body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}
    const settings = await writeLauncherSettings(appRoot, body)
    res.statusCode = 200
    res.setHeader('content-type', 'application/json; charset=utf-8')
    res.end(JSON.stringify(settings))
    return true
  }
  res.statusCode = 405
  res.end('Method not allowed')
  return true
}
