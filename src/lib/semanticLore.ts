const DIM = 128

export function tokenize(text: string): string[] {
  return text.toLocaleLowerCase().match(/[\p{L}\p{N}']+/gu) ?? []
}

export function localEmbed(text: string): Float64Array {
  const vector = new Float64Array(DIM)
  const tokens = tokenize(text)
  for (const token of tokens) {
    vector[hashToken(token) % DIM] += 1
    if (token.length >= 3) {
      for (let i = 0; i < token.length - 2; i += 1) {
        vector[hashToken(token.slice(i, i + 3)) % DIM] += 0.35
      }
    }
  }
  return normalize(vector)
}

export function cosineSimilarity(a: Float64Array, b: Float64Array): number {
  let sum = 0
  for (let i = 0; i < Math.min(a.length, b.length); i += 1) sum += a[i] * b[i]
  return sum
}

export function semanticMatch(query: string, content: string, threshold = 0.28): { matched: boolean; score: number } {
  if (!query.trim() || !content.trim()) return { matched: false, score: 0 }
  const score = cosineSimilarity(localEmbed(query), localEmbed(content))
  return { matched: score >= threshold, score }
}

export async function providerEmbed(options: {
  text: string
  baseUrl: string
  apiKey: string
  model?: string
}): Promise<Float64Array | null> {
  if (!options.baseUrl) return null
  try {
    const { proxyFetch } = await import('./http')
    const headers: Record<string, string> = { 'content-type': 'application/json' }
    if (options.apiKey) headers.Authorization = `Bearer ${options.apiKey}`
    const model = (options.model || '').trim()
    if (!model) return null
    const res = await proxyFetch(`${options.baseUrl.replace(/\/$/, '')}/embeddings`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ model, input: options.text, encoding_format: 'float' }),
    })
    if (!res.ok) return null
    const json = await res.json() as { data?: Array<{ embedding?: number[] }> }
    const values = json.data?.[0]?.embedding
    if (!values?.length) return null
    return normalize(Float64Array.from(values))
  } catch {
    return null
  }
}

function hashToken(token: string): number {
  let hash = 2166136261
  for (let i = 0; i < token.length; i += 1) {
    hash ^= token.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

export function normalizeVector(vector: Float64Array): Float64Array {
  return normalize(vector)
}

function normalize(vector: Float64Array): Float64Array {
  let sum = 0
  for (const value of vector) sum += value * value
  const mag = Math.sqrt(sum) || 1
  return vector.map((value) => value / mag)
}
