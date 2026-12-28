import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { printErrorBlock } from './error-log.mjs'

const MODEL_ID = 'Xenova/all-MiniLM-L6-v2'

let extractorPromise = null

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

export function embeddingCacheDir(appRoot) {
  return path.join(appRoot, 'library', 'embeddings')
}

async function loadExtractor(appRoot) {
  if (!extractorPromise) {
    extractorPromise = (async () => {
      const cacheDir = embeddingCacheDir(appRoot)
      await mkdir(path.join(cacheDir, 'models'), { recursive: true })
      const transformers = await import('@huggingface/transformers')
      transformers.env.cacheDir = path.join(cacheDir, 'models')
      transformers.env.allowLocalModels = true
      transformers.env.useBrowserCache = false
      return transformers.pipeline('feature-extraction', MODEL_ID)
    })().catch((error) => {
      extractorPromise = null
      throw error
    })
  }
  return extractorPromise
}

function meanPool(output) {
  const tensor = output?.tolist ? output.tolist() : output
  const rows = Array.isArray(tensor?.[0]?.[0]) ? tensor[0] : tensor
  if (!Array.isArray(rows) || !rows.length) return []
  if (!Array.isArray(rows[0])) return rows
  const dim = rows[0].length
  const acc = Array.from({ length: dim }, () => 0)
  for (const row of rows) {
    for (let i = 0; i < dim; i += 1) acc[i] += Number(row[i] || 0)
  }
  const mag = Math.sqrt(acc.reduce((sum, value) => sum + value * value, 0)) || 1
  return acc.map((value) => value / rows.length / mag)
}

async function readVectorCache(appRoot) {
  try {
    return JSON.parse(await readFile(path.join(embeddingCacheDir(appRoot), 'vectors.json'), 'utf8'))
  } catch {
    return {}
  }
}

async function writeVectorCache(appRoot, cache) {
  await mkdir(embeddingCacheDir(appRoot), { recursive: true })
  await writeFile(path.join(embeddingCacheDir(appRoot), 'vectors.json'), JSON.stringify(cache))
}

export async function handleEmbedRequest(req, res, appRoot) {
  const url = new URL(req.url ?? '/', 'http://127.0.0.1')
  if (url.pathname !== '/api/embed' && url.pathname !== '/api/embed/status') return false
  if (url.pathname === '/api/embed/status') {
    sendJson(res, 200, { ok: true, model: MODEL_ID, cacheDir: embeddingCacheDir(appRoot) })
    return true
  }
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'POST required' })
    return true
  }
  try {
    const body = await readBody(req)
    const texts = Array.isArray(body.texts) ? body.texts.map((item) => String(item ?? '')) : []
    if (!texts.length) {
      sendJson(res, 400, { error: 'texts array required' })
      return true
    }
    const cache = await readVectorCache(appRoot)
    const extractor = await loadExtractor(appRoot)
    const vectors = []
    for (const text of texts) {
      const key = text.slice(0, 2000)
      if (Array.isArray(cache[key])) {
        vectors.push(cache[key])
        continue
      }
      const output = await extractor(key, { pooling: 'mean', normalize: true })
      const vector = Array.from(output?.data ?? meanPool(output))
      cache[key] = vector
      vectors.push(vector)
    }
    await writeVectorCache(appRoot, cache)
    sendJson(res, 200, { model: MODEL_ID, vectors })
    return true
  } catch (error) {
    printErrorBlock({
      source: 'embeddings',
      message: error instanceof Error ? error.message : 'Embedding request failed',
      stack: error instanceof Error ? error.stack : '',
    })
    sendJson(res, 500, { error: error instanceof Error ? error.message : 'Embedding request failed' })
    return true
  }
}
