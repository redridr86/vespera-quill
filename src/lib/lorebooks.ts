import type { Lorebook, LorebookBinding, LorebookEntry, LorebookFolder, LorebookScope } from '../types'

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null
}

function str(value: unknown): string {
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  return ''
}

function num(value: unknown, fallback: number): number {
  const n = Number(value)
  return Number.isFinite(n) ? n : fallback
}

function nullableNum(value: unknown): number | null {
  if (value == null || value === '') return null
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

function bool(value: unknown, fallback = false): boolean {
  if (typeof value === 'boolean') return value
  if (value === 'true' || value === 1 || value === '1') return true
  if (value === 'false' || value === 0 || value === '0') return false
  return fallback
}

function stringList(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(str).map((item) => item.trim()).filter(Boolean)
  return str(value).split(',').map((item) => item.trim()).filter(Boolean)
}

function pick(record: Record<string, unknown>, ext: Record<string, unknown>, keys: string[]): unknown {
  for (const key of keys) {
    if (record[key] !== undefined && record[key] !== null && record[key] !== '') return record[key]
  }
  for (const key of keys) {
    if (ext[key] !== undefined && ext[key] !== null && ext[key] !== '') return ext[key]
  }
  return undefined
}

export const POSITION_LABELS: Record<string, string> = {
  before_char: '↑Char',
  after_char: '↓Char',
  at_depth: '@D',
  outlet: 'Outlet',
}

export function resolvePosition(value: unknown, fallback: LorebookEntry['position'] = 'after_char'): string {
  if (typeof value === 'string') {
    const lower = value.trim().toLowerCase()
    if (lower === 'before_char' || lower === 'before' || lower === '0') return 'before_char'
    if (lower === 'after_char' || lower === 'after' || lower === '1') return 'after_char'
    if (lower === 'at_depth' || lower === 'depth' || lower === '@d' || lower === '2' || lower === '4') return 'at_depth'
    if (lower === 'outlet' || lower === '7') return 'outlet'
    if (lower === '3' || lower === '5' || lower === '6') return lower === '3' ? 'at_depth' : 'after_char'
    if (['before_char', 'after_char', 'at_depth', 'outlet'].includes(value)) return value
  }
  const n = Number(value)
  if (n === 0) return 'before_char'
  if (n === 1 || n === 5 || n === 6) return 'after_char'
  if (n === 2 || n === 3 || n === 4) return 'at_depth'
  if (n === 7) return 'outlet'
  return fallback
}

export function resolveSelectiveLogic(value: unknown): number {
  if (typeof value === 'string') {
    const lower = value.trim().toLowerCase()
    if (lower === 'not_all' || lower === 'notall') return 1
    if (lower === 'not' || lower === 'not_any' || lower === 'notany') return 2
    if (lower === 'and_all' || lower === 'andall') return 3
    return 0
  }
  const n = Number(value)
  if (n === 1 || n === 2 || n === 3) return n
  return 0
}

export function emptyLorebookEntry(partial?: Partial<LorebookEntry>): LorebookEntry {
  return {
    id: partial?.id ?? crypto.randomUUID(),
    keys: partial?.keys ?? [],
    secondaryKeys: partial?.secondaryKeys ?? [],
    content: partial?.content ?? '',
    comment: partial?.comment ?? '',
    enabled: partial?.enabled ?? true,
    constant: partial?.constant ?? false,
    selective: partial?.selective ?? false,
    selectiveLogic: partial?.selectiveLogic ?? 0,
    insertionOrder: partial?.insertionOrder ?? 100,
    position: resolvePosition(partial?.position ?? 'after_char'),
    depth: partial?.depth ?? 4,
    role: partial?.role ?? 'system',
    probability: partial?.probability ?? 100,
    useProbability: partial?.useProbability ?? false,
    excludeRecursion: partial?.excludeRecursion ?? false,
    preventRecursion: partial?.preventRecursion ?? false,
    delayUntilRecursion: partial?.delayUntilRecursion ?? false,
    scanDepth: partial?.scanDepth ?? null,
    caseSensitive: partial?.caseSensitive ?? null,
    matchWholeWords: partial?.matchWholeWords ?? null,
    group: partial?.group ?? '',
    groupWeight: partial?.groupWeight ?? 100,
    sticky: partial?.sticky ?? null,
    cooldown: partial?.cooldown ?? null,
    delay: partial?.delay ?? null,
    ephemeral: partial?.ephemeral ?? null,
    folderId: partial?.folderId ?? null,
    locked: partial?.locked ?? false,
    useRegex: partial?.useRegex ?? false,
    outletName: partial?.outletName ?? '',
    characterFilterMode: partial?.characterFilterMode ?? 'any',
    characterFilterIds: partial?.characterFilterIds ?? [],
    characterTagFilterMode: partial?.characterTagFilterMode ?? 'any',
    characterTagFilters: partial?.characterTagFilters ?? [],
    tags: partial?.tags ?? [],
    raw: partial?.raw,
  }
}

export function createLorebook(name = 'New Lorebook'): Lorebook {
  return {
    id: crypto.randomUUID(),
    name,
    description: '',
    enabled: true,
    scanDepth: 4,
    tokenBudget: 512,
    recursiveScanning: false,
    entries: [],
    sourceFormat: 'vespera',
    category: 'world',
    entryLimit: 100,
    maxRecursionDepth: 3,
    isGlobal: false,
    characterIds: [],
    personaIds: [],
    chatIds: [],
    folders: [],
    tags: [],
  }
}

function parseCharacterFilter(raw: unknown): { mode: LorebookEntry['characterFilterMode']; ids: string[]; tags: string[] } {
  const record = asRecord(raw)
  if (!record) return { mode: 'any', ids: [], tags: [] }
  const names = stringList(record.names ?? record.ids)
  const tags = stringList(record.tags)
  const exclude = bool(record.isExclude)
  return { mode: names.length || tags.length ? (exclude ? 'exclude' : 'include') : 'any', ids: names, tags }
}

function parseEntry(raw: unknown, index: number): LorebookEntry | null {
  const item = asRecord(raw)
  if (!item) return null
  const ext = asRecord(item.extensions) ?? {}
  const keys = stringList(pick(item, ext, ['keys', 'key', 'keywords']))
  const secondaryKeys = stringList(pick(item, ext, ['secondary_keys', 'secondaryKeys', 'keysecondary']))
  const content = str(item.content ?? item.entry ?? item.text)
  if (!content && !keys.length) return null
  const filter = parseCharacterFilter(pick(item, ext, ['characterFilter', 'character_filter']))
  const enabled = item.enabled === undefined && item.disable === undefined
    ? true
    : bool(item.enabled, !bool(item.disable))
  const positionRaw = pick(item, ext, ['position', 'insertion_position'])
  const extPosition = ext.position
  const position = resolvePosition(
    typeof extPosition === 'number' && (positionRaw === undefined || positionRaw === (extPosition === 0 ? 'before_char' : 'after_char') || positionRaw === 0 || positionRaw === 1)
      ? extPosition
      : positionRaw,
  )
  return emptyLorebookEntry({
    id: str(item.id ?? item.uid) || `entry-${index + 1}`,
    keys,
    secondaryKeys,
    content,
    comment: str(item.comment ?? item.name ?? item.title),
    enabled,
    constant: bool(pick(item, ext, ['constant', 'alwaysActive', 'always_active'])),
    selective: bool(pick(item, ext, ['selective'])) || secondaryKeys.length > 0,
    selectiveLogic: resolveSelectiveLogic(pick(item, ext, ['selectiveLogic', 'selective_logic'])),
    insertionOrder: num(pick(item, ext, ['insertion_order', 'order', 'priority']), 100),
    position,
    depth: num(pick(item, ext, ['depth']), 4),
    role: str(pick(item, ext, ['role'])) || 'system',
    probability: num(pick(item, ext, ['probability']), 100),
    useProbability: bool(pick(item, ext, ['useProbability', 'use_probability'])),
    excludeRecursion: bool(pick(item, ext, ['excludeRecursion', 'exclude_recursion'])),
    preventRecursion: bool(pick(item, ext, ['preventRecursion', 'prevent_recursion'])),
    delayUntilRecursion: bool(pick(item, ext, ['delayUntilRecursion', 'delay_until_recursion'])),
    scanDepth: nullableNum(pick(item, ext, ['scanDepth', 'scan_depth'])),
    caseSensitive: pick(item, ext, ['caseSensitive', 'case_sensitive']) == null ? null : bool(pick(item, ext, ['caseSensitive', 'case_sensitive'])),
    matchWholeWords: pick(item, ext, ['matchWholeWords', 'match_whole_words']) == null ? null : bool(pick(item, ext, ['matchWholeWords', 'match_whole_words'])),
    group: str(pick(item, ext, ['group'])),
    groupWeight: num(pick(item, ext, ['groupWeight', 'group_weight', 'weight']), 100),
    sticky: nullableNum(pick(item, ext, ['sticky'])),
    cooldown: nullableNum(pick(item, ext, ['cooldown'])),
    delay: nullableNum(pick(item, ext, ['delay'])),
    ephemeral: nullableNum(pick(item, ext, ['ephemeral'])),
    folderId: str(pick(item, ext, ['folderId', 'folder_id'])) || null,
    locked: bool(pick(item, ext, ['locked'])),
    useRegex: bool(pick(item, ext, ['useRegex', 'regex'])),
    outletName: str(pick(item, ext, ['outletName', 'outlet_name'])),
    characterFilterMode: (str(pick(item, ext, ['characterFilterMode'])) as LorebookEntry['characterFilterMode']) || filter.mode,
    characterFilterIds: stringList(pick(item, ext, ['characterFilterIds'])).length ? stringList(pick(item, ext, ['characterFilterIds'])) : filter.ids,
    characterTagFilterMode: (str(pick(item, ext, ['characterTagFilterMode'])) as LorebookEntry['characterTagFilterMode']) || (filter.tags.length ? filter.mode : 'any'),
    characterTagFilters: stringList(pick(item, ext, ['characterTagFilters'])).length ? stringList(pick(item, ext, ['characterTagFilters'])) : filter.tags,
    tags: stringList(pick(item, ext, ['tags'])),
    raw: item,
  })
}

export function entriesFrom(raw: unknown): LorebookEntry[] {
  if (Array.isArray(raw)) return raw.map(parseEntry).filter((entry): entry is LorebookEntry => Boolean(entry))
  const record = asRecord(raw)
  if (!record) return []
  if (Array.isArray(record.entries)) {
    return record.entries.map(parseEntry).filter((entry): entry is LorebookEntry => Boolean(entry))
  }
  if (record.entries && typeof record.entries === 'object') {
    return Object.values(record.entries as Record<string, unknown>).map(parseEntry).filter((entry): entry is LorebookEntry => Boolean(entry))
  }
  const values = Object.values(record)
  if (values.length && values.every((item) => asRecord(item) && (asRecord(item)!.content != null || asRecord(item)!.key != null || asRecord(item)!.keys != null))) {
    return values.map(parseEntry).filter((entry): entry is LorebookEntry => Boolean(entry))
  }
  return []
}

export function detectLorebookFormat(raw: unknown): Lorebook['sourceFormat'] {
  const record = asRecord(raw)
  if (!record) return 'vespera'
  if (record.type === 'marinara_lorebook' || record.marinara || record.spriteCatalog) return 'marinara'
  if (record.spec === 'chara_card_v3' || record.spec_version === '3.0') return 'ccv3'
  if (record.spec === 'chara_card_v2' || record.character_book) return 'ccv2'
  if (record.entries || record.scan_depth != null || record.token_budget != null) return 'sillytavern'
  return 'vespera'
}

function parseFolders(raw: unknown): LorebookFolder[] {
  if (!Array.isArray(raw)) return []
  return raw.map((item, index) => {
    const record = asRecord(item) ?? {}
    return {
      id: str(record.id) || `folder-${index + 1}`,
      name: str(record.name) || `Folder ${index + 1}`,
      enabled: record.enabled === undefined ? true : bool(record.enabled, true),
      parentFolderId: str(record.parentFolderId ?? record.parent_folder_id) || null,
      order: num(record.order, index),
    }
  })
}

export function parseLorebookJson(raw: unknown, fallbackName = 'Imported Lorebook'): Lorebook {
  const record = asRecord(raw) ?? {}
  const nested = asRecord(record.character_book) ?? asRecord(record.lorebook) ?? asRecord(record.worldbook) ?? asRecord(record.data) ?? record
  const book = asRecord(nested.character_book) ?? nested
  const entries = entriesFrom(book.entries ?? book)
  return {
    id: str(book.id) || crypto.randomUUID(),
    name: str(book.name ?? record.name) || fallbackName,
    description: str(book.description ?? record.description),
    enabled: book.enabled === undefined ? true : bool(book.enabled, true),
    scanDepth: num(book.scan_depth ?? book.scanDepth, 4),
    tokenBudget: num(book.token_budget ?? book.tokenBudget, 512),
    recursiveScanning: bool(book.recursive_scanning ?? book.recursiveScanning),
    entries,
    sourceFormat: detectLorebookFormat(record),
    raw: record,
    category: (str(book.category) as Lorebook['category']) || 'world',
    entryLimit: num(book.entry_limit ?? book.entryLimit, 100),
    maxRecursionDepth: num(book.max_recursion_depth ?? book.maxRecursionDepth, 3),
    isGlobal: bool(book.isGlobal ?? book.is_global),
    characterIds: stringList(book.characterIds ?? book.character_ids),
    personaIds: stringList(book.personaIds ?? book.persona_ids),
    chatIds: stringList(book.chatIds ?? book.chat_ids),
    folders: parseFolders(book.folders),
    tags: stringList(book.tags),
  }
}

export function reimportLorebook(book: Lorebook): Lorebook {
  if (!book.raw) return book
  const parsed = parseLorebookJson(book.raw, book.name)
  return {
    ...book,
    ...parsed,
    id: book.id,
    name: parsed.name || book.name,
    raw: book.raw,
    isGlobal: book.isGlobal ?? parsed.isGlobal,
    characterIds: book.characterIds?.length ? book.characterIds : parsed.characterIds,
    personaIds: book.personaIds?.length ? book.personaIds : parsed.personaIds,
    chatIds: book.chatIds?.length ? book.chatIds : parsed.chatIds,
  }
}

export function reimportEmptyLorebooks(books: Lorebook[]): Lorebook[] {
  return books.map((book) => (book.entries.length === 0 && book.raw ? reimportLorebook(book) : book))
}

function exportEntry(entry: LorebookEntry): Record<string, unknown> {
  return {
    ...(entry.raw ?? {}),
    id: entry.id,
    keys: entry.keys,
    secondary_keys: entry.secondaryKeys,
    content: entry.content,
    comment: entry.comment,
    enabled: entry.enabled,
    constant: entry.constant,
    selective: entry.selective,
    selectiveLogic: entry.selectiveLogic,
    insertion_order: entry.insertionOrder,
    position: entry.position,
    depth: entry.depth,
    role: entry.role,
    probability: entry.probability,
    useProbability: entry.useProbability,
    excludeRecursion: entry.excludeRecursion,
    preventRecursion: entry.preventRecursion,
    delayUntilRecursion: entry.delayUntilRecursion,
    scanDepth: entry.scanDepth,
    caseSensitive: entry.caseSensitive,
    matchWholeWords: entry.matchWholeWords,
    group: entry.group,
    groupWeight: entry.groupWeight,
    sticky: entry.sticky,
    cooldown: entry.cooldown,
    delay: entry.delay,
    extensions: {
      ...((asRecord(entry.raw?.extensions) ?? {})),
      position: entry.position === 'before_char' ? 0 : entry.position === 'after_char' ? 1 : entry.position === 'at_depth' ? 4 : 7,
      depth: entry.depth,
      probability: entry.probability,
      useProbability: entry.useProbability,
      selectiveLogic: entry.selectiveLogic,
      match_whole_words: entry.matchWholeWords,
      case_sensitive: entry.caseSensitive,
      prevent_recursion: entry.preventRecursion,
      exclude_recursion: entry.excludeRecursion,
      delay_until_recursion: entry.delayUntilRecursion,
      sticky: entry.sticky,
      cooldown: entry.cooldown,
      delay: entry.delay,
      group: entry.group,
      group_weight: entry.groupWeight,
    },
  }
}

export function exportLorebookJson(book: Lorebook, format: Lorebook['sourceFormat'] = book.sourceFormat): Record<string, unknown> {
  const entries = book.entries.map(exportEntry)
  if (format === 'ccv2' || format === 'ccv3') {
    return {
      ...(book.raw ?? {}),
      name: book.name,
      description: book.description,
      scan_depth: book.scanDepth,
      token_budget: book.tokenBudget,
      recursive_scanning: book.recursiveScanning,
      entries,
    }
  }
  return {
    ...(book.raw ?? {}),
    type: format === 'marinara' ? 'marinara_lorebook' : 'sillytavern_worldinfo',
    name: book.name,
    description: book.description,
    enabled: book.enabled,
    scan_depth: book.scanDepth,
    token_budget: book.tokenBudget,
    recursive_scanning: book.recursiveScanning,
    entries: Object.fromEntries(entries.map((entry, index) => [String(index), entry])),
  }
}

export function bindLorebook(options: {
  lorebookId: string
  scope: LorebookScope
  worldId?: string
  characterId?: string
  priority?: number
}): LorebookBinding {
  return {
    id: crypto.randomUUID(),
    lorebookId: options.lorebookId,
    scope: options.scope,
    worldId: options.worldId,
    characterId: options.characterId,
    priority: options.priority ?? 100,
    enabled: true,
  }
}

export function lorebookPromptBlock(entries: LorebookEntry[]): string {
  if (!entries.length) return ''
  return ['Lorebooks:', ...entries.map((entry) => `- ${entry.comment || entry.keys.join(', ') || 'Entry'}: ${entry.content}`)].join('\n')
}

export { stackLorebooks } from './lorebookActivate'
