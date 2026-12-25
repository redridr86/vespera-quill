import type { Character, StoryCard } from '../types'
import { decodeBase64Json, isPng, readPngTextChunks } from './png'

export type CardFormat = 'marinara' | 'v2' | 'v3' | 'persona' | 'unknown'

export interface MappedField {
  source: string
  target: string
  value: string
}

export interface ParsedCard {
  format: CardFormat
  kind: 'character' | 'persona'
  name: string
  fields: Record<string, string>
  mapping: MappedField[]
  greetings: string[]
  tags: string[]
  lore: { title: string; body: string; keywords: string[] }[]
  avatar?: string
  raw: unknown
  warnings: string[]
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null
}

function str(value: unknown): string {
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  return ''
}

function firstString(record: Record<string, unknown>, keys: string[]): { key: string; value: string } | null {
  for (const key of keys) {
    const value = str(record[key]).trim()
    if (value) return { key, value }
  }
  return null
}

function collectLore(raw: unknown): ParsedCard['lore'] {
  const record = asRecord(raw)
  if (!record) return []
  const book = asRecord(record.character_book) ?? asRecord(record.lorebook) ?? asRecord(record.worldbook)
  const entries = (book?.entries ?? record.entries ?? record.lore) as unknown
  const list = Array.isArray(entries) ? entries : entries && typeof entries === 'object' ? Object.values(entries) : []
  return list
    .map((entry, index) => {
      const item = asRecord(entry)
      if (!item) return null
      const keys = item.keys ?? item.key ?? item.keywords
      const keywords = Array.isArray(keys) ? keys.map(str).filter(Boolean) : str(keys).split(',').map((k) => k.trim()).filter(Boolean)
      return {
        title: str(item.name ?? item.comment ?? item.title) || `Lore ${index + 1}`,
        body: str(item.content ?? item.entry ?? item.text),
        keywords,
      }
    })
    .filter((entry): entry is ParsedCard['lore'][number] => Boolean(entry && entry.body))
}

function detectFormat(record: Record<string, unknown>): CardFormat {
  const spec = str(record.spec).toLowerCase()
  const format = str(record.format ?? record.engine ?? record.marinara).toLowerCase()
  if (spec.includes('v3') || spec === 'chara_card_v3') return 'v3'
  if (spec.includes('v2') || spec === 'chara_card_v2') return 'v2'
  if (format.includes('marinara') || record.marinara || record.backstory || record.appearance) return 'marinara'
  if (record.persona || str(record.kind).toLowerCase() === 'persona') return 'persona'
  if (record.data && asRecord(record.data)) return detectFormat(asRecord(record.data)!)
  if (record.name && (record.description || record.personality || record.first_mes)) return 'v2'
  return 'unknown'
}

function unwrap(record: Record<string, unknown>): Record<string, unknown> {
  const data = asRecord(record.data)
  return data ? { ...record, ...data } : record
}

export function parseCardJson(raw: unknown, avatar?: string): ParsedCard {
  const root = asRecord(raw)
  if (!root) throw new Error('Card JSON must be an object')
  const record = unwrap(root)
  const format = detectFormat(root) === 'unknown' ? detectFormat(record) : detectFormat(root)
  const kind: ParsedCard['kind'] =
    format === 'persona' || str(record.kind).toLowerCase() === 'persona' || Boolean(record.persona) ? 'persona' : 'character'

  const mapping: MappedField[] = []
  const fields: Record<string, string> = {}
  const take = (target: string, keys: string[]) => {
    const hit = firstString(record, keys)
    if (hit) {
      fields[target] = hit.value
      mapping.push({ source: hit.key, target, value: hit.value })
    }
  }

  take('name', ['name', 'char_name', 'character_name', 'persona_name'])
  take('description', ['description', 'desc', 'summary'])
  take('personality', ['personality', 'traits'])
  take('backstory', ['backstory', 'history', 'background'])
  take('appearance', ['appearance', 'looks'])
  take('scenario', ['scenario', 'world_scenario'])
  take('greeting', ['first_mes', 'first_message', 'greeting', 'firstMessage'])
  take('exampleDialogue', ['mes_example', 'example_dialogue', 'exampleDialogue', 'example_dialogs'])
  take('systemPrompt', ['system_prompt', 'systemPrompt', 'system'])
  take('creatorNotes', ['creator_notes', 'creatorNotes', 'creatorcomment'])

  const greetings = [
    fields.greeting,
    ...(Array.isArray(record.alternate_greetings) ? record.alternate_greetings.map(str) : []),
    ...(Array.isArray(record.greetings) ? record.greetings.map(str) : []),
  ].filter(Boolean)

  const tags = Array.isArray(record.tags) ? record.tags.map(str).filter(Boolean) : str(record.tags).split(',').map((t) => t.trim()).filter(Boolean)
  const lore = collectLore(record)
  const warnings: string[] = []
  if (!fields.name) warnings.push('No name field found; a placeholder will be used.')
  if (format === 'unknown') warnings.push('Unrecognized card schema; mapped whatever fields were present.')
  if (lore.length) warnings.push(`Found ${lore.length} embedded lore/worldbook entries.`)

  return {
    format,
    kind,
    name: fields.name || 'Imported Character',
    fields,
    mapping,
    greetings,
    tags,
    lore,
    avatar: avatar ?? (str(record.avatar) || str(record.image) || undefined),
    raw,
    warnings,
  }
}

export function parseCardFile(bytes: Uint8Array, filename: string, textFallback?: string): ParsedCard {
  const lower = filename.toLowerCase()
  if (isPng(bytes) || lower.endsWith('.png')) {
    const chunks = readPngTextChunks(bytes)
    const preferred = ['ccv3', 'chara', 'marinara', 'persona']
    const chunk = preferred.map((key) => chunks.find((c) => c.keyword.toLowerCase() === key)).find(Boolean) ?? chunks[0]
    if (!chunk) throw new Error('PNG has no embedded character metadata (chara / ccv3 / marinara).')
    let parsed: unknown
    try {
      parsed = decodeBase64Json(chunk.text)
    } catch {
      parsed = JSON.parse(chunk.text)
    }
    const card = parseCardJson(parsed)
    if (chunk.keyword.toLowerCase() === 'ccv3') card.format = 'v3'
    if (chunk.keyword.toLowerCase() === 'chara' && card.format === 'unknown') card.format = 'v2'
    card.avatar = `data:image/png;base64,${bytesToBase64(bytes)}`
    return card
  }

  const text = textFallback ?? new TextDecoder().decode(bytes)
  return parseCardJson(JSON.parse(text))
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.slice(i, i + chunk))
  }
  return btoa(binary)
}

export function cardToCharacter(card: ParsedCard, overrides?: Partial<Character>): Character {
  const description = [card.fields.description, card.fields.backstory, card.fields.appearance].filter(Boolean).join('\n\n')
  return {
    id: overrides?.id ?? crypto.randomUUID(),
    name: overrides?.name ?? card.name,
    title: card.kind === 'persona' ? 'Persona' : 'Imported',
    role: card.kind === 'persona' ? 'player' : 'ally',
    species: 'Unknown',
    className: card.kind === 'persona' ? 'Persona' : 'Adventurer',
    level: 1,
    hp: 10,
    maxHp: 10,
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
    personality: overrides?.personality ?? card.fields.personality ?? '',
    description: overrides?.description ?? description,
    backstory: card.fields.backstory ?? '',
    appearance: card.fields.appearance ?? '',
    scenario: card.fields.scenario ?? '',
    greeting: overrides?.greeting ?? card.greetings[0] ?? '',
    exampleDialogue: card.fields.exampleDialogue ?? '',
    systemPrompt: card.fields.systemPrompt ?? '',
    tags: card.tags,
    avatarHue: Math.floor(Math.random() * 360),
    portrait: card.avatar,
    inScene: true,
    alternateGreetings: card.greetings.slice(1),
    loreIds: [],
    outfits: [],
    gameStats: {
      enabled: false,
      iconMode: 'avatar',
      trackerFields: [],
      tree: 'auto',
      strongIn: [],
      weakIn: [],
      startingSheets: {},
    },
    ...overrides,
  }
}

export function loreToCards(card: ParsedCard): StoryCard[] {
  return card.lore.map((entry) => ({
    id: crypto.randomUUID(),
    kind: 'lore',
    title: entry.title,
    body: entry.body,
    keywords: entry.keywords,
    state: 'smart',
    secrets: [],
    knownBy: [],
  }))
}
