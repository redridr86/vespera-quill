import { describe, expect, it } from 'vitest'
import { normalizeEngine, searchEngineUrl } from './search-engines.mjs'

describe('server search engine URLs', () => {
  it('defaults unknown engines to Google', () => {
    expect(normalizeEngine('')).toBe('google')
    expect(normalizeEngine('nope')).toBe('google')
    expect(searchEngineUrl('Aboleth')).toContain('google.com/search')
    expect(searchEngineUrl('Aboleth', 'custom', 'https://example.test/?q={query}')).toBe('https://example.test/?q=Aboleth')
  })
})
