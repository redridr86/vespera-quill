import { describe, expect, it } from 'vitest'
import { parseDuckDuckGoHtml, selectSearchProvider } from './chat-search.mjs'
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
})
