import type { ChatSearchHit, WebSearchProvider, WebSearchSettings } from '../types'

export const DEFAULT_WEB_SEARCH: WebSearchSettings = {
  provider: 'auto',
  tavilyKey: '',
  braveKey: '',
  searxngUrl: '',
}

const LIVE_HINTS = /\b(today|tonight|yesterday|tomorrow|current|currently|latest|news|weather|price|score|who won|release date|as of|this week|this year|202[4-9]|live|update[sd]?)\b/i
const FACT_HINTS = /\b(what is|who is|when did|where is|how many|define|wikipedia|search|look up|google)\b/i

export function detectSearchIntent(text: string): boolean {
  const value = text.trim()
  if (!value) return false
  if (/^\/search\b/i.test(value)) return true
  if (LIVE_HINTS.test(value) || FACT_HINTS.test(value)) return true
  if (/\?$/.test(value) && value.split(/\s+/).length >= 4) return true
  return false
}

export function extractSearchQuery(text: string): string {
  const trimmed = text.trim()
  const slash = trimmed.match(/^\/search\s+(.+)$/i)
  if (slash) return slash[1].trim()
  return trimmed.replace(/^\/search\s*/i, '').replace(/[?]+$/, '').trim()
}

export function parseSlashSearch(text: string): string | null {
  const match = text.trim().match(/^\/search(?:\s+(.+))?$/i)
  if (!match) return null
  return (match[1] ?? '').trim()
}

export function domainFromUrl(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

export function formatSearchSources(hits: Array<Partial<ChatSearchHit> & { url: string }>): ChatSearchHit[] {
  return hits
    .filter((hit) => hit.url)
    .map((hit) => ({
      title: String(hit.title || hit.url),
      snippet: String(hit.snippet || ''),
      url: hit.url,
      source: String(hit.source || domainFromUrl(hit.url)),
      domain: hit.domain || domainFromUrl(hit.url),
    }))
}

export function searchContextBlock(query: string, hits: ChatSearchHit[]): string {
  if (!hits.length) return ''
  const lines = hits.map((hit, index) => `${index + 1}. ${hit.title} (${hit.domain || hit.source}): ${hit.snippet} ${hit.url}`)
  return `Web search results for "${query}":\n${lines.join('\n')}\nUse these sources for live or factual details. Stay in character.`
}

export function resolveSearchProvider(settings: WebSearchSettings): WebSearchProvider {
  if (settings.provider === 'tavily' && settings.tavilyKey.trim()) return 'tavily'
  if (settings.provider === 'brave' && settings.braveKey.trim()) return 'brave'
  if (settings.provider === 'searxng' && settings.searxngUrl.trim()) return 'searxng'
  if (settings.provider === 'wikipedia') return 'wikipedia'
  if (settings.provider === 'duckduckgo') return 'duckduckgo'
  if (settings.provider === 'auto') {
    if (settings.tavilyKey.trim()) return 'tavily'
    if (settings.braveKey.trim()) return 'brave'
    if (settings.searxngUrl.trim()) return 'searxng'
    return 'auto'
  }
  return 'auto'
}

export async function runChatSearch(query: string, settings: WebSearchSettings): Promise<{
  query: string
  provider: string
  hits: ChatSearchHit[]
  offline?: boolean
}> {
  const provider = resolveSearchProvider(settings)
  const res = await fetch('./api/chat-search', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      query,
      provider,
      tavilyKey: settings.tavilyKey,
      braveKey: settings.braveKey,
      searxngUrl: settings.searxngUrl,
    }),
  })
  if (!res.ok) throw new Error(`Chat search HTTP ${res.status}`)
  const json = await res.json() as { query: string; provider: string; hits: ChatSearchHit[]; offline?: boolean }
  return { ...json, hits: formatSearchSources(json.hits ?? []) }
}
