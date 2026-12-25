import { describe, expect, it } from 'vitest'
import { buildBiblePrompt, cardMatchesContext, selectBibleCards } from './bible'
import { SAMPLE_BIBLE, SAMPLE_CHARACTERS } from '../data/sample'

describe('story bible', () => {
  it('always includes pinned cards and skips archived cards', () => {
    const selected = selectBibleCards(SAMPLE_BIBLE, 'a quiet evening in town')
    expect(selected.some((c) => c.title === 'The Ashen Gate')).toBe(true)
    expect(selected.some((c) => c.state === 'archived')).toBe(false)
  })

  it('smart-triggers cards from keywords', () => {
    const lyria = SAMPLE_BIBLE.find((c) => c.title === 'Lyria Ashenwood')!
    expect(cardMatchesContext(lyria, 'Lyria lifts her frost staff')).toBe(true)
    expect(cardMatchesContext(lyria, 'the market is loud')).toBe(false)
  })

  it('withholds secrets the speaker does not know', () => {
    const garrick = SAMPLE_CHARACTERS.find((c) => c.id === 'char_garrick')
    const lyria = SAMPLE_CHARACTERS.find((c) => c.id === 'char_lyria')
    const garrickPrompt = buildBiblePrompt({
      cards: SAMPLE_BIBLE,
      context: 'Ashen Gate wards and Lyria',
      speaker: garrick,
    })
    const lyriaPrompt = buildBiblePrompt({
      cards: SAMPLE_BIBLE,
      context: 'Ashen Gate wards and Lyria',
      speaker: lyria,
    })
    expect(garrickPrompt).not.toContain('broken from the inside')
    expect(lyriaPrompt).toContain('broken from the inside')
    expect(garrickPrompt).toContain('withheld')
  })
})
