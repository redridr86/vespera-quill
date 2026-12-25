import type { Character, ImportPreview, Persona } from '../types'
import { uid } from './ids'
import { extractCardPayloadFromPng, isPng } from './png'

type Json = Record<string, unknown>

function asRecord(value: unknown): Json | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Json) : null
}

function str(value: unknown): string {
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  return ''
}

function strList(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(str).filter(Boolean)
  if (typeof value === 'string' && value.trim()) return value.split(',').map((s) => s.trim()).filter(Boolean)
  return []
}

function pick(obj: Json, keys: string[]): string {
  for (const key of keys) {
    const value = str(obj[key])
    if (value) return value
  }
  return ''
}

export function detectCardFormat(payload: unknown): ImportPreview['format'] {
  const root = asRecord(payload)
  if (!root) return 'unknown'
  const spec = str(root.spec).toLowerCase()
  if (spec === 'chara_card_v3' || spec === 'character_card_v3') return 'v3'
  if (spec === 'chara_card_v2' || spec === 'character_card_v2') return 'v2'
  if (root.marinara || root.marinara_version || str(root.format).toLowerCase().includes('marinara')) return 'marinara'
  if (root.personaStats || root.avatarCrop || root.savedStatusOptions) return 'persona'
  if (root.data && asRecord(root.data)) {
    const data = asRecord(root.data)!
    if (data.group_only_greetings || data.assets) return 'v3'
    if (data.first_mes || data.mes_example) return 'v2'
  }
  if (root.backstory || root.appearance || root.lorebooks || root.sprites) return 'marinara'
  if (root.first_mes || root.mes_example || root.description) return 'json'
  if (root.name && (root.personality || root.description)) return 'persona'
  return 'unknown'
}

function loreFromBook(book: unknown): ImportPreview['loreEntries'] {
  const rec = asRecord(book)
  const entries = rec?.entries
  const list = Array.isArray(entries) ? entries : entries && typeof entries === 'object' ? Object.values(entries) : []
  return list
    .map((entry) => {
      const e = asRecord(entry)
      if (!e) return null
      const title = pick(e, ['comment', 'name', 'title', 'keys']) || 'Lore entry'
      const body = pick(e, ['content', 'entry', 'text', 'body'])
      const keywords = strList(e.keys ?? e.key ?? e.keywords)
      if (!body) return null
      return { title, body, keywords }
    })
    .filter((x): x is ImportPreview['loreEntries'][number] => Boolean(x))
}

function extrasFrom(data: Json, known: Set<string>): Record<string, string> {
  const extras: Record<string, string> = {}
  for (const [key, value] of Object.entries(data)) {
    if (known.has(key)) continue
    if (typeof value === 'string' && value.trim()) extras[key] = value
    else if (typeof value === 'number' || typeof value === 'boolean') extras[key] = String(value)
  }
  return extras
}

export function mapCardPayload(payload: unknown, sourceName: string, avatarDataUrl?: string): ImportPreview {
  const format = detectCardFormat(payload)
  const root = asRecord(payload) ?? {}
  const data = asRecord(root.data) ?? root
  const warnings: string[] = []
  const name = pick(data, ['name', 'char_name', 'nickname']) || sourceName.replace(/\.[^.]+$/, '')
  if (!pick(data, ['name', 'char_name'])) warnings.push('No name field found; using the file name.')

  const description = pick(data, ['description', 'desc', 'summary'])
  const personality = pick(data, ['personality', 'persona'])
  const scenario = pick(data, ['scenario', 'world_scenario'])
  const firstMessage = pick(data, ['first_mes', 'first_message', 'greeting', 'firstMessage'])
  const exampleDialogue = pick(data, ['mes_example', 'example_dialogue', 'exampleDialogue'])
  const systemPrompt = pick(data, ['system_prompt', 'systemPrompt'])
  const backstory = pick(data, ['backstory', 'background'])
  const appearance = pick(data, ['appearance', 'looks'])
  const tags = strList(data.tags)
  const creatorNotes = pick(data, ['creator_notes', 'creatorcomment'])

  const loreEntries = [
    ...loreFromBook(data.character_book),
    ...loreFromBook(data.lorebook),
    ...loreFromBook(root.lorebook),
    ...loreFromBook(root.lorebooks),
  ]

  const known = new Set([
    'name', 'char_name', 'nickname', 'description', 'desc', 'summary', 'personality', 'persona',
    'scenario', 'world_scenario', 'first_mes', 'first_message', 'greeting', 'firstMessage',
    'mes_example', 'example_dialogue', 'exampleDialogue', 'system_prompt', 'systemPrompt',
    'backstory', 'background', 'appearance', 'looks', 'tags', 'creator_notes', 'creatorcomment',
    'character_book', 'lorebook', 'alternate_greetings', 'extensions', 'creator', 'character_version',
    'post_history_instructions', 'avatar', 'talkativeness',
  ])

  const extras = extrasFrom(data, known)
  if (creatorNotes) extras.creator_notes = creatorNotes
  const postHistory = pick(data, ['post_history_instructions'])
  if (postHistory) extras.post_history_instructions = postHistory

  const kind: ImportPreview['kind'] =
    format === 'persona' || Boolean(root.personaStats) || sourceName.toLowerCase().includes('persona')
      ? 'persona'
      : 'character'

  const mapped: ImportPreview['mapped'] = {
    name,
    title: pick(data, ['title', 'comment']) || (kind === 'persona' ? 'Persona' : 'Imported Character'),
    description,
    personality,
    scenario,
    firstMessage,
    exampleDialogue,
    systemPrompt,
    backstory,
    appearance,
    tags,
    portraitUrl: avatarDataUrl,
    source: format,
  }

  if (kind === 'persona') {
    mapped.persona = {
      name,
      description,
      personality,
      appearance,
      backstory,
    }
  }

  if (format === 'unknown') warnings.push('Unrecognized card shape; review the mapped fields before importing.')
  if (!description && !personality) warnings.push('Card has little descriptive text.')

  return {
    sourceName,
    format,
    kind,
    mapped,
    extras,
    warnings,
    avatarDataUrl,
    loreEntries,
  }
}

export async function previewCardFile(file: File): Promise<ImportPreview> {
  const buffer = new Uint8Array(await file.arrayBuffer())
  if (isPng(buffer) || file.type === 'image/png' || file.name.toLowerCase().endsWith('.png')) {
    const extracted = await extractCardPayloadFromPng(buffer)
    return mapCardPayload(extracted.payload, file.name, extracted.avatarDataUrl)
  }
  const text = new TextDecoder().decode(buffer)
  const payload = JSON.parse(text) as unknown
  return mapCardPayload(payload, file.name)
}

export function previewToCharacter(preview: ImportPreview, overrides?: Partial<Character>): Character {
  const m = { ...preview.mapped, ...overrides }
  return {
    id: uid('char'),
    name: m.name || 'Unnamed',
    title: m.title || 'Imported Character',
    role: 'ally',
    species: 'Unknown',
    className: 'Adventurer',
    level: 1,
    hp: 10,
    maxHp: 10,
    tempHp: 0,
    ac: 10,
    initiativeBonus: 0,
    proficiency: 2,
    abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
    spellSlots: [],
    conditions: [],
    inventory: [],
    personality: m.personality || '',
    appearance: m.appearance || '',
    backstory: m.backstory || '',
    description: m.description || '',
    scenario: m.scenario || '',
    firstMessage: m.firstMessage || '',
    exampleDialogue: m.exampleDialogue || '',
    systemPrompt: m.systemPrompt || '',
    tags: m.tags || [],
    avatarHue: Math.floor(Math.random() * 360),
    portraitUrl: m.portraitUrl,
    activeInScene: true,
    source: preview.format,
  }
}

export function previewToPersona(preview: ImportPreview): Persona {
  const p = preview.mapped.persona
  return {
    id: uid('persona'),
    name: p?.name || preview.mapped.name || 'Traveler',
    description: p?.description || preview.mapped.description || '',
    personality: p?.personality || preview.mapped.personality || '',
    appearance: p?.appearance || preview.mapped.appearance || '',
    backstory: p?.backstory || preview.mapped.backstory || '',
  }
}
