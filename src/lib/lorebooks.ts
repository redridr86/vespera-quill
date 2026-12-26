import type { Lorebook, LorebookBinding, LorebookEntry, LorebookScope } from '../types'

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
    position: partial?.position ?? 'after_char',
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
  }
}

function parseEntry(raw: unknown, index: number): LorebookEntry | null {
  const item = asRecord(raw)
  if (!item) return null
  const keys = stringList(item.keys ?? item.key ?? item.keywords)
  const secondaryKeys = stringList(item.secondary_keys ?? item.secondaryKeys ?? item.keysecondary)
  const content = str(item.content ?? item.entry ?? item.text)
  if (!content && !keys.length) return null
  return emptyLorebookEntry({
    id: str(item.id ?? item.uid) || `entry-${index + 1}`,
    keys,
    secondaryKeys,
    content,
    comment: str(item.comment ?? item.name ?? item.title),
    enabled: item.enabled === undefined && item.disable === undefined ? true : bool(item.enabled, !bool(item.disable)),
    constant: bool(item.constant ?? item.alwaysActive ?? item.always_active),
    selective: bool(item.selective),
    selectiveLogic: num(item.selectiveLogic ?? item.selective_logic, 0),
    insertionOrder: num(item.insertion_order ?? item.order ?? item.priority, 100),
    position: str(item.position ?? item.insertion_position) || 'after_char',
    depth: num(item.depth, 4),
    role: str(item.role) || 'system',
    probability: num(item.probability, 100),
    useProbability: bool(item.useProbability ?? item.use_probability),
    excludeRecursion: bool(item.excludeRecursion ?? item.exclude_recursion),
    preventRecursion: bool(item.preventRecursion ?? item.prevent_recursion),
    delayUntilRecursion: bool(item.delayUntilRecursion ?? item.delay_until_recursion),
    scanDepth: item.scanDepth == null && item.scan_depth == null ? null : num(item.scanDepth ?? item.scan_depth, 4),
    caseSensitive: item.caseSensitive == null && item.case_sensitive == null ? null : bool(item.caseSensitive ?? item.case_sensitive),
    matchWholeWords: item.matchWholeWords == null && item.match_whole_words == null ? null : bool(item.matchWholeWords ?? item.match_whole_words),
    group: str(item.group),
    raw: item,
  })
}

function entriesFrom(raw: unknown): LorebookEntry[] {
  const record = asRecord(raw)
  const list = Array.isArray(raw)
    ? raw
    : Array.isArray(record?.entries)
      ? record!.entries as unknown[]
      : record?.entries && typeof record.entries === 'object'
        ? Object.values(record.entries as Record<string, unknown>)
        : []
  return list.map(parseEntry).filter((entry): entry is LorebookEntry => Boolean(entry))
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

export function parseLorebookJson(raw: unknown, fallbackName = 'Imported Lorebook'): Lorebook {
  const record = asRecord(raw) ?? {}
  const nested = asRecord(record.character_book) ?? asRecord(record.lorebook) ?? asRecord(record.worldbook) ?? asRecord(record.data) ?? record
  const book = asRecord(nested.character_book) ?? nested
  return {
    id: str(book.id) || crypto.randomUUID(),
    name: str(book.name ?? record.name) || fallbackName,
    description: str(book.description ?? record.description),
    enabled: book.enabled === undefined ? true : bool(book.enabled, true),
    scanDepth: num(book.scan_depth ?? book.scanDepth, 4),
    tokenBudget: num(book.token_budget ?? book.tokenBudget, 512),
    recursiveScanning: bool(book.recursive_scanning ?? book.recursiveScanning),
    entries: entriesFrom(book.entries ?? book),
    sourceFormat: detectLorebookFormat(record),
    raw: record,
  }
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
    entries,
  }
}

export function stackLorebooks(options: {
  lorebooks: Lorebook[]
  bindings: LorebookBinding[]
  worldId: string
  characterIds: string[]
  haystack: string
}): LorebookEntry[] {
  const books = new Map(options.lorebooks.map((book) => [book.id, book]))
  const active = options.bindings
    .filter((binding) => binding.enabled)
    .filter((binding) => {
      if (binding.scope === 'global') return true
      if (binding.scope === 'world') return binding.worldId === options.worldId
      return Boolean(binding.characterId && options.characterIds.includes(binding.characterId))
    })
    .sort((a, b) => b.priority - a.priority)

  const selected: LorebookEntry[] = []
  const seen = new Set<string>()
  for (const binding of active) {
    const book = books.get(binding.lorebookId)
    if (!book?.enabled) continue
    const hay = options.haystack.toLowerCase()
    for (const entry of [...book.entries].sort((a, b) => a.insertionOrder - b.insertionOrder)) {
      if (!entry.enabled) continue
      const key = `${book.id}:${entry.id}`
      if (seen.has(key)) continue
      if (entry.constant || matchesEntry(entry, hay, book.scanDepth)) {
        selected.push(entry)
        seen.add(key)
      }
    }
  }
  return selected
}

function matchesEntry(entry: LorebookEntry, haystack: string, scanDepth: number): boolean {
  void scanDepth
  const keys = entry.keys.map((key) => key.toLowerCase()).filter(Boolean)
  if (!keys.length) return false
  const primary = keys.some((key) => haystack.includes(key))
  if (!entry.selective) return primary
  const secondary = entry.secondaryKeys.map((key) => key.toLowerCase()).filter(Boolean)
  const secondaryHit = secondary.length === 0 || secondary.some((key) => haystack.includes(key))
  if (entry.selectiveLogic === 1) return primary || secondaryHit
  return primary && secondaryHit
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
