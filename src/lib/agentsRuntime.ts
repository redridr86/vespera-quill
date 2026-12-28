import type {
  ActiveLoreHit,
  ChatAgents,
  ChatSession,
  SceneState,
} from '../types'
import { ensureChatAgents } from './appSettings'

export function chatAgents(chat?: ChatSession | null): ChatAgents {
  return ensureChatAgents(chat?.agents)
}

export function defaultSceneState(): SceneState {
  return { location: 'Unknown', time: 'Evening', weather: 'clear', inventory: '', notes: '' }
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
