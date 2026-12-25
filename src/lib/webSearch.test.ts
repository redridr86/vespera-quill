import { describe, expect, it } from 'vitest'
import { buildVisualPrompt, fallbackSearchUrl, stripStatBlock, summarizeVisualNotes, visualSearchQuery } from './webSearch'

describe('web search visual prompt helper', () => {
  it('builds a focused image prompt from visual notes instead of a stat block', () => {
    const prompt = buildVisualPrompt({
      name: 'Aboleth',
      collection: 'monsters',
      style: 'Monster Portrait',
      visualNotes: 'A huge eel-like aberration with three slit eyes, mucus-slick hide, and tentacles. AC 17 HP 135.',
    })
    expect(prompt).toContain('Aboleth')
    expect(prompt).toContain('three slit eyes')
    expect(prompt).not.toMatch(/AC 17/)
    expect(prompt).not.toMatch(/HP 135/)
    expect(prompt).toContain('no text, no stat block')
    expect(stripStatBlock('Aboleth Large Aberration AC 17 HP 150 Speed 10 ft. mucus-slick hide')).toContain('mucus-slick hide')
    expect(stripStatBlock('Aboleth Large Aberration AC 17 HP 150 Speed 10 ft. mucus-slick hide')).not.toMatch(/AC 17|HP 150/)
  })

  it('summarizes hits and builds a fallback search URL', () => {
    expect(visualSearchQuery('Fireball', 'spells')).toContain('Fireball')
    expect(summarizeVisualNotes([{ title: 'Fireball', snippet: 'A bright streak flashes.', url: 'https://example.test', source: 'Wikipedia' }], 'fallback')).toContain('bright streak')
    expect(fallbackSearchUrl('Aboleth art')).toContain('google.com')
    expect(fallbackSearchUrl('Aboleth art', { engine: 'duckduckgo' })).toContain('duckduckgo.com')
  })
})
