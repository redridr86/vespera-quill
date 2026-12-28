import type { AgentId, AgentRuntimeSettings, AgentRunTiming, AppSettings } from '../types'

export type { AgentRuntimeSettings }

export const TRACKER_AGENT_IDS: AgentId[] = ['summarizer', 'state', 'dice', 'quests', 'relationships', 'cyoa', 'lorekeeper']

export const DEFAULT_AGENT_RUNTIME: Record<AgentId, AgentRuntimeSettings> = {
  illustrator: { timing: 'every-n', every: 5, contextMessages: 8, modelOverride: '' },
  summarizer: { timing: 'every-n', every: 12, contextMessages: 16, modelOverride: '' },
  state: { timing: 'after-reply', every: 1, contextMessages: 8, modelOverride: '' },
  dice: { timing: 'after-reply', every: 1, contextMessages: 6, modelOverride: '' },
  quests: { timing: 'after-reply', every: 1, contextMessages: 10, modelOverride: '' },
  relationships: { timing: 'after-reply', every: 1, contextMessages: 8, modelOverride: '' },
  cyoa: { timing: 'after-reply', every: 1, contextMessages: 6, modelOverride: '' },
  lorekeeper: { timing: 'every-n', every: 8, contextMessages: 12, modelOverride: '' },
  maps: { timing: 'after-reply', every: 1, contextMessages: 4, modelOverride: '' },
}

export function ensureAgentRuntime(id: AgentId, saved?: Partial<AgentRuntimeSettings> | null, summarizeEvery = 12): AgentRuntimeSettings {
  const base = { ...DEFAULT_AGENT_RUNTIME[id], ...(saved ?? {}) }
  const timing: AgentRunTiming = base.timing === 'manual' || base.timing === 'every-n' || base.timing === 'after-reply' ? base.timing : DEFAULT_AGENT_RUNTIME[id].timing
  const everyDefault = id === 'summarizer' ? summarizeEvery : DEFAULT_AGENT_RUNTIME[id].every
  return {
    timing,
    every: Math.min(100, Math.max(1, Number(base.every) || everyDefault)),
    contextMessages: Math.min(40, Math.max(2, Number(base.contextMessages) || DEFAULT_AGENT_RUNTIME[id].contextMessages)),
    modelOverride: typeof base.modelOverride === 'string' ? base.modelOverride.trim() : '',
  }
}

export function agentSettingsOf(settings: AppSettings, id: AgentId): AgentRuntimeSettings {
  return ensureAgentRuntime(id, settings.agentSettings?.[id], settings.summarizeEvery)
}

export function shouldRunAgent(options: {
  enabled: boolean
  timing: AgentRunTiming
  every: number
  messagesSinceRun: number
  addedMessages: number
  manual?: boolean
}): boolean {
  if (!options.enabled) return false
  if (options.manual) return true
  if (options.timing === 'manual') return false
  if (options.timing === 'after-reply') return true
  return options.messagesSinceRun + options.addedMessages >= options.every
}

export function nextMessagesSinceRun(previous: number, added: number, ran: boolean): number {
  return ran ? 0 : previous + added
}
