import type { ConnectorConfig, EmbeddingBackend } from '../types'
import { cosineSimilarity, localEmbed, normalizeVector, providerEmbed } from './semanticLore'
import { reportError } from './errorReport'

export interface EmbedRequest {
  texts: string[]
  role?: 'query' | 'passage'
}

export type LocalEmbedFn = (texts: string[]) => Promise<Float64Array[] | null>

let localEmbedOverride: LocalEmbedFn | null = null
const memoryCache = new Map<string, Float64Array>()

export function setLocalEmbedder(next: LocalEmbedFn | null): void {
  localEmbedOverride = next
}

export function embeddingCacheKey(text: string, backend: string, model: string): string {
  return `${backend}:${model}:${text}`
}

export function cachedEmbedding(key: string): Float64Array | undefined {
  return memoryCache.get(key)
}

export function storeEmbedding(key: string, vector: Float64Array): void {
  memoryCache.set(key, vector)
}

export function defaultEmbeddingModel(provider: string): string {
  if (provider === 'xai') return 'v1'
  if (provider === 'openai' || provider === 'openrouter') return 'text-embedding-3-small'
  return 'embedding'
}

export function pickEmbeddingConnector(connectors: ConnectorConfig[]): ConnectorConfig | undefined {
  const usable = connectors.filter((item) => item.kind === 'text' && item.provider !== 'demo' && item.baseUrl)
  return usable.find((item) => item.provider === 'xai' && item.apiKey)
    ?? usable.find((item) => item.apiKey)
    ?? usable.find((item) => item.provider === 'koboldcpp' || item.provider === 'ollama' || item.provider === 'lmstudio' || item.provider === 'custom')
}

async function embedLocal(texts: string[]): Promise<Float64Array[] | null> {
  if (localEmbedOverride) return localEmbedOverride(texts)
  try {
    const res = await fetch('./api/embed', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ texts }),
    })
    if (!res.ok) return null
    const json = await res.json() as { vectors?: number[][] }
    if (!json.vectors?.length) return null
    return json.vectors.map((row) => normalizeVector(Float64Array.from(row)))
  } catch (error) {
    reportError({
      source: 'embeddings.local',
      message: error instanceof Error ? error.message : 'Local embedding request failed',
      stack: error instanceof Error ? error.stack : undefined,
    })
    return null
  }
}

export async function embedTexts(options: {
  texts: string[]
  backend: EmbeddingBackend
  connectors: ConnectorConfig[]
  model?: string
  role?: 'query' | 'passage'
}): Promise<{ vectors: Float64Array[]; backend: string; model: string }> {
  const prepared = options.texts.map((text) => {
    if (options.role === 'query') return text.startsWith('query:') ? text : `query: ${text}`
    if (options.role === 'passage') return text.startsWith('passage:') ? text : `passage: ${text}`
    return text
  })
  if (options.backend === 'provider') {
    const connector = pickEmbeddingConnector(options.connectors)
    if (connector) {
      const model = options.model || defaultEmbeddingModel(connector.provider)
      const vectors: Float64Array[] = []
      for (const text of prepared) {
        const key = embeddingCacheKey(text, `provider:${connector.provider}`, model)
        const cached = cachedEmbedding(key)
        if (cached) {
          vectors.push(cached)
          continue
        }
        const vector = await providerEmbed({
          text,
          baseUrl: connector.baseUrl,
          apiKey: connector.apiKey,
          model,
        })
        if (!vector) break
        storeEmbedding(key, vector)
        vectors.push(vector)
      }
      if (vectors.length === prepared.length) {
        return { vectors, backend: `provider:${connector.provider}`, model }
      }
    }
  }
  const local = await embedLocal(prepared)
  if (local?.length === prepared.length) {
    local.forEach((vector, index) => storeEmbedding(embeddingCacheKey(prepared[index], 'local', 'all-MiniLM-L6-v2'), vector))
    return { vectors: local, backend: 'local', model: 'all-MiniLM-L6-v2' }
  }
  return {
    vectors: prepared.map((text) => localEmbed(text)),
    backend: 'lexical-fallback',
    model: 'token-hash',
  }
}

export function scoreEmbeddingPair(query: Float64Array, passage: Float64Array, threshold: number): { matched: boolean; score: number } {
  const score = cosineSimilarity(query, passage)
  return { matched: score >= threshold, score }
}

export async function scoreLoreEntries(options: {
  query: string
  entries: Array<{ id: string; text: string }>
  backend: EmbeddingBackend
  connectors: ConnectorConfig[]
  model?: string
  threshold: number
}): Promise<Record<string, { matched: boolean; score: number }>> {
  if (!options.query.trim() || !options.entries.length) return {}
  const queryEmbed = await embedTexts({
    texts: [options.query],
    backend: options.backend,
    connectors: options.connectors,
    model: options.model,
    role: 'query',
  })
  const passageEmbed = await embedTexts({
    texts: options.entries.map((entry) => entry.text),
    backend: options.backend,
    connectors: options.connectors,
    model: options.model,
    role: 'passage',
  })
  const scores: Record<string, { matched: boolean; score: number }> = {}
  options.entries.forEach((entry, index) => {
    scores[entry.id] = scoreEmbeddingPair(queryEmbed.vectors[0], passageEmbed.vectors[index], options.threshold)
  })
  return scores
}
