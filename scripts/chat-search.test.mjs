import { describe, expect, it } from 'vitest'
import {
  isSponsoredSearchHit,
  mergeChatSearchHits,
  parseDuckDuckGoHtml,
  selectSearchProvider,
  wikipediaSnippet,
} from './chat-search.mjs'
import { isAllowedRemoteImageUrl } from './fetch-image.mjs'
import { mimeTypeFor } from './library-fs.mjs'

describe('chat search route helpers', () => {
  it('selects providers and parses DuckDuckGo HTML hits', () => {
    expect(selectSearchProvider({ provider: 'auto' })).toBe('auto')
    expect(selectSearchProvider({ provider: 'brave', braveKey: 'abc' })).toBe('brave')
    expect(selectSearchProvider({ provider: 'searxng', searxngUrl: 'https://searx.example' })).toBe('searxng')
    const html = `
      <div class="result__body">
        <a class="result__a" href="https://example.com/ash">Ash Gate</a>
        <a class="result__snippet">A ruined fortress.</a>
      </div>
    `
    const hits = parseDuckDuckGoHtml(html)
    expect(hits[0].title).toContain('Ash Gate')
    expect(hits[0].url).toBe('https://example.com/ash')
    expect(hits[0].domain).toBe('example.com')
  })

  it('allows only http(s) greeting image downloads and serves gif/avif types', () => {
    expect(isAllowedRemoteImageUrl('https://cdn.example/a.gif')).toBe(true)
    expect(isAllowedRemoteImageUrl('file:///etc/passwd')).toBe(false)
    expect(mimeTypeFor('loop.gif')).toBe('image/gif')
    expect(mimeTypeFor('still.avif')).toBe('image/avif')
  })

  it('filters DuckDuckGo ads, fills Wikipedia snippets, and ranks organic web hits first', () => {
    const html = `
      <div class="result results--ads">
        <a class="result__a" href="https://duckduckgo.com/y.js?ad_domain=ads.example&ad_provider=bing">Sponsored Gate</a>
        <a class="result__snippet">Buy now.</a>
      </div>
      <div class="result__body">
        <a class="result__a" href="https://example.com/ash">Ash Gate</a>
        <a class="result__snippet">A ruined fortress on the Northmarch road with blackened iron teeth.</a>
      </div>
    `
    const hits = parseDuckDuckGoHtml(html)
    expect(hits).toHaveLength(1)
    expect(hits[0].url).toBe('https://example.com/ash')
    expect(isSponsoredSearchHit('https://duckduckgo.com/y.js?ad_domain=x&ad_provider=y')).toBe(true)
    expect(wikipediaSnippet('', 'The <span class="searchmatch">Ashen</span> Gate is a ruined fortress.')).toBe('The Ashen Gate is a ruined fortress.')
    const merged = mergeChatSearchHits(
      [{ title: 'Ash Gate', snippet: 'A ruined fortress on the Northmarch road with blackened iron teeth.', url: 'https://example.com/ash', source: 'DuckDuckGo' }],
      [
        { title: 'Ashton Gate (stadium)', snippet: 'A multi-use stadium in Bristol.', url: 'https://en.wikipedia.org/wiki/Ashton_Gate_(stadium)', source: 'Wikipedia' },
        { title: 'Ashen Gate', snippet: 'A ruined fortress.', url: 'https://en.wikipedia.org/wiki/Ashen_Gate', source: 'Wikipedia' },
      ],
      'Ashen Gate',
    )
    expect(merged[0].source).toBe('DuckDuckGo')
    expect(merged.some((item) => item.title.includes('stadium'))).toBe(false)
    expect(merged.some((item) => item.title === 'Ashen Gate')).toBe(true)
  })
})
