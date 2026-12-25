import { printErrorBlock, redactSecrets } from './error-log.mjs'

function sendJson(res, status, body) {
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.end(JSON.stringify(body))
}

async function readBody(req) {
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  if (!chunks.length) return {}
  const raw = Buffer.concat(chunks).toString('utf8')
  try {
    return JSON.parse(raw)
  } catch {
    return { message: raw }
  }
}

export async function handleLogErrorRequest(req, res) {
  const url = new URL(req.url ?? '/', 'http://127.0.0.1')
  if (url.pathname !== '/api/log-error') return false
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'POST required' })
    return true
  }
  const payload = redactSecrets(await readBody(req))
  printErrorBlock({
    timestamp: payload.timestamp,
    level: payload.level || 'error',
    source: payload.source || 'frontend',
    message: payload.message || 'Unknown frontend error',
    status: payload.status,
    details: payload.details,
    stack: payload.stack,
  })
  sendJson(res, 200, { ok: true })
  return true
}
