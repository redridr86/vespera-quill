import { describe, expect, it } from 'vitest'
import { SAMPLE_CARDS } from '../data/sample'
import { buildWhoKnowsWhatBlock, smartTriggerCards, visibleFactsForCharacter } from './memory'
import { assemblePrompt } from './prompt'
import { createSampleSnapshot } from '../data/sample'

describe('Story Bible memory', () => {
  it('returns pinned cards and keyword-triggered cards, never archived ones', () => {
    const triggered = smartTriggerCards(SAMPLE_CARDS, 'We approach the Ashen Gate at dusk.')
    expect(triggered.some((card) => card.title === 'The Ashen Gate')).toBe(true)
    expect(triggered.some((card) => card.state === 'archived')).toBe(false)
    expect(smartTriggerCards(SAMPLE_CARDS, 'river toll').some((card) => card.title === 'Old River Toll')).toBe(false)
  })

  it('hides secrets from characters who do not know them', () => {
    const gate = SAMPLE_CARDS.find((card) => card.id === 'card-gate')!
    const lyriaFacts = visibleFactsForCharacter(gate, 'ally-lyria').join(' ')
    const garrickFacts = visibleFactsForCharacter(gate, 'pc-garrick').join(' ')
    expect(lyriaFacts).toContain('seal under the gate')
    expect(garrickFacts).not.toContain('seal under the gate')
  })

  it('builds a speaker-aware prompt block', () => {
    const snapshot = createSampleSnapshot()
    const lyria = snapshot.characters.find((c) => c.id === 'ally-lyria')!
    const garrick = snapshot.characters.find((c) => c.id === 'pc-garrick')!
    const lyriaBlock = buildWhoKnowsWhatBlock(snapshot.cards, lyria, 'Ashen Gate')
    const garrickBlock = buildWhoKnowsWhatBlock(snapshot.cards, garrick, 'Ashen Gate')
    expect(lyriaBlock).toContain('seal under the gate')
    expect(garrickBlock).not.toContain('seal under the gate')

    const prompt = assemblePrompt({
      world: snapshot.worlds[0],
      speaker: lyria,
      cast: snapshot.characters,
      cards: snapshot.cards,
      messages: snapshot.messages,
      dials: snapshot.dials,
      powerUser: snapshot.powerUser,
      combat: snapshot.combat,
      personaName: snapshot.personaName,
      userText: 'What do you feel at the gate?',
    })
    expect(prompt.system).toContain('Lyria Ashenwood')
    expect(prompt.system).toContain('never invent dice totals')
  })
})
