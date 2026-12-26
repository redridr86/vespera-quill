import { describe, expect, it } from 'vitest'
import { cardToCharacter, exportMarinaraCard, parseCardJson } from './cards'
import { bindLorebook, exportLorebookJson, parseLorebookJson, stackLorebooks } from './lorebooks'
import { exportChatPresetJson, parseChatPresetJson } from './chatPresets'
import { connectorCanLeaveDemo, resolveDemoMode, shouldUseDemoResponder } from './demoMode'
import { parseDndBeyondId, sheetFromDndBeyondJson, sheetFromUnknown } from './sheetImport'
import { createBlankSheet } from './sheets'
import { APP_VERSION } from '../version'

const marinara = {
  type: 'marinara_character',
  version: 1,
  exportedAt: '2026-12-26T00:00:00.000Z',
  data: {
    spec: 'chara_card_v2',
    spec_version: '2.0',
    data: {
      name: 'Mira Vale',
      summary: 'A dusk courier.',
      description: 'Public description only.',
      personality: 'Dry humor.',
      scenario: 'A rain-soaked quay.',
      first_mes: 'You made it.',
      mes_example: 'Mira: Keep the lantern low.',
      creator_notes: 'Private note',
      system_prompt: 'Speak as Mira.',
      post_history_instructions: 'Stay in scene.',
      tags: ['courier'],
      creator: 'Kevin',
      character_version: '1.2',
      alternate_greetings: ['Late again.'],
      extensions: {
        nameColor: 'linear-gradient(90deg, #ec4b97, #f29744, #36cdde)',
        dialogueColor: '#6c5ce7',
        messageBoxColor: '#1b1b28',
        textColor: '#f3eadc',
        talkativeness: 62,
        fav: true,
        world: 'Northmarch',
        backstory: 'Raised on the salt road.',
        appearance: 'Ink-stained gloves.',
        publicFace: 'Polite and unreadable.',
        nameAliases: ['Mira', 'The Vale'],
        wardrobe: { items: [{ name: 'storm cloak' }] },
        cardFieldAlternatives: [{ label: 'alt', value: 'x' }],
        depth_prompt: { depth: 4, prompt: 'note' },
        versioningEnabled: true,
        importMetadata: { source: 'chub' },
        chub: { id: 12 },
        customUnknown: 'keep-me',
        fiveESheet: { name: 'Mira Vale', className: 'Rogue', level: 3, abilities: { str: 8, dex: 16, con: 12, int: 13, wis: 10, cha: 14 } },
      },
      character_book: {
        name: 'Quay Lore',
        entries: [{ keys: ['quay'], secondary_keys: ['rain'], content: 'The quay floods at dusk.', comment: 'Quay', constant: false, selective: true, insertion_order: 10 }],
      },
    },
    spriteCatalog: { version: 1, folders: [], sprites: {} },
    avatar: 'data:image/png;base64,abc',
    metadata: { createdAt: 'a', updatedAt: 'b', comment: 'card' },
  },
}

describe('v0.0.4 marinara cards', () => {
  it('maps marinara_character 1-to-1 without mashing fields', () => {
    const card = parseCardJson(marinara)
    expect(card.format).toBe('marinara_character')
    expect(card.fields.description).toBe('Public description only.')
    expect(card.fields.backstory).toBe('Raised on the salt road.')
    expect(card.fields.appearance).toBe('Ink-stained gloves.')
    expect(card.avatar).toContain('data:image/png')
    expect(card.otherNames).toEqual(['Mira', 'The Vale'])
    expect(card.colors?.dialogueColor).toBe('#6c5ce7')
    expect(card.lorebook?.entries).toHaveLength(1)
    expect(card.sheet?.className).toBe('Rogue')
    const character = cardToCharacter(card)
    expect(character.description).toBe('Public description only.')
    expect(character.backstory).toBe('Raised on the salt road.')
    const exported = exportMarinaraCard(character, 'character') as { data: { data: { extensions: Record<string, unknown> } } }
    expect(exported.data.data.extensions.customUnknown).toBe('keep-me')
    expect(exported.data.data.extensions.dialogueColor).toBe('#6c5ce7')
  })
})

describe('lorebook stacking', () => {
  it('stacks global, world, and character books by priority and preserves export flags', () => {
    const globalBook = parseLorebookJson({ name: 'Global', entries: [{ keys: ['gate'], content: 'Global gate.', constant: true }] })
    const worldBook = parseLorebookJson({ name: 'World', entries: [{ keys: ['ash'], content: 'World ash.', selective: true, secondary_keys: ['gate'] }] })
    const charBook = parseLorebookJson(marinara.data.data.character_book)
    const stacked = stackLorebooks({
      lorebooks: [globalBook, worldBook, charBook],
      bindings: [
        bindLorebook({ lorebookId: globalBook.id, scope: 'global', priority: 10 }),
        bindLorebook({ lorebookId: worldBook.id, scope: 'world', worldId: 'world-1', priority: 20 }),
        bindLorebook({ lorebookId: charBook.id, scope: 'character', characterId: 'mira', priority: 30 }),
      ],
      worldId: 'world-1',
      characterIds: ['mira'],
      haystack: 'rain on the quay by the ash gate',
    })
    expect(stacked.map((entry) => entry.content)).toEqual(expect.arrayContaining(['Global gate.', 'World ash.', 'The quay floods at dusk.']))
    const exported = exportLorebookJson(charBook, 'sillytavern') as { entries: Array<Record<string, unknown>> }
    expect(exported.entries[0].selective).toBe(true)
    expect(exported.entries[0].secondary_keys).toEqual(['rain'])
  })
})

describe('chat presets', () => {
  it('roundtrips toggles and dropdowns from SillyTavern-style JSON', () => {
    const raw = {
      name: 'Storyteller',
      temp: 0.7,
      top_p: 0.9,
      streaming: true,
      wrap_in_quotes: false,
      tokenizer: 'llama',
      prompt_order: [{ identifier: 'main', enabled: true }],
      prompts: [{ identifier: 'main', name: 'Main', enabled: false, role: 'system', content: 'Stay vivid.' }],
    }
    const preset = parseChatPresetJson(raw)
    expect(preset.toggles.streaming).toBe(true)
    expect(preset.toggles.wrap_in_quotes).toBe(false)
    expect(preset.dropdowns.tokenizer).toBe('llama')
    expect(preset.toggles['prompt.main']).toBe(false)
    const exported = exportChatPresetJson(preset)
    expect(exported.streaming).toBe(true)
    expect(exported.wrap_in_quotes).toBe(false)
    expect(exported.tokenizer).toBe('llama')
    expect((exported.prompts as Array<{ enabled: boolean }>)[0].enabled).toBe(false)
  })
})

describe('local AI demo exemption', () => {
  it('lets local providers leave demo mode without an API key', () => {
    const ollama = { id: 'text-primary', kind: 'text' as const, provider: 'ollama', label: 'Ollama', baseUrl: 'http://127.0.0.1:11434/v1', apiKey: '', model: 'llama3.1', enabled: true }
    expect(connectorCanLeaveDemo(ollama)).toBe(true)
    expect(resolveDemoMode({ explicitDemoMode: false, connector: ollama })).toBe(false)
    expect(shouldUseDemoResponder({ demoMode: false, connector: ollama })).toBe(false)
    expect(shouldUseDemoResponder({ demoMode: false, connector: { ...ollama, provider: 'demo' } })).toBe(false)
    expect(resolveDemoMode({ explicitDemoMode: true, connector: ollama })).toBe(true)
    const openai = { ...ollama, provider: 'openai', baseUrl: 'https://api.openai.com/v1' }
    expect(connectorCanLeaveDemo(openai)).toBe(false)
  })
})

describe('5e sheet importer and state', () => {
  it('parses D&D Beyond ids and Marinara sheet blobs', () => {
    expect(parseDndBeyondId('https://www.dndbeyond.com/characters/424242')).toBe('424242')
    const sheet = sheetFromUnknown({ name: 'Mira', className: 'Rogue', level: 3, hp: 18, maxHp: 18 }, 'Mira')
    expect(sheet.proficiency).toBe(2)
    expect(sheet.deathSaves?.successes).toBe(0)
    const ddb = sheetFromDndBeyondJson({ data: { name: 'Bram', baseHitPoints: 12, classes: [{ level: 2, definition: { name: 'Fighter' } }], race: { fullName: 'Human' }, stats: [{ id: 1, value: 16 }] } })
    expect(ddb.className).toBe('Fighter')
    expect(ddb.abilities.str).toBe(16)
    const blank = createBlankSheet({ ownerId: 'x', ownerKind: 'character', name: 'X', ruleset: 'dnd-5.2.1' })
    expect(blank.attunement).toEqual(['', '', ''])
    expect(APP_VERSION).toBe('0.0.4')
  })
})
