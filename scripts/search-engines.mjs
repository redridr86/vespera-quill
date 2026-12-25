export const SEARCH_ENGINES = ['google', 'duckduckgo', 'bing', 'brave', 'kagi', 'custom']

const TEMPLATES = {
  google: 'https://www.google.com/search?q={query}',
  duckduckgo: 'https://duckduckgo.com/?q={query}',
  bing: 'https://www.bing.com/search?q={query}',
  brave: 'https://search.brave.com/search?q={query}',
  kagi: 'https://kagi.com/search?q={query}',
}

export function normalizeEngine(engine) {
  return SEARCH_ENGINES.includes(engine) ? engine : 'google'
}

export function searchEngineUrl(query, engine = 'google', customUrl = '') {
  const id = normalizeEngine(engine)
  const template = id === 'custom'
    ? (String(customUrl).includes('{query}') ? customUrl : `${customUrl || TEMPLATES.google}{query}`)
    : TEMPLATES[id]
  return template.replaceAll('{query}', encodeURIComponent(query))
}
