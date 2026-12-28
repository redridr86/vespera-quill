import { printErrorBlock, redactSecrets } from './error-log.mjs'
import { envApiKeyForUrl } from './env-connection.mjs'

const BLOCKED_HOSTS = new Set(['metadata.google.internal'])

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

function isAllowedUrl(raw) {
  try {
    const url = new URL(raw)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return false
    if (BLOCKED_HOSTS.has(url.hostname)) return false
    return true
  } catch {
    return false
  }
}

export async function handleProxyRequest(req, res) {
  const url = new URL(req.url ?? '/', 'http://127.0.0.1')
  if (url.pathname !== '/api/proxy') return false
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'POST required' })
    return true
  }

  try {
    const payload = await readBody(req)
    const target = String(payload.url || '')
    if (!isAllowedUrl(target)) {
      sendJson(res, 400, { error: 'Proxy URL must be http or https.' })
      return true
    }
    const method = String(payload.method || 'GET').toUpperCase()
    const headers = { ...(payload.headers || {}) }
    const envKey = envApiKeyForUrl(target)
    const auth = String(headers.Authorization || headers.authorization || '')
    if (envKey && (!auth || /Bearer\s+(env:|XAI_API_KEY|OPENAI_API_KEY)?$/i.test(auth) || /env:/i.test(auth))) {
      headers.Authorization = `Bearer ${envKey}`
    }
    const init = { method, headers }
    if (payload.body != null && method !== 'GET' && method !== 'HEAD') {
      init.body = typeof payload.body === 'string' ? payload.body : JSON.stringify(payload.body)
    }
    const upstream = await fetch(target, init)
    const buffer = Buffer.from(await upstream.arrayBuffer())
    const contentType = upstream.headers.get('content-type') || 'application/octet-stream'
    if (!upstream.ok) {
      const text = buffer.toString('utf8').slice(0, 4000)
      printErrorBlock({
        source: 'proxy',
        message: `Upstream HTTP ${upstream.status} from ${target}`,
        status: upstream.status,
        details: {
          url: target,
          method,
          headers: redactSecrets(headers),
          body: text,
        },
      })
    }
    sendJson(res, 200, {
      status: upstream.status,
      contentType,
      bodyBase64: buffer.toString('base64'),
      bodyText: contentType.includes('json') || contentType.startsWith('text/') ? buffer.toString('utf8') : '',
    })
    return true
  } catch (error) {
    printErrorBlock({
      source: 'proxy',
      message: error instanceof Error ? error.message : 'Proxy request failed',
      stack: error instanceof Error ? error.stack : '',
    })
    sendJson(res, 502, { error: error instanceof Error ? error.message : 'Proxy request failed' })
    return true
  }
}
