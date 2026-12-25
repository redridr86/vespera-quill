import { describe, expect, it } from 'vitest'
import { DEFAULT_SEARCH_SETTINGS, ensureSearchSettings, lilRequestBrief, searchEngineUrl } from './searchEngines'

describe('compendium search engines', () => {
  it('defaults to Google and builds engine URLs', () => {
    expect(DEFAULT_SEARCH_SETTINGS.engine).toBe('google')
    expect(ensureSearchSettings(null).engine).toBe('google')
    expect(searchEngineUrl('Aboleth art')).toContain('google.com/search')
    expect(searchEngineUrl('Aboleth art', { engine: 'bing' })).toContain('bing.com/search')
    expect(searchEngineUrl('Aboleth art', { engine: 'brave' })).toContain('search.brave.com')
    expect(searchEngineUrl('Aboleth art', { engine: 'kagi' })).toContain('kagi.com/search')
    expect(searchEngineUrl('Aboleth art', { engine: 'duckduckgo' })).toContain('duckduckgo.com')
    expect(searchEngineUrl('fire ball', { engine: 'custom', customUrl: 'https://example.test/find?q={query}' })).toBe('https://example.test/find?q=fire%20ball')
  })

  it('builds a compact Lil request brief', () => {
    const brief = lilRequestBrief({
      name: 'Aboleth',
      category: 'monsters',
      style: 'Monster Portrait',
      width: 832,
      height: 1216,
      summary: 'A mucus-slick aberration with tentacles.',
    })
    expect(brief).toContain('Aboleth')
    expect(brief).toContain('832×1216')
    expect(brief).toContain('Monster Portrait')
  })
})
