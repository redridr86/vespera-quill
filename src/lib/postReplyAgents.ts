import type {
  AgentId,
  AgentProgressStatus,
  ChatMessage,
  ChatSession,
  ConnectorConfig,
  FiveESheet,
  Lorebook,
  QuestEntry,
  RelationshipEntry,
  SceneState,
  World,
} from '../types'
import { agentSettingsOf, mapPool, nextMessagesSinceRun, shouldRunAgent } from './agentConfig'
import { resolveAgentConnector } from './agentComplete'
import {
  runCyoaChoices,
  runDiceReferee,
  runLorekeeper,
  runQuestTracker,
  runRelationshipTracker,
  runStateTracker,
  runSummarizer,
  runWorldMaps,
} from './agentRunners'
import { chatAgents, defaultSceneState } from './agentsRuntime'
import { reportError } from './errorReport'
import type { AppSettings } from '../types'
import type { DiceRefereeAdvice } from './diceReferee'
import { sheetSummaryForReferee } from './diceReferee'

export type PostReplyAgentId = 'quests' | 'relationships' | 'state' | 'summarizer' | 'lorekeeper' | 'cyoa' | 'dice' | 'maps'

export interface PostReplyAgentResult {
  chat: ChatSession
  notices: string[]
  diceAdvice?: DiceRefereeAdvice
}

export async function runPostReplyAgents(options: {
  chat: ChatSession
  messages: ChatMessage[]
  names: string[]
  lorebooks: Lorebook[]
  connectors: ConnectorConfig[]
  settings: AppSettings
  demoMode: boolean
  addedMessages: number
  combatActive: boolean
  world?: World
  sheet?: FiveESheet
  existingPinNames?: string[]
  manual?: boolean
  only?: PostReplyAgentId[]
  onProgress?: (id: PostReplyAgentId, status: AgentProgressStatus) => void
}): Promise<PostReplyAgentResult> {
  const agents = chatAgents(options.chat)
  const notices: string[] = []
  let chat = { ...options.chat, agentRuntime: { ...(options.chat.agentRuntime ?? {}) } }
  const connectorFor = (id: PostReplyAgentId) => {
    const runtime = agentSettingsOf(options.settings, id)
    return {
      runtime,
      connector: resolveAgentConnector({
        connectors: options.connectors,
        chatConnectorId: options.chat.textConnectorId,
        chatModel: options.chat.textModel,
        modelOverride: runtime.modelOverride,
      }),
    }
  }

  const jobs: Array<{
    id: PostReplyAgentId
    enabled: boolean
    work: (connector: ConnectorConfig, contextMessages: number, maxTokens: number) => Promise<unknown>
  }> = [
    {
      id: 'quests',
      enabled: agents.quests,
      work: (connector, contextMessages, maxTokens) => runQuestTracker({
        request: { connector, demoMode: options.demoMode, maxTokens },
        messages: options.messages,
        quests: chat.quests ?? [],
        contextMessages,
      }),
    },
    {
      id: 'relationships',
      enabled: agents.relationships,
      work: (connector, contextMessages, maxTokens) => runRelationshipTracker({
        request: { connector, demoMode: options.demoMode, maxTokens },
        messages: options.messages,
        relationships: chat.relationships ?? [],
        names: options.names,
        contextMessages,
      }),
    },
    {
      id: 'state',
      enabled: agents.state,
      work: (connector, contextMessages, maxTokens) => runStateTracker({
        request: { connector, demoMode: options.demoMode, maxTokens },
        messages: options.messages,
        previous: chat.sceneState ?? defaultSceneState(),
        contextMessages,
      }),
    },
    {
      id: 'summarizer',
      enabled: agents.summarizer,
      work: (connector, contextMessages, maxTokens) => runSummarizer({
        request: { connector, demoMode: options.demoMode, maxTokens },
        messages: options.messages,
        previous: chat.chatSummary,
        contextMessages,
      }),
    },
    {
      id: 'lorekeeper',
      enabled: Boolean(agents.lorekeeper && options.lorebooks[0]),
      work: (connector, contextMessages, maxTokens) => runLorekeeper({
        request: { connector, demoMode: options.demoMode, maxTokens },
        messages: options.messages,
        book: options.lorebooks[0],
        contextMessages,
      }),
    },
    {
      id: 'cyoa',
      enabled: agents.cyoa,
      work: (connector, contextMessages, maxTokens) => runCyoaChoices({
        request: { connector, demoMode: options.demoMode, maxTokens },
        messages: options.messages,
        count: options.settings.cyoaChoiceCount,
        contextMessages,
      }),
    },
    {
      id: 'dice',
      enabled: agents.dice,
      work: (connector, contextMessages, maxTokens) => runDiceReferee({
        request: { connector, demoMode: options.demoMode, maxTokens },
        messages: options.messages,
        contextMessages,
        combatActive: options.combatActive,
        chat: options.chat,
        world: options.world,
        sheetSummary: sheetSummaryForReferee(options.sheet),
      }),
    },
    {
      id: 'maps',
      enabled: agents.maps,
      work: (connector, contextMessages, maxTokens) => runWorldMaps({
        request: { connector, demoMode: options.demoMode, maxTokens },
        messages: options.messages,
        existingNames: options.existingPinNames ?? [],
        contextMessages,
      }),
    },
  ]

  const dueJobs = jobs.filter((job) => {
    if (options.only && !options.only.includes(job.id)) return false
    const { runtime } = connectorFor(job.id)
    const previous = chat.agentRuntime?.[job.id]?.messagesSinceRun ?? 0
    const due = shouldRunAgent({
      enabled: job.enabled,
      timing: runtime.timing,
      every: runtime.every,
      messagesSinceRun: previous,
      addedMessages: options.addedMessages,
      manual: options.manual,
    })
    chat.agentRuntime = {
      ...chat.agentRuntime,
      [job.id]: { messagesSinceRun: nextMessagesSinceRun(previous, options.addedMessages, due) },
    }
    if (!due) options.onProgress?.(job.id, 'skipped')
    return due
  })

  const results = await mapPool(dueJobs, options.settings.agentConcurrency ?? 3, async (job) => {
    const { runtime, connector } = connectorFor(job.id)
    options.onProgress?.(job.id, 'queued')
    if (!connector) {
      notices.push(`${job.id} skipped: no text connection.`)
      options.onProgress?.(job.id, 'failed')
      return { id: job.id, value: undefined as unknown }
    }
    options.onProgress?.(job.id, 'running')
    try {
      const value = await job.work(connector, runtime.contextMessages, runtime.maxTokens)
      options.onProgress?.(job.id, 'done')
      return { id: job.id, value }
    } catch (error) {
      const message = error instanceof Error ? error.message : `${job.id} failed`
      reportError({ source: `agent.${job.id}`, message, stack: error instanceof Error ? error.stack : undefined })
      notices.push(`${job.id} could not update.`)
      options.onProgress?.(job.id, 'failed')
      return { id: job.id, value: undefined as unknown }
    }
  })

  let diceAdvice: DiceRefereeAdvice | undefined
  for (const result of results) {
    if (result.value == null) continue
    if (result.id === 'quests') chat = { ...chat, quests: result.value as QuestEntry[] }
    if (result.id === 'relationships') chat = { ...chat, relationships: result.value as RelationshipEntry[] }
    if (result.id === 'state') {
      const sceneState = result.value as SceneState
      chat = { ...chat, sceneState, weather: sceneState.weather }
    }
    if (result.id === 'summarizer') chat = { ...chat, chatSummary: result.value as string, messagesSinceSummary: 0 }
    if (result.id === 'lorekeeper') {
      const drafts = result.value as ChatSession['pendingLoreDrafts']
      if (drafts?.length) chat = { ...chat, pendingLoreDrafts: [...(chat.pendingLoreDrafts ?? []), ...drafts] }
    }
    if (result.id === 'cyoa') chat = { ...chat, cyoaChoices: result.value as ChatSession['cyoaChoices'] }
    if (result.id === 'dice') diceAdvice = result.value as DiceRefereeAdvice
    if (result.id === 'maps') {
      const pins = result.value as ChatSession['pendingMapPins']
      if (pins?.length) chat = { ...chat, pendingMapPins: [...(chat.pendingMapPins ?? []), ...pins] }
    }
  }

  if (notices.length) chat = { ...chat, lastAgentNotice: notices.join(' ') }
  return { chat, notices, diceAdvice }
}

export type { QuestEntry, RelationshipEntry, SceneState, AgentId }
