import type { AgentId, AppSettings, ChatAgents } from '../types'
import { DEFAULT_AGENT_RUNTIME, ensureAgentRuntime } from './agentConfig'

export const DEFAULT_APP_SETTINGS: AppSettings = {
  openBrowserOnStart: true,
  cyoaChoiceCount: 3,
  cyoaUseMode: 'insert',
  summarizeEvery: 12,
  diceSounds: true,
  dicePlayMode: 'auto',
  weatherEnabled: true,
  weatherIntensity: 55,
  starredModels: ['grok-4.7', 'grok-imagine-image'],
  agentSettings: { ...DEFAULT_AGENT_RUNTIME },
  embeddingBackend: 'local',
  embeddingModel: '',
  semanticThreshold: 0.35,
  agentConcurrency: 3,
}

export const DEFAULT_CHAT_AGENTS: ChatAgents = {
  illustrator: true,
  summarizer: false,
  state: false,
  dice: false,
  quests: false,
  relationships: false,
  cyoa: false,
  lorekeeper: false,
  maps: false,
}

export const AGENT_CATALOG: Array<{ id: keyof ChatAgents; name: string; detail: string }> = [
  { id: 'illustrator', name: 'Illustrator', detail: 'Writes a scene prompt, then draws with the image connection.' },
  { id: 'summarizer', name: 'Summarizer', detail: 'Keeps long chats in a running summary you can edit.' },
  { id: 'state', name: 'State tracker', detail: 'Tracks location, time, relationships, and inventory.' },
  { id: 'dice', name: 'Dice and rules referee', detail: 'Asks for checks, saves, and attacks during D&D play.' },
  { id: 'quests', name: 'Quest Tracker', detail: 'Keeps active, completed, and failed quests in the side dock.' },
  { id: 'relationships', name: 'Relationship Tracker', detail: 'Tracks how characters feel about each other.' },
  { id: 'cyoa', name: 'CYOA Choices', detail: 'Offers reply option buttons after each story beat.' },
  { id: 'lorekeeper', name: 'Lorebook Keeper', detail: 'Drafts new lorebook entries from the story.' },
  { id: 'maps', name: 'World Maps', detail: 'Proposes map pins and notes for newly mentioned places. You approve each pin.' },
]

export function ensureAppSettings(saved?: Partial<AppSettings> | null): AppSettings {
  const next = { ...DEFAULT_APP_SETTINGS, ...(saved ?? {}) }
  next.cyoaChoiceCount = Math.min(5, Math.max(2, Number(next.cyoaChoiceCount) || 3))
  next.summarizeEvery = Math.max(2, Number(next.summarizeEvery) || 12)
  next.weatherIntensity = Math.min(100, Math.max(0, Number(next.weatherIntensity) || 0))
  next.starredModels = Array.isArray(next.starredModels) ? next.starredModels : DEFAULT_APP_SETTINGS.starredModels
  next.openBrowserOnStart = next.openBrowserOnStart !== false
  next.diceSounds = next.diceSounds !== false
  next.weatherEnabled = next.weatherEnabled !== false
  next.cyoaUseMode = next.cyoaUseMode === 'send' ? 'send' : 'insert'
  next.dicePlayMode = next.dicePlayMode === 'physical' ? 'physical' : 'auto'
  next.embeddingBackend = next.embeddingBackend === 'provider' ? 'provider' : 'local'
  next.embeddingModel = typeof next.embeddingModel === 'string' ? next.embeddingModel : ''
  next.semanticThreshold = Math.min(0.9, Math.max(0.1, Number(next.semanticThreshold) || 0.35))
  next.agentConcurrency = Math.min(8, Math.max(1, Number(next.agentConcurrency) || 3))
  const agentSettings = { ...DEFAULT_AGENT_RUNTIME, ...(next.agentSettings ?? {}) }
  for (const id of Object.keys(DEFAULT_AGENT_RUNTIME) as AgentId[]) {
    agentSettings[id] = ensureAgentRuntime(id, agentSettings[id], next.summarizeEvery)
  }
  next.agentSettings = agentSettings
  if (agentSettings.summarizer) next.summarizeEvery = agentSettings.summarizer.every
  return next
}

export function ensureChatAgents(saved?: Partial<ChatAgents> | null): ChatAgents {
  return { ...DEFAULT_CHAT_AGENTS, ...(saved ?? {}) }
}

export async function persistLauncherSettings(settings: AppSettings): Promise<void> {
  try {
    await fetch('./api/settings', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ openBrowserOnStart: settings.openBrowserOnStart }),
    })
  } catch {
    // Static hosting has no launcher file; the in-app setting still persists in IndexedDB.
  }
}
