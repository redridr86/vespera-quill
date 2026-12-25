import { describe, expect, it } from 'vitest'
import { cardToCharacter, parseCardFile, parseCardJson } from './cards'
import { encodeBase64Json, encodePngWithText, readPngTextChunks } from './png'

const v2 = {
  spec: 'chara_card_v2',
  spec_version: '2.0',
  data: {
    name: 'Lyria Ashenwood',
    description: 'An elf mage of the Northmarch.',
    personality: 'Soft-spoken and precise.',
    scenario: 'At the Ashen Gate.',
    first_mes: 'Something ancient watches.',
    mes_example: 'Lyria: Stay close.',
    system_prompt: 'Speak as Lyria.',
    tags: ['mage'],
    character_book: {
      entries: [{ name: 'Ashen Gate', keys: ['gate'], content: 'A ruined fortress.' }],
    },
  },
}

describe('card importer', () => {
  it('maps Character Card V2 JSON', () => {
    const card = parseCardJson(v2)
    expect(card.format).toBe('v2')
    expect(card.name).toBe('Lyria Ashenwood')
    expect(card.fields.greeting).toContain('ancient')
    expect(card.lore).toHaveLength(1)
    expect(cardToCharacter(card).name).toBe('Lyria Ashenwood')
  })

  it('maps Character Card V3 JSON', () => {
    const card = parseCardJson({ ...v2, spec: 'chara_card_v3' })
    expect(card.format).toBe('v3')
    expect(card.fields.systemPrompt).toBe('Speak as Lyria.')
  })

  it('maps Marinara Engine character and persona cards', () => {
    const character = parseCardJson({
      format: 'marinara',
      kind: 'character',
      name: 'Garrick of Thornvale',
      description: 'A wall-captain.',
      personality: 'Watchful.',
      backstory: 'Survived the burning gate.',
      appearance: 'Ash-dark cloak.',
      greeting: 'We go in together.',
      lorebook: { entries: [{ title: 'Northmarch', keys: ['northmarch'], content: 'A fallen wall.' }] },
    })
    expect(character.format).toBe('marinara')
    expect(character.fields.backstory).toContain('burning')
    expect(character.lore[0].title).toBe('Northmarch')

    const persona = parseCardJson({
      format: 'marinara',
      kind: 'persona',
      name: 'Wanderer',
      description: 'A traveler at the gate.',
      personality: 'Curious.',
    })
    expect(persona.kind).toBe('persona')
  })

  it('reads PNG chara and ccv3 tEXt chunks', () => {
    const v2png = encodePngWithText('chara', encodeBase64Json(v2))
    const chunks = readPngTextChunks(v2png)
    expect(chunks[0].keyword).toBe('chara')
    const parsed = parseCardFile(v2png, 'lyria.png')
    expect(parsed.name).toBe('Lyria Ashenwood')
    expect(parsed.avatar?.startsWith('data:image/png')).toBe(true)

    const v3png = encodePngWithText('ccv3', encodeBase64Json({ ...v2, spec: 'chara_card_v3' }))
    expect(parseCardFile(v3png, 'lyria-v3.png').format).toBe('v3')
  })
})
