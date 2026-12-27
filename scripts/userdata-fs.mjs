import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'

async function readBody(req) {
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  if (!chunks.length) return {}
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}

export async function handleUserDataRequest(req, res, appRoot) {
  const url = new URL(req.url || '/', 'http://127.0.0.1')
  if (!url.pathname.startsWith('/api/userdata')) return false
  if (req.method !== 'PUT' && req.method !== 'POST') {
    res.statusCode = 405
    res.end('Method not allowed')
    return true
  }
  const body = await readBody(req)
  const kind = url.pathname.endsWith('/maps') ? 'maps' : 'backgrounds'
  const id = String(body.id || 'item').replace(/[^a-zA-Z0-9._-]/g, '_')
  const dir = path.join(appRoot, 'library', kind, id)
  await mkdir(dir, { recursive: true })
  await writeFile(path.join(dir, 'meta.json'), JSON.stringify(body, null, 2))
  if (typeof body.url === 'string' && body.url.startsWith('data:')) {
    const match = body.url.match(/^data:([^;]+);base64,(.+)$/)
    if (match) await writeFile(path.join(dir, 'image.bin'), Buffer.from(match[2], 'base64'))
  }
  res.statusCode = 200
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.end(JSON.stringify({ ok: true, id }))
  return true
}
