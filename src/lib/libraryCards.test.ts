import { describe, expect, it } from 'vitest'
import type { LibraryRecord } from './libraryStore'
import {
  libraryRecordToCharacter,
  libraryRecordToPersona,
  parsedCardToLibraryCharacter,
  parsedCardToLibraryPersona,
} from './libraryCards'
import { parseCardJson } from './cards'

function record(partial: Partial<LibraryRecord> & Pick<LibraryRecord, 'id' | 'kind' | 'name' | 'meta'>): LibraryRecord {
  return {
    folder: partial.id,
    updatedAt: 1,
    ...partial,
  }
}

describe('library card hydration', () => {
  it('rehydrates a character from meta.cardData with alternate greetings and portrait', () => {
    const item = record({
      id: 'mira-vale-abc12345',
      kind: 'characters',
      name: 'Mira Vale',
      imageUrl: './api/library/characters/mira-vale-abc12345/image',
      meta: {
        name: 'Mira Vale',
        description: 'Courier',
        cardData: {
          id: 'stale-id',
          name: 'Mira Vale',
          title: 'Imported',
          role: 'ally',
          species: 'Human',
          className: 'Ranger',
          level: 2,
          hp: 12,
          maxHp: 12,
          tempHp: 0,
          ac: 13,
          initiativeBonus: 1,
          speed: 30,
          proficiency: 2,
          abilities: { str: 10, dex: 14, con: 12, int: 10, wis: 12, cha: 11 },
          spellSlots: [],
          conditions: [],
          inventory: [],
          abilitiesNotes: [],
          personality: 'Watchful',
          description: 'Courier',
          backstory: 'Raised on the north road.',
          appearance: 'Travel cloak',
          scenario: 'At the gate',
          greeting: 'You made it.',
          alternateGreetings: ['Late again.', 'The lantern is lit.'],
          exampleDialogue: 'Mira: Keep it low.',
          systemPrompt: 'Speak as Mira.',
          tags: ['courier'],
          colors: { primary: '#112233', secondary: '#445566', accent: '#778899' },
          extensions: { source: 'marinara' },
          avatarHue: 40,
          inScene: false,
        },
      },
    })
    const character = libraryRecordToCharacter(item)
    expect(character.id).toBe('mira-vale-abc12345')
    expect(character.name).toBe('Mira Vale')
    expect(character.backstory).toBe('Raised on the north road.')
    expect(character.appearance).toBe('Travel cloak')
    expect(character.alternateGreetings).toEqual(['Late again.', 'The lantern is lit.'])
    expect(character.portrait).toBe('./api/library/characters/mira-vale-abc12345/image')
    expect(character.colors?.primary).toBe('#112233')
    expect(character.extensions).toEqual({ source: 'marinara' })
    expect(character.gameStats).toBeTruthy()
  })

  it('rehydrates a legacy character record that only stored summary meta', () => {
    const item = record({
      id: 'lyria-ashenwood-legacy',
      kind: 'characters',
      name: 'Lyria Ashenwood',
      imageUrl: 'blob:legacy-portrait',
      meta: {
        name: 'Lyria Ashenwood',
        description: 'An elf mage of the Northmarch.',
        personality: 'Soft-spoken and precise.',
        greeting: 'Something ancient watches.',
        alternateGreetings: ['Stay close.', 'The gate remembers.'],
        format: 'v2',
      },
    })
    const character = libraryRecordToCharacter(item)
    expect(character.id).toBe('lyria-ashenwood-legacy')
    expect(character.name).toBe('Lyria Ashenwood')
    expect(character.description).toBe('An elf mage of the Northmarch.')
    expect(character.personality).toBe('Soft-spoken and precise.')
    expect(character.greeting).toBe('Something ancient watches.')
    expect(character.alternateGreetings).toEqual(['Stay close.', 'The gate remembers.'])
    expect(character.portrait).toBe('blob:legacy-portrait')
    expect(character.gameStats?.enabled).toBe(false)
    expect(character.backstory).toBe('')
  })

  it('rehydrates a persona from meta.cardData and from legacy meta-only records', () => {
    const withCardData = record({
      id: 'wanderer-card',
      kind: 'personas',
      name: 'Wanderer',
      imageUrl: './api/library/personas/wanderer-card/image',
      meta: {
        name: 'Wanderer',
        cardData: {
          name: 'Wanderer',
          description: 'A traveler',
          personality: 'Curious',
          appearance: 'Weathered cloak',
          greeting: 'I came to see.',
          alternateGreetings: ['Tell me what the banners hid.'],
          exampleDialogue: 'We go in together.',
          systemPrompt: 'Speak as the Wanderer.',
          tags: ['traveler'],
          backstory: 'Left home at dusk.',
        },
      },
    })
    const persona = libraryRecordToPersona(withCardData)
    expect(persona.id).toBe('wanderer-card')
    expect(persona.alternateGreetings).toEqual(['Tell me what the banners hid.'])
    expect(persona.portrait).toBe('./api/library/personas/wanderer-card/image')
    expect(persona.backstory).toBe('Left home at dusk.')
    expect(persona.gameStats).toBeTruthy()

    const legacy = record({
      id: 'scribe-legacy',
      kind: 'personas',
      name: 'Ashen Scribe',
      imageUrl: 'blob:scribe-portrait',
      meta: {
        name: 'Ashen Scribe',
        description: 'A quiet scribe.',
        personality: 'Careful',
        greeting: 'I will write what we find.',
        alternateGreetings: ['Say it again.'],
        format: 'persona',
      },
    })
    const hydrated = libraryRecordToPersona(legacy)
    expect(hydrated.id).toBe('scribe-legacy')
    expect(hydrated.alternateGreetings).toEqual(['Say it again.'])
    expect(hydrated.portrait).toBe('blob:scribe-portrait')
    expect(hydrated.description).toBe('A quiet scribe.')
    expect(hydrated.gameStats.enabled).toBe(false)
  })

  it('builds a full character and persona from a parsed card for live store upsert', () => {
    const card = parseCardJson({
      spec: 'chara_card_v2',
      data: {
        name: 'Lyria Ashenwood',
        description: 'An elf mage.',
        personality: 'Precise',
        first_mes: 'Something ancient watches.',
        alternate_greetings: ['Stay close.'],
        mes_example: 'Lyria: Stay close.',
        character_book: { entries: [{ name: 'Gate', keys: ['gate'], content: 'Ruined.' }] },
      },
    })
    const character = parsedCardToLibraryCharacter(card, 'lyria-live', 'portrait.png')
    expect(character.id).toBe('lyria-live')
    expect(character.portrait).toBe('portrait.png')
    expect(character.alternateGreetings).toEqual(['Stay close.'])
    expect(character.description).toBe('An elf mage.')

    const personaCard = parseCardJson({
      spec: 'chara_card_v2',
      data: {
        name: 'Wanderer',
        description: 'A traveler',
        first_mes: 'Hello.',
        alternate_greetings: ['Again.'],
      },
    })
    const persona = parsedCardToLibraryPersona({ ...personaCard, kind: 'persona' }, 'wanderer-live', 'persona.png')
    expect(persona.id).toBe('wanderer-live')
    expect(persona.portrait).toBe('persona.png')
    expect(persona.alternateGreetings).toEqual(['Again.'])
    expect(persona.gameStats).toBeTruthy()
  })
})
