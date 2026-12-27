import type { CardColors, Character, FiveESheet, Persona } from '../types'
import { decodeBase64Json, isPng, readPngTextChunks } from './png'
import { parseLorebookJson } from './lorebooks'
import { sheetFromUnknown } from './sheetImport'
import { titleFromCardFields } from './cardDisplay'

export type CardFormat = 'marinara' | 'marinara_character' | 'marinara_persona' | 'v2' | 'v3' | 'persona' | 'unknown'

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
  lorebook?: ReturnType<typeof parseLorebookJson>
  avatar?: string
  otherNames: string[]
  colors?: CardColors
  talkativeness?: number
  fav?: boolean
  world?: string
  wardrobe?: unknown
  cardFieldAlternatives?: unknown
  depthPrompt?: unknown
  versioningEnabled?: boolean
  extensions: Record<string, unknown>
  spriteCatalog?: unknown
  importMetadata?: unknown
  chub?: unknown
  metadata?: Record<string, unknown>
  sheet?: FiveESheet
  envelope?: unknown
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

function firstString(record: Record<string, unknown>, keys: string[], preserveWhitespace = false): { key: string; value: string } | null {
  for (const key of keys) {
    const raw = str(record[key])
    const value = preserveWhitespace ? raw : raw.trim()
    if (preserveWhitespace ? raw.trim() : value) return { key, value }
  }
  return null
}

function stringList(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(str).map((item) => item.trim()).filter(Boolean)
  return str(value).split(',').map((item) => item.trim()).filter(Boolean)
}

function parseMaybeJson(value: unknown): unknown {
  if (typeof value !== 'string') return value
  const trimmed = value.trim()
  if (!trimmed.startsWith('[') && !trimmed.startsWith('{')) return value
  try {
    return JSON.parse(trimmed)
  } catch {
    return value
  }
}

export function collectAlternateGreetings(...sources: unknown[]): string[] {
  const greetings: string[] = []
  const seen = new Set<string>()
  const push = (value: unknown) => {
    const parsed = parseMaybeJson(value)
    if (Array.isArray(parsed)) {
      for (const item of parsed) {
        const text = str(item)
        if (!text.trim() || seen.has(text)) continue
        seen.add(text)
        greetings.push(text)
      }
      return
    }
    const text = str(parsed)
    if (!text.trim()) return
    if (text.includes('\n') && !Array.isArray(parsed)) {
      for (const line of text.split('\n')) {
        if (!line.trim() || seen.has(line)) continue
        seen.add(line)
        greetings.push(line)
      }
      return
    }
    if (!seen.has(text)) {
      seen.add(text)
      greetings.push(text)
    }
  }
  for (const source of sources) {
    const record = source && typeof source === 'object' && !Array.isArray(source) ? source as Record<string, unknown> : null
    if (!record) {
      push(source)
      continue
    }
    push(record.alternate_greetings)
    push(record.alternateGreetings)
    push(record.alternate_greeting)
    if (Array.isArray(record.greetings) && record.greetings.length > 1) push(record.greetings.slice(1))
  }
  return greetings
}

interface UnwrappedCard {
  root: Record<string, unknown>
  envelope: Record<string, unknown>
  data: Record<string, unknown>
  extensions: Record<string, unknown>
}

export function unwrapMarinaraCard(raw: unknown): UnwrappedCard {
  const root = asRecord(raw) ?? {}
  const envelope = asRecord(root.data) && (root.type || asRecord(root.data)?.spec || asRecord(asRecord(root.data)?.data))
    ? asRecord(root.data)!
    : root
  const nested = asRecord(envelope.data)
  const data = nested && (nested.name || nested.description || nested.first_mes || nested.personality || nested.alternate_greetings || nested.alternateGreetings)
    ? nested
    : envelope.data && asRecord(envelope.data)
      ? { ...envelope, ...asRecord(envelope.data)! }
      : envelope
  const extensions = asRecord(data.extensions) ?? asRecord(envelope.extensions) ?? asRecord(root.extensions) ?? {}
  return { root, envelope, data, extensions }
}

function detectFormat(root: Record<string, unknown>, envelope: Record<string, unknown>, data: Record<string, unknown>): CardFormat {
  const type = str(root.type ?? envelope.type).toLowerCase()
  if (type === 'marinara_character') return 'marinara_character'
  if (type === 'marinara_persona') return 'marinara_persona'
  const spec = str(envelope.spec ?? data.spec ?? root.spec).toLowerCase()
  if (spec.includes('v3') || spec === 'chara_card_v3') return 'v3'
  if (spec.includes('v2') || spec === 'chara_card_v2') return 'v2'
  const format = str(root.format ?? root.engine ?? envelope.format ?? data.marinara).toLowerCase()
  if (format.includes('marinara') || root.marinara || data.backstory || data.appearance || envelope.spriteCatalog) return 'marinara'
  if (root.persona || str(root.kind ?? data.kind).toLowerCase() === 'persona') return 'persona'
  if (data.name && (data.description || data.personality || data.first_mes)) return 'v2'
  return 'unknown'
}

function collectLore(data: Record<string, unknown>, envelope: Record<string, unknown>): ParsedCard['lore'] {
  const book = asRecord(data.character_book) ?? asRecord(envelope.character_book) ?? asRecord(data.lorebook) ?? asRecord(data.worldbook)
  const entries = (book?.entries ?? data.entries ?? data.lore) as unknown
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

export function parseCardJson(raw: unknown, avatar?: string): ParsedCard {
  const root = asRecord(raw)
  if (!root) throw new Error('Card JSON must be an object')
  const { envelope, data, extensions } = unwrapMarinaraCard(root)
  const format = detectFormat(root, envelope, data)
  const kind: ParsedCard['kind'] =
    format === 'marinara_persona' || format === 'persona' || str(data.kind ?? envelope.kind).toLowerCase() === 'persona' || Boolean(data.persona)
      ? 'persona'
      : 'character'

  const mapping: MappedField[] = []
  const fields: Record<string, string> = {}
  const take = (target: string, keys: string[], source: Record<string, unknown> = data) => {
    const hit = firstString(source, keys)
    if (hit) {
      fields[target] = hit.value
      mapping.push({ source: hit.key, target, value: hit.value })
    }
  }

  take('name', ['name', 'char_name', 'character_name', 'persona_name'])
  take('summary', ['summary'])
  take('description', ['description', 'desc'])
  take('personality', ['personality', 'traits'])
  take('backstory', ['backstory', 'history', 'background'], { ...data, ...extensions })
  take('appearance', ['appearance', 'looks'], { ...data, ...extensions })
  take('publicFace', ['publicFace', 'public_face'], { ...data, ...extensions })
  take('scenario', ['scenario', 'world_scenario'])
  {
    const hit = firstString(data, ['first_mes', 'first_message', 'greeting', 'firstMessage'], true)
    if (hit) {
      fields.greeting = hit.value
      mapping.push({ source: hit.key, target: 'greeting', value: hit.value })
    }
  }
  take('exampleDialogue', ['mes_example', 'example_dialogue', 'exampleDialogue', 'example_dialogs'])
  take('systemPrompt', ['system_prompt', 'systemPrompt', 'system'])
  take('creatorNotes', ['creator_notes', 'creatorNotes', 'creatorcomment'])
  take('postHistoryInstructions', ['post_history_instructions', 'postHistoryInstructions'])
  take('creator', ['creator'])
  take('characterVersion', ['character_version', 'characterVersion'])
  take('world', ['world'], { ...data, ...extensions })
  take('title', ['title', 'comment'])
  if (!fields.summary) take('summary', ['summary'], envelope)
  const metadata = asRecord(envelope.metadata) ?? asRecord(root.metadata)
  if (!fields.title && metadata) {
    const comment = str(metadata.comment).trim()
    if (comment) fields.title = comment
  }

  const alternateGreetings = collectAlternateGreetings(data, envelope, root, extensions)
  const greetings = [fields.greeting, ...alternateGreetings].filter(Boolean)

  const tags = Array.isArray(data.tags) ? data.tags.map(str).filter(Boolean) : str(data.tags).split(',').map((t) => t.trim()).filter(Boolean)
  const lore = collectLore(data, envelope)
  const bookRaw = data.character_book ?? envelope.character_book ?? data.lorebook ?? data.worldbook
  const lorebook = bookRaw ? parseLorebookJson(bookRaw, `${fields.name || 'Imported'} Lorebook`) : undefined
  const otherNames = stringList(extensions.nameAliases ?? data.nameAliases ?? data.otherNames)
  const colors: CardColors | undefined = (extensions.nameColor || extensions.dialogueColor || extensions.messageBoxColor || extensions.textColor || data.colors)
    ? {
        primary: str(extensions.nameColor) || '#d4b06a',
        secondary: str(extensions.dialogueColor) || '#9b7dff',
        accent: str(extensions.textColor) || '#f3eadc',
        nameColor: str(extensions.nameColor) || undefined,
        dialogueColor: str(extensions.dialogueColor) || undefined,
        messageBoxColor: str(extensions.messageBoxColor) || undefined,
        textColor: str(extensions.textColor) || undefined,
      }
    : undefined
  const sheetSource = extensions.fiveESheet ?? extensions.sheet ?? extensions.gameStats ?? data.fiveESheet ?? data.sheet ?? envelope.fiveESheet
  const sheet = sheetSource ? sheetFromUnknown(sheetSource, fields.name || 'Imported') : undefined
  const extractedAvatar = avatar
    || str(envelope.avatar)
    || str(root.avatar)
    || str(data.avatar)
    || str(data.image)
    || undefined
  const warnings: string[] = []
  if (!fields.name) warnings.push('No name field found; a placeholder will be used.')
  if (format === 'unknown') warnings.push('Unrecognized card schema; mapped whatever fields were present.')
  if (lore.length) warnings.push(`Found ${lore.length} embedded lore/worldbook entries.`)
  if (sheet) warnings.push('Found embedded 5e sheet data.')

  return {
    format,
    kind,
    name: fields.name || 'Imported Character',
    fields,
    mapping,
    greetings,
    tags,
    lore,
    lorebook,
    avatar: extractedAvatar,
    otherNames,
    colors,
    talkativeness: extensions.talkativeness == null ? undefined : Number(extensions.talkativeness),
    fav: typeof extensions.fav === 'boolean' ? extensions.fav : undefined,
    world: fields.world,
    wardrobe: extensions.wardrobe,
    cardFieldAlternatives: extensions.cardFieldAlternatives,
    depthPrompt: extensions.depth_prompt ?? extensions.depthPrompt,
    versioningEnabled: typeof extensions.versioningEnabled === 'boolean' ? extensions.versioningEnabled : undefined,
    extensions,
    spriteCatalog: envelope.spriteCatalog ?? root.spriteCatalog,
    importMetadata: extensions.importMetadata ?? envelope.metadata,
    chub: extensions.chub,
    metadata: asRecord(envelope.metadata) ?? undefined,
    sheet,
    envelope: root,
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

function preservedBag(card: ParsedCard): Partial<Character> {
  return {
    otherNames: card.otherNames,
    colors: card.colors,
    talkativeness: card.talkativeness,
    fav: card.fav,
    world: card.world,
    wardrobe: card.wardrobe,
    cardFieldAlternatives: card.cardFieldAlternatives,
    depthPrompt: card.depthPrompt,
    versioningEnabled: card.versioningEnabled,
    extensions: card.extensions,
    spriteCatalog: card.spriteCatalog,
    importMetadata: card.importMetadata,
    chub: card.chub,
    marinaraEnvelope: card.envelope,
    rawFields: asRecord(card.raw) ?? undefined,
    creator: card.fields.creator,
    creatorNotes: card.fields.creatorNotes,
    postHistoryInstructions: card.fields.postHistoryInstructions,
    publicFace: card.fields.publicFace,
    summary: card.fields.summary,
    cardVersion: card.fields.characterVersion,
  }
}

export function cardToCharacter(card: ParsedCard, overrides?: Partial<Character>): Character {
  const sheet = card.sheet
  return {
    id: overrides?.id ?? crypto.randomUUID(),
    name: overrides?.name ?? card.name,
    title: titleFromCardFields({ title: card.fields.title, comment: card.fields.title, creatorNotes: card.fields.creatorNotes }),
    role: card.kind === 'persona' ? 'player' : 'ally',
    species: sheet?.species || 'Unknown',
    className: sheet?.className || (card.kind === 'persona' ? 'Persona' : 'Adventurer'),
    subclass: sheet?.subclass,
    background: sheet?.background,
    level: sheet?.level ?? 1,
    hp: sheet?.hp ?? 10,
    maxHp: sheet?.maxHp ?? 10,
    tempHp: sheet?.tempHp ?? 0,
    ac: sheet?.ac ?? 10,
    initiativeBonus: sheet?.initiative ?? 0,
    speed: sheet?.speed ?? 30,
    proficiency: sheet?.proficiency ?? 2,
    abilities: sheet?.abilities ?? { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
    spellSlots: sheet?.spellSlots ?? [],
    conditions: sheet?.conditions ?? [],
    inventory: sheet?.inventory ?? [],
    abilitiesNotes: sheet?.features ?? [],
    personality: overrides?.personality ?? card.fields.personality ?? '',
    description: overrides?.description ?? card.fields.description ?? '',
    backstory: card.fields.backstory ?? '',
    appearance: card.fields.appearance ?? '',
    scenario: card.fields.scenario ?? '',
    greeting: overrides?.greeting ?? card.fields.greeting ?? card.greetings[0] ?? '',
    exampleDialogue: card.fields.exampleDialogue ?? '',
    systemPrompt: card.fields.systemPrompt ?? '',
    tags: card.tags,
    avatarHue: Math.floor(Math.random() * 360),
    portrait: card.avatar,
    inScene: true,
    alternateGreetings: card.fields.greeting ? card.greetings.filter((item) => item !== card.fields.greeting) : card.greetings.slice(card.greetings[0] && !card.fields.greeting ? 1 : 0),
    loreIds: [],
    outfits: [],
    gameStats: {
      enabled: Boolean(sheet),
      iconMode: 'avatar',
      trackerFields: [],
      tree: 'auto',
      strongIn: [],
      weakIn: [],
      startingSheets: sheet ? { 'dnd-5.2.1': sheet } : {},
    },
    ...preservedBag(card),
    ...overrides,
  }
}

export function cardToPersona(card: ParsedCard, id = crypto.randomUUID()): Partial<Persona> {
  return {
    id,
    name: card.name,
    title: titleFromCardFields({ title: card.fields.title, comment: card.fields.title, creatorNotes: card.fields.creatorNotes }),
    tags: card.tags,
    description: card.fields.description ?? '',
    personality: card.fields.personality ?? '',
    appearance: card.fields.appearance ?? '',
    backstory: card.fields.backstory ?? '',
    greeting: card.fields.greeting ?? card.greetings[0] ?? '',
    alternateGreetings: card.fields.greeting ? card.greetings.filter((item) => item !== card.fields.greeting) : card.greetings.slice(card.greetings[0] && !card.fields.greeting ? 1 : 0),
    exampleDialogue: card.fields.exampleDialogue ?? '',
    systemPrompt: card.fields.systemPrompt ?? '',
    portrait: card.avatar,
    summary: card.fields.summary,
    scenario: card.fields.scenario,
    otherNames: card.otherNames,
    colors: card.colors,
    talkativeness: card.talkativeness,
    creator: card.fields.creator,
    creatorNotes: card.fields.creatorNotes,
    postHistoryInstructions: card.fields.postHistoryInstructions,
    publicFace: card.fields.publicFace,
    world: card.world,
    fav: card.fav,
    wardrobe: card.wardrobe,
    cardFieldAlternatives: card.cardFieldAlternatives,
    depthPrompt: card.depthPrompt,
    versioningEnabled: card.versioningEnabled,
    extensions: card.extensions,
    spriteCatalog: card.spriteCatalog,
    importMetadata: card.importMetadata,
    chub: card.chub,
    marinaraEnvelope: card.envelope,
    rawFields: asRecord(card.raw) ?? undefined,
    cardVersion: card.fields.characterVersion,
  }
}

export function exportMarinaraCard(owner: Character | Persona, kind: 'character' | 'persona'): Record<string, unknown> {
  const envelope = asRecord(owner.marinaraEnvelope) ?? {}
  const previousData = asRecord(envelope.data) ?? {}
  const previousInner = asRecord(previousData.data) ?? asRecord(envelope.data) ?? {}
  const previousExt = asRecord(previousInner.extensions) ?? owner.extensions ?? {}
  const colors = owner.colors
  const extensions = {
    ...previousExt,
    ...(owner.extensions ?? {}),
    nameColor: colors?.nameColor ?? previousExt.nameColor,
    dialogueColor: colors?.dialogueColor ?? previousExt.dialogueColor,
    messageBoxColor: colors?.messageBoxColor ?? previousExt.messageBoxColor,
    textColor: colors?.textColor ?? previousExt.textColor,
    talkativeness: owner.talkativeness ?? previousExt.talkativeness,
    fav: owner.fav ?? previousExt.fav,
    world: owner.world ?? previousExt.world,
    backstory: 'backstory' in owner ? owner.backstory : previousExt.backstory,
    appearance: owner.appearance ?? previousExt.appearance,
    publicFace: owner.publicFace ?? previousExt.publicFace,
    nameAliases: owner.otherNames ?? previousExt.nameAliases,
    wardrobe: owner.wardrobe ?? previousExt.wardrobe,
    cardFieldAlternatives: owner.cardFieldAlternatives ?? previousExt.cardFieldAlternatives,
    depth_prompt: owner.depthPrompt ?? previousExt.depth_prompt,
    versioningEnabled: owner.versioningEnabled ?? previousExt.versioningEnabled,
    importMetadata: owner.importMetadata ?? previousExt.importMetadata,
    chub: owner.chub ?? previousExt.chub,
    fiveESheet: owner.gameStats?.startingSheets['dnd-5.2.1'] ?? previousExt.fiveESheet,
  }
  const inner = {
    ...previousInner,
    name: owner.name,
    summary: owner.summary ?? previousInner.summary ?? '',
    description: owner.description ?? '',
    personality: owner.personality ?? '',
    scenario: owner.scenario ?? previousInner.scenario ?? '',
    first_mes: owner.greeting ?? '',
    mes_example: owner.exampleDialogue ?? '',
    creator_notes: owner.creatorNotes ?? '',
    system_prompt: owner.systemPrompt ?? '',
    post_history_instructions: owner.postHistoryInstructions ?? previousInner.post_history_instructions ?? '',
    tags: owner.tags ?? [],
    creator: owner.creator ?? '',
    character_version: owner.cardVersion ?? previousInner.character_version ?? '1.0',
    alternate_greetings: (owner.alternateGreetings ?? []).filter((item) => item.trim()),
    extensions,
  }
  return {
    ...envelope,
    type: kind === 'persona' ? 'marinara_persona' : 'marinara_character',
    version: 1,
    exportedAt: new Date().toISOString(),
    data: {
      ...previousData,
      spec: previousData.spec ?? 'chara_card_v2',
      spec_version: previousData.spec_version ?? '2.0',
      data: inner,
      spriteCatalog: owner.spriteCatalog ?? previousData.spriteCatalog ?? { version: 1, folders: [], sprites: {} },
      avatar: owner.portrait ?? previousData.avatar,
      metadata: {
        ...(asRecord(previousData.metadata) ?? {}),
        updatedAt: new Date().toISOString(),
        comment: asRecord(previousData.metadata)?.comment ?? '',
      },
    },
  }
}

export function loreToCards(card: ParsedCard): import('../types').StoryCard[] {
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
