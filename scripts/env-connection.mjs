function sendJson(res, status, body) {
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.end(JSON.stringify(body))
}

export function envTextConnection() {
  const xai = String(process.env.XAI_API_KEY || '').trim()
  if (xai) {
    return {
      available: true,
      provider: 'xai',
      label: 'xAI (Grok) from XAI_API_KEY',
      baseUrl: 'https://api.x.ai/v1',
      model: process.env.XAI_MODEL || 'grok-4.7',
      embeddingModel: 'v1',
    }
  }
  const openai = String(process.env.OPENAI_API_KEY || '').trim()
  if (openai) {
    return {
      available: true,
      provider: 'openai',
      label: 'OpenAI from OPENAI_API_KEY',
      baseUrl: process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
      model: process.env.OPENAI_MODEL || 'gpt-4.1',
      embeddingModel: 'text-embedding-3-small',
    }
  }
  return { available: false }
}

export function envApiKeyForUrl(target) {
  try {
    const host = new URL(target).hostname
    if (host === 'api.x.ai' && process.env.XAI_API_KEY) return String(process.env.XAI_API_KEY)
    if ((host === 'api.openai.com' || host.endsWith('.openai.com')) && process.env.OPENAI_API_KEY) return String(process.env.OPENAI_API_KEY)
  } catch {
    return ''
  }
  return ''
}

export async function handleEnvConnectionRequest(req, res) {
  const url = new URL(req.url ?? '/', 'http://127.0.0.1')
  if (url.pathname !== '/api/env-connection') return false
  sendJson(res, 200, envTextConnection())
  return true
}
