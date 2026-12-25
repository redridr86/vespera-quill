export type SearchEngineId = 'google' | 'duckduckgo' | 'bing' | 'brave' | 'kagi' | 'custom'

export interface SearchEngineSettings {
  engine: SearchEngineId
  customUrl: string
  lilWebhookUrl: string
  lilUseTextConnector: boolean
}

export const SEARCH_ENGINES: Array<{ id: SearchEngineId; label: string }> = [
  { id: 'google', label: 'Google' },
  { id: 'duckduckgo', label: 'DuckDuckGo' },
  { id: 'bing', label: 'Bing' },
  { id: 'brave', label: 'Brave' },
  { id: 'kagi', label: 'Kagi' },
  { id: 'custom', label: 'Custom' },
]

export const DEFAULT_SEARCH_SETTINGS: SearchEngineSettings = {
  engine: 'google',
  customUrl: 'https://www.google.com/search?q={query}',
  lilWebhookUrl: '',
  lilUseTextConnector: false,
}

const ENGINE_TEMPLATES: Record<Exclude<SearchEngineId, 'custom'>, string> = {
  google: 'https://www.google.com/search?q={query}',
  duckduckgo: 'https://duckduckgo.com/?q={query}',
  bing: 'https://www.bing.com/search?q={query}',
  brave: 'https://search.brave.com/search?q={query}',
  kagi: 'https://kagi.com/search?q={query}',
}

export function ensureSearchSettings(saved?: Partial<SearchEngineSettings> | null): SearchEngineSettings {
  return {
    ...DEFAULT_SEARCH_SETTINGS,
    ...(saved ?? {}),
    engine: saved?.engine && SEARCH_ENGINES.some((item) => item.id === saved.engine) ? saved.engine : 'google',
  }
}

export function searchEngineUrl(query: string, settings: Partial<SearchEngineSettings> = {}): string {
  const resolved = ensureSearchSettings(settings)
  const template = resolved.engine === 'custom'
    ? (resolved.customUrl.includes('{query}') ? resolved.customUrl : `${resolved.customUrl}{query}`)
    : ENGINE_TEMPLATES[resolved.engine]
  return template.replaceAll('{query}', encodeURIComponent(query))
}

export function lilRequestBrief(options: {
  name: string
  category: string
  style: string
  width: number
  height: number
  summary: string
}): string {
  return [
    `Compendium entry: ${options.name}`,
    `Category: ${options.category}`,
    `Visual focus: appearance, silhouette, colors, gear, atmosphere`,
    `Style: ${options.style}`,
    `Size: ${options.width}×${options.height}`,
    `Summary: ${options.summary.slice(0, 280)}`,
    'Please reply with one clean image-generation prompt only.',
  ].join('\n')
}
