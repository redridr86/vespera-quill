import { printErrorBlock } from './error-log.mjs'

const incoming = new Map()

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

export function saveIncomingPrompt(entryId, prompt, extra = {}) {
  const record = {
    entryId,
    prompt: String(prompt || '').trim(),
    updatedAt: Date.now(),
    ...extra,
  }
  incoming.set(entryId, record)
  return record
}

export function readIncomingPrompt(entryId, consume = false) {
  const record = incoming.get(entryId) ?? null
  if (record && consume) incoming.delete(entryId)
  return record
}

export function resetIncomingPrompts() {
  incoming.clear()
}

export async function handleCompendiumPromptRequest(req, res) {
  const url = new URL(req.url ?? '/', 'http://127.0.0.1')
  if (!url.pathname.startsWith('/api/compendium/incoming-prompt')) return false
  try {
    if (req.method === 'POST' && url.pathname === '/api/compendium/incoming-prompt') {
      const body = await readBody(req)
      const entryId = String(body.entryId || body.entryKey || '')
      const prompt = String(body.prompt || '')
      if (!entryId || !prompt.trim()) {
        sendJson(res, 400, { error: 'entryId and prompt are required' })
        return true
      }
      sendJson(res, 200, saveIncomingPrompt(entryId, prompt, { entryName: body.entryName, category: body.category }))
      return true
    }
    const match = url.pathname.match(/^\/api\/compendium\/incoming-prompt\/(.+)$/)
    if (req.method === 'GET' && match) {
      const entryId = decodeURIComponent(match[1])
      const record = readIncomingPrompt(entryId, url.searchParams.get('consume') === '1')
      sendJson(res, 200, record ?? { entryId, prompt: '', updatedAt: 0 })
      return true
    }
    sendJson(res, 405, { error: 'Use POST /api/compendium/incoming-prompt or GET /api/compendium/incoming-prompt/:entryId' })
    return true
  } catch (error) {
    printErrorBlock({
      source: 'compendium-prompt',
      message: error instanceof Error ? error.message : 'Incoming prompt failed',
      stack: error instanceof Error ? error.stack : '',
    })
    sendJson(res, 500, { error: 'Incoming prompt failed' })
    return true
  }
}
