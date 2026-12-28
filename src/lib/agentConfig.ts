import type { AgentId, AgentRuntimeSettings, AgentRunTiming, AppSettings } from '../types'

export type { AgentRuntimeSettings }

export const TRACKER_AGENT_IDS: AgentId[] = ['summarizer', 'state', 'dice', 'quests', 'relationships', 'cyoa', 'lorekeeper', 'maps']

export const DEFAULT_AGENT_MAX_TOKENS: Record<AgentId, number> = {
  illustrator: 2048,
  summarizer: 3072,
  state: 2048,
  dice: 2048,
  quests: 3072,
  relationships: 3072,
  cyoa: 2048,
  lorekeeper: 4096,
  maps: 3072,
}

export const DEFAULT_AGENT_RUNTIME: Record<AgentId, AgentRuntimeSettings> = {
  illustrator: { timing: 'every-n', every: 5, contextMessages: 8, modelOverride: '', maxTokens: DEFAULT_AGENT_MAX_TOKENS.illustrator },
  summarizer: { timing: 'every-n', every: 12, contextMessages: 16, modelOverride: '', maxTokens: DEFAULT_AGENT_MAX_TOKENS.summarizer },
  state: { timing: 'after-reply', every: 1, contextMessages: 8, modelOverride: '', maxTokens: DEFAULT_AGENT_MAX_TOKENS.state },
  dice: { timing: 'after-reply', every: 1, contextMessages: 6, modelOverride: '', maxTokens: DEFAULT_AGENT_MAX_TOKENS.dice },
  quests: { timing: 'after-reply', every: 1, contextMessages: 10, modelOverride: '', maxTokens: DEFAULT_AGENT_MAX_TOKENS.quests },
  relationships: { timing: 'after-reply', every: 1, contextMessages: 8, modelOverride: '', maxTokens: DEFAULT_AGENT_MAX_TOKENS.relationships },
  cyoa: { timing: 'after-reply', every: 1, contextMessages: 6, modelOverride: '', maxTokens: DEFAULT_AGENT_MAX_TOKENS.cyoa },
  lorekeeper: { timing: 'every-n', every: 8, contextMessages: 12, modelOverride: '', maxTokens: DEFAULT_AGENT_MAX_TOKENS.lorekeeper },
  maps: { timing: 'after-reply', every: 1, contextMessages: 8, modelOverride: '', maxTokens: DEFAULT_AGENT_MAX_TOKENS.maps },
}

export function defaultMaxTokensForAgent(agentId: string): number {
  return DEFAULT_AGENT_MAX_TOKENS[agentId as AgentId] ?? 2048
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
    maxTokens: Math.min(8192, Math.max(512, Number(base.maxTokens) || DEFAULT_AGENT_RUNTIME[id].maxTokens)),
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

export async function mapPool<T, R>(items: T[], concurrency: number, worker: (item: T, index: number) => Promise<R>): Promise<R[]> {
  const limit = Math.max(1, Math.min(8, Math.round(concurrency) || 1))
  const results: R[] = new Array(items.length)
  let next = 0
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const index = next
      next += 1
      results[index] = await worker(items[index], index)
    }
  })
  await Promise.all(runners)
  return results
}
