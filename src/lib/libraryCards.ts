import type { Character, LibraryTab, Persona } from '../types'
import type { LibraryRecord } from './libraryStore'
import { cardToCharacter, cardToPersona, type ParsedCard } from './cards'
import { emptyGameStats, ensureGameStats } from './gameStats'
import { defaultPersona } from './migrate'

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

function asStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is string => typeof item === 'string')
}

function snapshotSource(item: LibraryRecord): Record<string, unknown> {
  return asRecord(item.meta.cardData) ?? item.meta
}

function portraitFrom(item: LibraryRecord, source: Record<string, unknown>): string | undefined {
  if (item.imageUrl) return item.imageUrl
  return typeof source.portrait === 'string' && source.portrait ? source.portrait : undefined
}

export function blankLibraryCharacter(id: string, name: string): Character {
  return {
    id,
    name,
    title: 'Imported',
    role: 'ally',
    species: '',
    className: '',
    level: 1,
    hp: 8,
    maxHp: 8,
    tempHp: 0,
    ac: 10,
    initiativeBonus: 0,
    speed: 30,
    proficiency: 2,
    abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
    spellSlots: [],
    conditions: [],
    inventory: [],
    abilitiesNotes: [],
    personality: '',
    description: '',
    backstory: '',
    appearance: '',
    scenario: '',
    greeting: '',
    alternateGreetings: [],
    exampleDialogue: '',
    systemPrompt: '',
    tags: [],
    avatarHue: 40,
    inScene: false,
    gameStats: emptyGameStats(),
  }
}

export function libraryRecordToCharacter(item: LibraryRecord): Character {
  const source = snapshotSource(item)
  const base = blankLibraryCharacter(item.id, asString(source.name, item.name) || item.name)
  const character: Character = {
    ...base,
    ...(source as Partial<Character>),
    id: item.id,
    name: asString(source.name, item.name) || item.name,
    title: asString(source.title, base.title),
    personality: asString(source.personality),
    description: asString(source.description),
    backstory: asString(source.backstory),
    appearance: asString(source.appearance),
    scenario: asString(source.scenario),
    greeting: asString(source.greeting),
    alternateGreetings: asStringList(source.alternateGreetings),
    exampleDialogue: asString(source.exampleDialogue),
    systemPrompt: asString(source.systemPrompt),
    tags: asStringList(source.tags),
    portrait: portraitFrom(item, source),
    gameStats: ensureGameStats(asRecord(source.gameStats) ? (source.gameStats as Character['gameStats']) : emptyGameStats()),
  }
  return character
}

export function libraryRecordToPersona(item: LibraryRecord): Persona {
  const source = snapshotSource(item)
  const name = asString(source.name, item.name) || item.name
  const persona: Persona = {
    ...defaultPersona(item.id, name),
    ...(source as Partial<Persona>),
    id: item.id,
    name,
    title: asString(source.title, 'Persona'),
    description: asString(source.description),
    personality: asString(source.personality),
    appearance: asString(source.appearance),
    greeting: asString(source.greeting),
    alternateGreetings: asStringList(source.alternateGreetings),
    exampleDialogue: asString(source.exampleDialogue),
    systemPrompt: asString(source.systemPrompt),
    tags: asStringList(source.tags),
    loreIds: asStringList(source.loreIds),
    outfits: asStringList(source.outfits),
    portrait: portraitFrom(item, source),
    backstory: asString(source.backstory),
    gameStats: ensureGameStats(asRecord(source.gameStats) ? (source.gameStats as Persona['gameStats']) : emptyGameStats()),
  }
  return persona
}

export function parsedCardToLibraryCharacter(card: ParsedCard, id: string, portrait?: string): Character {
  const mapped = cardToCharacter(card, { id })
  return {
    ...mapped,
    id,
    portrait: portrait || card.avatar,
    alternateGreetings: mapped.alternateGreetings ?? [],
    gameStats: ensureGameStats(mapped.gameStats),
  }
}

export function parsedCardToLibraryPersona(card: ParsedCard, id: string, portrait?: string): Persona {
  const mapped = cardToPersona(card)
  const persona: Persona = {
    ...defaultPersona(id, card.name),
    ...mapped,
    id,
    name: card.name,
    description: mapped.description ?? '',
    personality: mapped.personality ?? '',
    appearance: mapped.appearance ?? '',
    greeting: mapped.greeting ?? '',
    alternateGreetings: mapped.alternateGreetings ?? [],
    exampleDialogue: mapped.exampleDialogue ?? '',
    systemPrompt: mapped.systemPrompt ?? '',
    tags: mapped.tags ?? [],
    portrait: portrait || card.avatar,
    backstory: mapped.backstory ?? card.fields.backstory ?? '',
    gameStats: emptyGameStats(),
  }
  if (card.sheet) {
    persona.gameStats = {
      ...persona.gameStats,
      enabled: true,
      startingSheets: { ...persona.gameStats.startingSheets, 'dnd-5.2.1': { ...card.sheet, ownerId: id, ownerKind: 'persona' } },
    }
  }
  return persona
}

export function libraryCardSnapshot(owner: Character | Persona): Record<string, unknown> {
  return { ...owner, portrait: undefined }
}

export function libraryTabKind(tab: LibraryTab, card?: ParsedCard): 'characters' | 'personas' {
  if (card?.kind === 'persona' || tab === 'personas') return 'personas'
  return 'characters'
}
