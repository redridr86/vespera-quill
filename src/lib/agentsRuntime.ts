import type {
  ActiveLoreHit,
  ChatAgents,
  ChatSession,
  QuestEntry,
  RelationshipEntry,
  SceneState,
  WeatherKind,
} from '../types'
import { ensureChatAgents } from './appSettings'

export function chatAgents(chat?: ChatSession | null): ChatAgents {
  return ensureChatAgents(chat?.agents)
}

export function defaultSceneState(): SceneState {
  return { location: 'Unknown', time: 'Evening', weather: 'clear', inventory: '', notes: '' }
}

export function inferSceneState(previous: SceneState | undefined, text: string): SceneState {
  const next = { ...(previous ?? defaultSceneState()) }
  const location = text.match(/\b(?:in|at|into|through|near)\s+(?:the\s+)?([A-Z][\w' -]{2,40})/)
  if (location) next.location = location[1].trim()
  if (/\b(dawn|morning|noon|afternoon|evening|night|midnight)\b/i.test(text)) {
    next.time = text.match(/\b(dawn|morning|noon|afternoon|evening|night|midnight)\b/i)?.[1] ?? next.time
  }
  const weather = text.match(/\b(rain|storm|snow|fog|wind|clear)\b/i)?.[1]?.toLowerCase() as WeatherKind | undefined
  if (weather) next.weather = weather
  return next
}

export function inferQuests(existing: QuestEntry[] | undefined, text: string): QuestEntry[] {
  const quests = [...(existing ?? [])]
  const found = text.match(/\b(?:quest|mission|task)[:\s]+([^.!\n]{4,80})/i)
  if (found && !quests.some((quest) => quest.title.toLowerCase() === found[1].trim().toLowerCase())) {
    quests.unshift({ id: crypto.randomUUID(), title: found[1].trim(), status: 'active', notes: '' })
  }
  if (/\b(quest complete|completed the quest|you succeeded)\b/i.test(text) && quests[0]?.status === 'active') {
    quests[0] = { ...quests[0], status: 'complete' }
  }
  return quests.slice(0, 24)
}

export function inferRelationships(existing: RelationshipEntry[] | undefined, names: string[], text: string): RelationshipEntry[] {
  const rows = [...(existing ?? [])]
  for (let i = 0; i < names.length; i += 1) {
    for (let j = i + 1; j < names.length; j += 1) {
      const fromName = names[i]
      const toName = names[j]
      if (!text.toLowerCase().includes(fromName.toLowerCase()) || !text.toLowerCase().includes(toName.toLowerCase())) continue
      const current = rows.find((row) => row.fromName === fromName && row.toName === toName)
      const delta = /\b(trust|ally|friend|love|warm)\b/i.test(text) ? 1 : /\b(hate|betray|enemy|cold)\b/i.test(text) ? -1 : 0
      if (!current) {
        rows.push({ id: crypto.randomUUID(), fromName, toName, label: delta > 0 ? 'warming' : delta < 0 ? 'strained' : 'watchful', score: delta })
      } else if (delta) {
        current.score = Math.max(-5, Math.min(5, current.score + delta))
        current.label = current.score > 1 ? 'allied' : current.score < -1 ? 'hostile' : 'uneasy'
      }
    }
  }
  return rows.slice(0, 40)
}

export function summarizeMessages(messages: Array<{ speakerName: string; content: string }>, previous = ''): string {
  const latest = messages.slice(-8).map((message) => `${message.speakerName}: ${message.content}`).join('\n')
  const clipped = latest.replace(/\s+/g, ' ').trim().slice(0, 900)
  return [previous.trim(), clipped].filter(Boolean).join('\n\n').slice(-1800)
}

export function draftLoreEntry(text: string): { keys: string[]; content: string; comment: string } | null {
  const sentence = text.split(/(?<=[.!?])\s+/).find((item) => item.length > 40)
  if (!sentence) return null
  const keys = Array.from(new Set((sentence.match(/\b[A-Z][a-z]{3,}\b/g) ?? []).slice(0, 4)))
  if (!keys.length) return null
  return { keys, content: sentence.trim(), comment: `Draft from story: ${keys[0]}` }
}

export function activeLoreHits(items: Array<{ book: { id: string; name: string }; entry: { id: string; comment: string; keys: string[] }; source: ActiveLoreHit['source']; matchedKeys: string[]; score?: number }>): ActiveLoreHit[] {
  return items.map((item) => ({
    bookId: item.book.id,
    bookName: item.book.name,
    entryId: item.entry.id,
    title: item.entry.comment || item.entry.keys[0] || 'Lore entry',
    source: item.source,
    matchedKeys: item.matchedKeys,
    score: item.score,
  }))
}
