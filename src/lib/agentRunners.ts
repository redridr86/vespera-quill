import type {
  ChatMessage,
  CyoaChoice,
  LoreDraft,
  Lorebook,
  QuestEntry,
  RelationshipEntry,
  SceneState,
  WeatherKind,
} from '../types'
import { asNumber, asRecord, asString, asStringList, extractJsonValue, withJsonRetry } from './agentJson'
import { completeAgent, type AgentCompleteRequest } from './agentComplete'
import {
  CYOA_PROMPT,
  DICE_REFEREE_PROMPT,
  LOREKEEPER_PROMPT,
  QUEST_TRACKER_PROMPT,
  RELATIONSHIP_TRACKER_PROMPT,
  STATE_TRACKER_PROMPT,
  SUMMARIZER_PROMPT,
  cyoaUserPrompt,
} from './agentPrompts'
import { clampChoiceCount } from './cyoa'
import { defaultSceneState } from './agentsRuntime'

const WEATHER: WeatherKind[] = ['clear', 'rain', 'snow', 'fog', 'storm', 'wind']

export function transcript(messages: ChatMessage[], limit: number): string {
  return messages.slice(-Math.max(2, limit)).map((message) => `${message.speakerName}: ${message.content}`).join('\n')
}

function weatherOf(value: unknown, fallback: WeatherKind): WeatherKind {
  const text = asString(value).toLowerCase() as WeatherKind
  return WEATHER.includes(text) ? text : fallback
}

export function parseQuestPayload(raw: string, existing: QuestEntry[]): QuestEntry[] {
  const json = asRecord(extractJsonValue(raw))
  const rows = Array.isArray(json.quests) ? json.quests : []
  if (!rows.length) throw new Error('Quest Tracker returned no quests array.')
  const next = [...existing]
  for (const row of rows) {
    const item = asRecord(row)
    const title = asString(item.title)
    if (!title) continue
    const id = asString(item.id)
    const statusRaw = asString(item.status, 'active')
    const status: QuestEntry['status'] = statusRaw === 'complete' || statusRaw === 'failed' ? statusRaw : 'active'
    const patch: QuestEntry = {
      id: id || crypto.randomUUID(),
      title,
      status,
      notes: asString(item.notes),
      objectives: asStringList(item.objectives),
    }
    const index = next.findIndex((quest) => quest.id === patch.id || quest.title.toLowerCase() === title.toLowerCase())
    if (index >= 0) next[index] = { ...next[index], ...patch, id: next[index].id }
    else next.unshift(patch)
  }
  return next.slice(0, 24)
}

export function parseRelationshipPayload(raw: string, existing: RelationshipEntry[]): RelationshipEntry[] {
  const json = asRecord(extractJsonValue(raw))
  const rows = Array.isArray(json.relationships) ? json.relationships : []
  if (!rows.length) throw new Error('Relationship Tracker returned no relationships array.')
  const next = [...existing]
  for (const row of rows) {
    const item = asRecord(row)
    const fromName = asString(item.fromName)
    const toName = asString(item.toName)
    if (!fromName || !toName) continue
    const current = next.find((entry) => (item.id && entry.id === item.id) || (entry.fromName === fromName && entry.toName === toName))
    if (current?.locked) continue
    const patch: RelationshipEntry = {
      id: current?.id ?? (asString(item.id) || crypto.randomUUID()),
      fromName,
      toName,
      label: asString(item.label, current?.label || 'watchful'),
      score: Math.max(-5, Math.min(5, Math.round(asNumber(item.score, current?.score ?? 0)))),
      notes: asString(item.notes, current?.notes || ''),
      locked: current?.locked,
    }
    if (current) Object.assign(current, patch)
    else next.push(patch)
  }
  return next.slice(0, 40)
}

export function parseStatePayload(raw: string, previous?: SceneState): SceneState {
  const json = asRecord(extractJsonValue(raw))
  const base = previous ?? defaultSceneState()
  const location = asString(json.location, base.location)
  if (!location) throw new Error('State tracker omitted location.')
  return {
    location,
    time: asString(json.time, base.time),
    weather: weatherOf(json.weather, base.weather),
    inventory: asString(json.inventory, base.inventory),
    notes: asString(json.notes, base.notes),
    present: asStringList(json.present).length ? asStringList(json.present) : base.present,
  }
}

export function parseSummaryPayload(raw: string): string {
  const json = asRecord(extractJsonValue(raw))
  const summary = asString(json.summary)
  if (summary.length < 8) throw new Error('Summarizer returned an empty summary.')
  return summary
}

export function parseLoreDraftPayload(raw: string, bookId: string): LoreDraft[] {
  const json = asRecord(extractJsonValue(raw))
  const rows = Array.isArray(json.drafts) ? json.drafts : []
  return rows.map((row) => {
    const item = asRecord(row)
    const keys = asStringList(item.keys)
    const content = asString(item.content)
    if (!keys.length || !content) throw new Error('Lorebook Keeper draft is missing keys or content.')
    return {
      id: crypto.randomUUID(),
      action: asString(item.action) === 'update' ? 'update' as const : 'create' as const,
      bookId,
      entryId: asString(item.entryId) || undefined,
      keys,
      content,
      comment: asString(item.comment, keys[0]),
    }
  }).slice(0, 8)
}

export function parseCyoaPayload(raw: string, count: number): CyoaChoice[] {
  const json = asRecord(extractJsonValue(raw))
  const rows = Array.isArray(json.choices) ? json.choices : []
  const limit = clampChoiceCount(count)
  const choices = rows.map((row) => {
    const item = asRecord(row)
    const label = asString(item.label)
    const text = asString(item.text, label)
    if (!label || !text) throw new Error('CYOA choice is missing a label or action.')
    return { id: crypto.randomUUID(), label: label.slice(0, 64), text }
  }).slice(0, limit)
  if (choices.length < 2) throw new Error('CYOA agent returned fewer than 2 choices.')
  return choices
}

export function parseDiceRefereePayload(raw: string): { needsRoll: boolean; expression: string; reason: string; enemyTurn: boolean } {
  const json = asRecord(extractJsonValue(raw))
  return {
    needsRoll: Boolean(json.needsRoll),
    expression: asString(json.expression, '1d20'),
    reason: asString(json.reason),
    enemyTurn: Boolean(json.enemyTurn),
  }
}

async function runJsonAgent<T>(request: Omit<AgentCompleteRequest, 'system' | 'user'> & { system: string; user: string; parse: (raw: string) => T }): Promise<T> {
  return withJsonRetry({
    attempts: 3,
    run: async (attempt) => completeAgent({
      ...request,
      user: attempt === 1 ? request.user : `${request.user}\n\nYour previous reply was invalid. Return valid JSON only.`,
    }),
    parse: request.parse,
  })
}

export async function runQuestTracker(options: {
  request: Omit<AgentCompleteRequest, 'system' | 'user' | 'agentId'>
  messages: ChatMessage[]
  quests: QuestEntry[]
  contextMessages: number
}): Promise<QuestEntry[]> {
  return runJsonAgent({
    ...options.request,
    agentId: 'quests',
    system: QUEST_TRACKER_PROMPT,
    user: `Current quests:\n${JSON.stringify(options.quests)}\n\nRecent story:\n${transcript(options.messages, options.contextMessages)}`,
    parse: (raw) => parseQuestPayload(raw, options.quests),
  })
}

export async function runRelationshipTracker(options: {
  request: Omit<AgentCompleteRequest, 'system' | 'user' | 'agentId'>
  messages: ChatMessage[]
  relationships: RelationshipEntry[]
  names: string[]
  contextMessages: number
}): Promise<RelationshipEntry[]> {
  return runJsonAgent({
    ...options.request,
    agentId: 'relationships',
    system: RELATIONSHIP_TRACKER_PROMPT,
    user: `Cast: ${options.names.join(', ')}\nCurrent relationships:\n${JSON.stringify(options.relationships)}\n\nRecent story:\n${transcript(options.messages, options.contextMessages)}`,
    parse: (raw) => parseRelationshipPayload(raw, options.relationships),
  })
}

export async function runStateTracker(options: {
  request: Omit<AgentCompleteRequest, 'system' | 'user' | 'agentId'>
  messages: ChatMessage[]
  previous?: SceneState
  contextMessages: number
}): Promise<SceneState> {
  return runJsonAgent({
    ...options.request,
    agentId: 'state',
    system: STATE_TRACKER_PROMPT,
    user: `Previous state:\n${JSON.stringify(options.previous ?? defaultSceneState())}\n\nRecent story:\n${transcript(options.messages, options.contextMessages)}`,
    parse: (raw) => parseStatePayload(raw, options.previous),
  })
}

export async function runSummarizer(options: {
  request: Omit<AgentCompleteRequest, 'system' | 'user' | 'agentId'>
  messages: ChatMessage[]
  previous?: string
  contextMessages: number
}): Promise<string> {
  return runJsonAgent({
    ...options.request,
    agentId: 'summarizer',
    system: SUMMARIZER_PROMPT,
    user: `Previous summary:\n${options.previous || '(none)'}\n\nRecent story:\n${transcript(options.messages, options.contextMessages)}`,
    parse: parseSummaryPayload,
  })
}

export async function runLorekeeper(options: {
  request: Omit<AgentCompleteRequest, 'system' | 'user' | 'agentId'>
  messages: ChatMessage[]
  book: Lorebook
  contextMessages: number
}): Promise<LoreDraft[]> {
  return runJsonAgent({
    ...options.request,
    agentId: 'lorekeeper',
    system: LOREKEEPER_PROMPT,
    user: `Target lorebook: ${options.book.name}\nExisting entries:\n${JSON.stringify(options.book.entries.map((entry) => ({ id: entry.id, keys: entry.keys, comment: entry.comment, content: entry.content.slice(0, 240) })))}\n\nRecent story:\n${transcript(options.messages, options.contextMessages)}`,
    parse: (raw) => parseLoreDraftPayload(raw, options.book.id),
  })
}

export async function runCyoaChoices(options: {
  request: Omit<AgentCompleteRequest, 'system' | 'user' | 'agentId'>
  messages: ChatMessage[]
  count: number
  contextMessages: number
  guide?: string
}): Promise<CyoaChoice[]> {
  const count = clampChoiceCount(options.count)
  return runJsonAgent({
    ...options.request,
    agentId: 'cyoa',
    system: CYOA_PROMPT,
    user: `${cyoaUserPrompt(count, options.guide)}\n\nRecent story:\n${transcript(options.messages, options.contextMessages)}`,
    parse: (raw) => parseCyoaPayload(raw, count),
  })
}

export async function runDiceReferee(options: {
  request: Omit<AgentCompleteRequest, 'system' | 'user' | 'agentId'>
  messages: ChatMessage[]
  contextMessages: number
  combatActive: boolean
}): Promise<{ needsRoll: boolean; expression: string; reason: string; enemyTurn: boolean }> {
  return runJsonAgent({
    ...options.request,
    agentId: 'dice',
    system: DICE_REFEREE_PROMPT,
    user: `Combat active: ${options.combatActive}\n\nRecent story:\n${transcript(options.messages, options.contextMessages)}`,
    parse: parseDiceRefereePayload,
  })
}
