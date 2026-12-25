import { describe, expect, it } from 'vitest'
import { SAMPLE_CHARACTERS, SAMPLE_PERSONA, createSampleSnapshot } from '../data/sample'
import { createChatSession } from './chats'
import { detectTreeFromDescription, emptyGameStats, ensureGameStats, gameStatsPromptBlock } from './gameStats'
import { defaultImageSettings, ensureImageSettings, parseCustomParameters } from './imageSettings'
import { assembleImagePrompt, generateImage, mockIllustration } from './imageGen'
import { migrateSnapshot } from './migrate'
import {
  addInventoryToSheet,
  addSpellToSheet,
  applyClassToSheet,
  applySpeciesToSheet,
  sheetFromCharacter,
  sheetFromPersona,
  skillModifier,
} from './sheets'
import {
  applyActionFor,
  deleteCustomSrdEntry,
  duplicateSrdEntry,
  editSrdEntry,
  getSrdEntry,
  listSrdEntries,
  resetSrdEntry,
} from './srdCatalog'
import { defaultConnectors } from './ai'

const persona = { ...SAMPLE_PERSONA, gameStats: ensureGameStats(SAMPLE_PERSONA.gameStats) }
const characters = SAMPLE_CHARACTERS.map((character) => ({ ...character, gameStats: ensureGameStats(character.gameStats) }))

describe('v0.0.2 chat creation', () => {
  it.each(['novel', 'visual', 'messenger'] as const)('creates a %s chat and copies sheets plus tracker fields', (mode) => {
    const chat = createChatSession({
      input: {
        title: `${mode} test`,
        mode,
        premise: 'A lantern is lit at the gate.',
        personaId: persona.id,
        characterIds: ['pc-garrick', 'ally-lyria'],
        ruleset: 'dnd-5.2.1',
      },
      characters,
      personas: [persona],
    })
    expect(chat.mode).toBe(mode)
    expect(chat.messages[0]?.content).toContain('lantern')
    expect(chat.sheets[persona.id]?.ownerKind).toBe('persona')
    expect(chat.sheets['pc-garrick']?.className).toBe('Fighter')
    expect(chat.sheets['ally-lyria']?.className).toBe('Wizard')
    expect(chat.trackerByOwner[persona.id]?.[0]?.key).toBe('Hope')
    expect(chat.characterIds).toEqual(['pc-garrick', 'ally-lyria'])
  })
})

describe('SRD 5.2.1 select / edit / apply', () => {
  it('lists selectable species and applies edits', () => {
    const human = listSrdEntries('species').find((item) => item.name === 'Human')
    expect(human).toBeTruthy()
    const edited = editSrdEntry([], 'species', human!.id, { ...human, name: 'Human', description: 'Edited human entry.' })
    expect(getSrdEntry('species', human!.id, edited)?.description).toContain('Edited human')
    const reset = resetSrdEntry(edited, 'species', human!.id)
    expect(getSrdEntry('species', human!.id, reset)?.description).not.toContain('Edited human')
  })

  it('duplicates homebrew and deletes custom entries', () => {
    const fireball = listSrdEntries('spells').find((item) => item.name === 'Fireball')
    expect(fireball).toBeTruthy()
    const dup = duplicateSrdEntry([], fireball!)
    expect(dup.entry.custom).toBe(true)
    expect(listSrdEntries('spells', dup.overrides).some((item) => item.id === dup.entry.id)).toBe(true)
    const deleted = deleteCustomSrdEntry(dup.overrides, 'spells', dup.entry.id)
    expect(listSrdEntries('spells', deleted).some((item) => item.id === dup.entry.id)).toBe(false)
  })

  it('applies SRD content onto a sheet', () => {
    let sheet = sheetFromCharacter(characters[0], 'dnd-5.2.1')
    sheet = applySpeciesToSheet(sheet, 'Elf')
    sheet = applyClassToSheet(sheet, 'Wizard')
    sheet = addSpellToSheet(sheet, { name: 'Fireball', level: 3 })
    sheet = addInventoryToSheet(sheet, 'Longsword')
    expect(sheet.species).toBe('Elf')
    expect(sheet.className).toBe('Wizard')
    expect(sheet.spells.some((spell) => spell.name === 'Fireball')).toBe(true)
    expect(sheet.inventory.some((item) => item.name === 'Longsword')).toBe(true)
    expect(applyActionFor('monsters')).toBe('combat')
    expect(applyActionFor('equipment')).toBe('inventory')
  })
})

describe('per-character and per-persona 5e sheets', () => {
  it('builds independent sheets for persona and cast', () => {
    const personaSheet = sheetFromPersona(persona, 'dnd-5.2.1')
    const garrick = sheetFromCharacter(characters.find((c) => c.id === 'pc-garrick')!, 'dnd-5.2.1')
    const lyria = sheetFromCharacter(characters.find((c) => c.id === 'ally-lyria')!, 'dnd-5.2.1')
    expect(personaSheet.ownerKind).toBe('persona')
    expect(garrick.ownerId).toBe('pc-garrick')
    expect(lyria.abilities.int).toBe(17)
    expect(skillModifier(garrick, 'athletics')).toBeGreaterThan(0)
    personaSheet.hp = 3
    expect(garrick.hp).not.toBe(3)
  })
})

describe('Marinara Game Stats state', () => {
  it('auto-detects a tree and injects enabled stats', () => {
    expect(detectTreeFromDescription('A hexer who drains curses from the gate.')).toBe('hexer')
    const stats = { ...emptyGameStats(), enabled: true, tree: 'auto' as const, strongIn: ['Curses'], trackerFields: [{ id: '1', key: 'Heat', value: '2' }] }
    const block = gameStatsPromptBlock({ name: 'Lyria', description: 'frost mage channeler of elements', gameStats: stats })
    expect(block).toContain('roleplay stats are enabled')
    expect(block).toContain('Heat: 2')
  })
})

describe('image connector config and generation', () => {
  it('exposes NovelAI defaults matching the connector layout', () => {
    const settings = defaultImageSettings('novelai-image')
    expect(settings.seed).toBe(-1)
    expect(settings.sampler).toBe('k_euler_ancestral')
    expect(settings.noiseSchedule).toBe('karras')
    expect(settings.promptPrefix).toContain('masterpiece')
    const connector = defaultConnectors().find((item) => item.id === 'image-primary')!
    expect(connector.provider).toBe('novelai-image')
    expect(ensureImageSettings(connector).steps).toBeGreaterThan(0)
    expect(parseCustomParameters('{"lora_scale_1":1}')).toEqual({ lora_scale_1: 1 })
  })

  it('assembles prompts and generates a demo illustration without a key', async () => {
    const settings = defaultImageSettings('novelai-image')
    const assembled = assembleImagePrompt({
      scene: 'The Ashen Gate under rain',
      characters,
      persona,
      settings,
    })
    expect(assembled.prompt).toContain('Ashen Gate')
    expect(assembled.prompt).toContain('masterpiece')
    const mock = mockIllustration(assembled.prompt, 64, 64)
    expect(mock.mocked).toBe(true)
    expect(mock.dataUrl.startsWith('data:image/svg+xml')).toBe(true)
    const connector = defaultConnectors().find((item) => item.kind === 'image')!
    const result = await generateImage({ prompt: assembled.prompt, negative: assembled.negative, connector, forceMock: true })
    expect(result.mocked).toBe(true)
  })
})

describe('snapshot migration', () => {
  it('upgrades a v0.0.1 snapshot into chats, personas, and image settings', () => {
    const sample = createSampleSnapshot()
    const legacy = {
      ...sample,
      chats: undefined,
      personas: undefined,
      srdOverrides: undefined,
    }
    const migrated = migrateSnapshot(legacy as never)
    expect(migrated.chats.length).toBeGreaterThan(0)
    expect(migrated.personas.length).toBeGreaterThan(0)
    expect(migrated.connectors.find((item) => item.kind === 'image')?.image).toBeTruthy()
  })
})
