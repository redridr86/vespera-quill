import type {
  Character,
  ChatMessage,
  ChatSession,
  Lorebook,
  LorebookBinding,
  LorebookEntry,
  LorebookEntryRuntime,
  LorebookSet,
  Persona,
} from '../types'
import { estimateTokens, testPrimaryKeys, testSecondaryKeys, type KeywordMatchOptions } from './lorebookMatch'
import { semanticMatch } from './semanticLore'
import { resolvePosition } from './lorebooks'

export interface ActivatedLore {
  book: Lorebook
  entry: LorebookEntry
  matchedKeys: string[]
  source: 'constant' | 'keyword' | 'sticky' | 'recursive' | 'semantic'
  score?: number
}

export interface LorebookScanResult {
  activated: ActivatedLore[]
  beforeChar: ActivatedLore[]
  afterChar: ActivatedLore[]
  atDepth: ActivatedLore[]
  outlets: ActivatedLore[]
  runtime: Record<string, LorebookEntryRuntime>
  skippedBudget: ActivatedLore[]
}

function folderEnabled(book: Lorebook, folderId: string | null | undefined): boolean {
  if (!folderId) return true
  const folders = book.folders ?? []
  let current = folders.find((folder) => folder.id === folderId)
  const seen = new Set<string>()
  while (current) {
    if (!current.enabled) return false
    if (!current.parentFolderId || seen.has(current.id)) break
    seen.add(current.id)
    current = folders.find((folder) => folder.id === current?.parentFolderId)
  }
  return true
}

export function lorebookIsActive(options: {
  book: Lorebook
  bindings: LorebookBinding[]
  worldId: string
  characterIds: string[]
  personaId?: string
  chatId?: string
  chatLorebookIds?: string[]
  sets?: LorebookSet[]
  chatSetIds?: string[]
}): boolean {
  const { book } = options
  if (!book.enabled) return false
  if (book.isGlobal) return true
  if (options.chatLorebookIds?.includes(book.id)) return true
  if (options.chatId && book.chatIds?.includes(options.chatId)) return true
  if (book.characterIds?.some((id) => options.characterIds.includes(id))) return true
  if (options.personaId && book.personaIds?.includes(options.personaId)) return true
  const setIds = new Set([...(options.chatSetIds ?? [])])
  if (options.sets?.some((set) => setIds.has(set.id) && set.lorebookIds.includes(book.id))) return true
  return options.bindings.some((binding) => {
    if (!binding.enabled || binding.lorebookId !== book.id) return false
    if (binding.scope === 'global') return true
    if (binding.scope === 'world') return binding.worldId === options.worldId
    return Boolean(binding.characterId && (options.characterIds.includes(binding.characterId) || binding.characterId === options.personaId))
  })
}

function matchOptions(entry: LorebookEntry): KeywordMatchOptions {
  return {
    matchWholeWords: entry.matchWholeWords ?? false,
    caseSensitive: entry.caseSensitive ?? false,
    useRegex: Boolean(entry.useRegex),
  }
}

function scanText(messages: ChatMessage[], userText: string, depth: number): string {
  const history = messages.map((message) => message.content)
  const all = userText ? [...history, userText] : history
  const slice = depth > 0 ? all.slice(-depth) : all
  return slice.join('\n')
}

function passesFilters(entry: LorebookEntry, characters: Character[], persona: Persona | null): boolean {
  const ids = new Set(characters.map((character) => character.id))
  const names = new Set(characters.map((character) => character.name.toLowerCase()))
  const tags = new Set(characters.flatMap((character) => character.tags.map((tag) => tag.toLowerCase())))
  if (persona) {
    ids.add(persona.id)
    names.add(persona.name.toLowerCase())
    persona.tags.forEach((tag) => tags.add(tag.toLowerCase()))
  }
  const idMode = entry.characterFilterMode ?? 'any'
  const filterIds = entry.characterFilterIds ?? []
  if (idMode !== 'any' && filterIds.length) {
    const hit = filterIds.some((id) => ids.has(id) || names.has(id.toLowerCase()))
    if (idMode === 'include' && !hit) return false
    if (idMode === 'exclude' && hit) return false
  }
  const tagMode = entry.characterTagFilterMode ?? 'any'
  const filterTags = (entry.characterTagFilters ?? []).map((tag) => tag.toLowerCase())
  if (tagMode !== 'any' && filterTags.length) {
    const hit = filterTags.some((tag) => tags.has(tag))
    if (tagMode === 'include' && !hit) return false
    if (tagMode === 'exclude' && hit) return false
  }
  return true
}

function defaultRuntime(entry: LorebookEntry, previous?: LorebookEntryRuntime): LorebookEntryRuntime {
  return previous ?? {
    stickyCount: 0,
    cooldownRemaining: 0,
    delayRemaining: entry.delay && entry.delay > 0 ? entry.delay : 0,
    activations: 0,
  }
}

function pickGroupWinners(activated: ActivatedLore[], random: () => number): ActivatedLore[] {
  const grouped = new Map<string, ActivatedLore[]>()
  const ungrouped: ActivatedLore[] = []
  for (const item of activated) {
    const group = item.entry.group.trim()
    if (!group) {
      ungrouped.push(item)
      continue
    }
    const list = grouped.get(group) ?? []
    list.push(item)
    grouped.set(group, list)
  }
  const winners = [...ungrouped]
  for (const list of grouped.values()) {
    const sticky = list.filter((item) => item.source === 'sticky')
    const pool = sticky.length ? sticky : list
    const total = pool.reduce((sum, item) => sum + Math.max(1, item.entry.groupWeight ?? 100), 0)
    let roll = random() * total
    let chosen = pool[0]
    for (const item of pool) {
      roll -= Math.max(1, item.entry.groupWeight ?? 100)
      if (roll <= 0) {
        chosen = item
        break
      }
    }
    winners.push(chosen)
  }
  return winners
}

function entryMatches(entry: LorebookEntry, text: string): { matched: boolean; keys: string[] } {
  const options = matchOptions(entry)
  if (entry.constant) return { matched: true, keys: ['[constant]'] }
  const primary = testPrimaryKeys(entry.keys, text, options)
  if (!primary.matched) return { matched: false, keys: [] }
  if (entry.selective || entry.secondaryKeys.length) {
    if (!testSecondaryKeys(entry.secondaryKeys, text, entry.selectiveLogic, options)) return { matched: false, keys: [] }
  }
  return { matched: true, keys: primary.matchedKeys }
}

export function activateLorebooks(options: {
  lorebooks: Lorebook[]
  bindings: LorebookBinding[]
  worldId: string
  characters: Character[]
  persona?: Persona | null
  chat?: ChatSession | null
  messages: ChatMessage[]
  userText: string
  sets?: LorebookSet[]
  random?: () => number
  messageCount?: number
  semanticScores?: Record<string, { matched: boolean; score: number }>
  semanticThreshold?: number
}): LorebookScanResult {
  const random = options.random ?? Math.random
  const characterIds = [
    options.persona?.id,
    ...options.characters.map((character) => character.id),
  ].filter((id): id is string => Boolean(id))
  const books = options.lorebooks.filter((book) => lorebookIsActive({
    book,
    bindings: options.bindings,
    worldId: options.worldId,
    characterIds,
    personaId: options.persona?.id,
    chatId: options.chat?.id,
    chatLorebookIds: options.chat?.lorebookIds,
    sets: options.sets,
    chatSetIds: options.chat?.lorebookSetIds,
  }))

  const runtime: Record<string, LorebookEntryRuntime> = { ...(options.chat?.lorebookRuntime ?? {}) }
  const activated: ActivatedLore[] = []
  const seen = new Set<string>()

  const consider = (book: Lorebook, entry: LorebookEntry, text: string, recursionPass: boolean) => {
    const key = `${book.id}:${entry.id}`
    if (seen.has(key) || !entry.enabled || !folderEnabled(book, entry.folderId)) return
    if (!passesFilters(entry, options.characters, options.persona ?? null)) return
    if (entry.delayUntilRecursion && !recursionPass) return
    if (entry.excludeRecursion && recursionPass) return
    const state = defaultRuntime(entry, runtime[key])
    runtime[key] = state
    if (state.delayRemaining > 0) return
    if (state.cooldownRemaining > 0 && state.stickyCount <= 0) return
    if (entry.ephemeral != null && state.activations >= entry.ephemeral) return
    if (state.stickyCount > 0) {
      activated.push({ book, entry, matchedKeys: ['[sticky]'], source: 'sticky' })
      seen.add(key)
      return
    }
    const depth = entry.scanDepth == null ? book.scanDepth : entry.scanDepth
    const haystack = depth === 0 ? scanText(options.messages, options.userText, 0) : (text || scanText(options.messages, options.userText, depth || book.scanDepth))
    const hit = entryMatches(entry, haystack)
    const supplied = options.semanticScores?.[`${book.id}:${entry.id}`]
    const semantic = !hit.matched && book.semanticSearch
      ? (supplied ?? semanticMatch(haystack, `${entry.keys.join(' ')} ${entry.comment} ${entry.content}`, options.semanticThreshold ?? 0.28))
      : { matched: false, score: 0 }
    if (!hit.matched && !semantic.matched) return
    if (entry.useProbability && random() * 100 >= entry.probability) return
    activated.push({
      book,
      entry,
      matchedKeys: hit.matched ? hit.keys : [`semantic:${semantic.score.toFixed(2)}`],
      source: entry.constant ? 'constant' : recursionPass ? 'recursive' : hit.matched ? 'keyword' : 'semantic',
      score: hit.matched ? undefined : semantic.score,
    })
    seen.add(key)
  }

  for (const book of books) {
    const text = scanText(options.messages, options.userText, book.scanDepth)
    for (const entry of book.entries) consider(book, entry, text, false)
    if (!book.recursiveScanning) continue
    const maxDepth = book.maxRecursionDepth ?? 3
    for (let pass = 0; pass < maxDepth; pass += 1) {
      const before = activated.length
      const recursiveText = activated
        .filter((item) => item.book.id === book.id && !item.entry.preventRecursion)
        .map((item) => item.entry.content)
        .join('\n')
      if (!recursiveText) break
      for (const entry of book.entries) consider(book, entry, recursiveText, true)
      if (activated.length === before) break
    }
  }

  const winners = pickGroupWinners(activated, random)
  const ordered = [...winners].sort((a, b) => {
    if (a.entry.constant !== b.entry.constant) return a.entry.constant ? -1 : 1
    return a.entry.insertionOrder - b.entry.insertionOrder
  })

  const kept: ActivatedLore[] = []
  const skippedBudget: ActivatedLore[] = []
  const budgets = new Map<string, number>()
  const counts = new Map<string, number>()
  for (const item of ordered) {
    const used = budgets.get(item.book.id) ?? 0
    const count = counts.get(item.book.id) ?? 0
    const tokens = estimateTokens(item.entry.content)
    const limit = item.book.entryLimit ?? 100
    if (count >= limit || used + tokens > item.book.tokenBudget) {
      skippedBudget.push(item)
      continue
    }
    kept.push(item)
    budgets.set(item.book.id, used + tokens)
    counts.set(item.book.id, count + 1)
  }

  for (const item of kept) {
    const key = `${item.book.id}:${item.entry.id}`
    const state = defaultRuntime(item.entry, runtime[key])
    runtime[key] = {
      stickyCount: item.entry.sticky && item.entry.sticky > 0 ? item.entry.sticky : 0,
      cooldownRemaining: item.entry.cooldown && item.entry.cooldown > 0 ? item.entry.cooldown : 0,
      delayRemaining: 0,
      activations: state.activations + 1,
    }
  }
  for (const [key, state] of Object.entries(runtime)) {
    if (kept.some((item) => `${item.book.id}:${item.entry.id}` === key)) continue
    runtime[key] = {
      ...state,
      stickyCount: Math.max(0, state.stickyCount - 1),
      cooldownRemaining: Math.max(0, state.cooldownRemaining - 1),
      delayRemaining: Math.max(0, state.delayRemaining - 1),
    }
  }

  const byPosition = (position: string) => kept.filter((item) => resolvePosition(item.entry.position) === position)
    .sort((a, b) => a.entry.insertionOrder - b.entry.insertionOrder)

  return {
    activated: kept,
    beforeChar: byPosition('before_char'),
    afterChar: byPosition('after_char'),
    atDepth: byPosition('at_depth'),
    outlets: byPosition('outlet'),
    runtime,
    skippedBudget,
  }
}

export function formatLoreEntries(items: ActivatedLore[]): string {
  return items.map((item) => item.entry.content).filter(Boolean).join('\n\n')
}

export function testLorebookKeywords(book: Lorebook, text: string): Array<{ entry: LorebookEntry; matched: boolean; keys: string[] }> {
  return book.entries.map((entry) => {
    if (!entry.enabled) return { entry, matched: false, keys: [] }
    const hit = entryMatches(entry, text)
    return { entry, matched: hit.matched, keys: hit.keys }
  })
}

/** Backward-compatible stacking helper used by older prompt paths. */
export function stackLorebooks(options: {
  lorebooks: Lorebook[]
  bindings: LorebookBinding[]
  worldId: string
  characterIds: string[]
  haystack: string
}): LorebookEntry[] {
  const characters = options.characterIds.map((id) => ({ id, name: id, tags: [] } as unknown as Character))
  return activateLorebooks({
    lorebooks: options.lorebooks,
    bindings: options.bindings,
    worldId: options.worldId,
    characters,
    messages: [{ id: 'hay', role: 'user', speakerName: 'You', content: options.haystack, createdAt: 0 }],
    userText: '',
    random: () => 0,
  }).activated.map((item) => item.entry)
}
