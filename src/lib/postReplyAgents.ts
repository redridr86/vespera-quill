import type {
  ChatMessage,
  ChatSession,
  ConnectorConfig,
  Lorebook,
  QuestEntry,
  RelationshipEntry,
  SceneState,
} from '../types'
import { agentSettingsOf, nextMessagesSinceRun, shouldRunAgent } from './agentConfig'
import { resolveAgentConnector } from './agentComplete'
import {
  runCyoaChoices,
  runDiceReferee,
  runLorekeeper,
  runQuestTracker,
  runRelationshipTracker,
  runStateTracker,
  runSummarizer,
} from './agentRunners'
import { chatAgents, defaultSceneState } from './agentsRuntime'
import { reportError } from './errorReport'
import type { AppSettings } from '../types'

export interface PostReplyAgentResult {
  chat: ChatSession
  notices: string[]
  diceAdvice?: { needsRoll: boolean; expression: string; reason: string; enemyTurn: boolean }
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
  manual?: boolean
  only?: Array<'quests' | 'relationships' | 'state' | 'summarizer' | 'lorekeeper' | 'cyoa' | 'dice'>
}): Promise<PostReplyAgentResult> {
  const agents = chatAgents(options.chat)
  const notices: string[] = []
  let chat = { ...options.chat, agentRuntime: { ...(options.chat.agentRuntime ?? {}) } }
  const connectorFor = (id: 'quests' | 'relationships' | 'state' | 'summarizer' | 'lorekeeper' | 'cyoa' | 'dice') => {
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

  const runOne = async <T>(id: 'quests' | 'relationships' | 'state' | 'summarizer' | 'lorekeeper' | 'cyoa' | 'dice', enabled: boolean, work: (connector: ConnectorConfig, contextMessages: number) => Promise<T>): Promise<T | undefined> => {
    if (options.only && !options.only.includes(id)) return undefined
    const { runtime, connector } = connectorFor(id)
    const previous = chat.agentRuntime?.[id]?.messagesSinceRun ?? 0
    const due = shouldRunAgent({
      enabled,
      timing: runtime.timing,
      every: runtime.every,
      messagesSinceRun: previous,
      addedMessages: options.addedMessages,
      manual: options.manual,
    })
    chat.agentRuntime = {
      ...chat.agentRuntime,
      [id]: { messagesSinceRun: nextMessagesSinceRun(previous, options.addedMessages, due) },
    }
    if (!due) return undefined
    if (!connector) {
      notices.push(`${id} skipped: no text connection.`)
      return undefined
    }
    try {
      return await work(connector, runtime.contextMessages)
    } catch (error) {
      const message = error instanceof Error ? error.message : `${id} failed`
      reportError({ source: `agent.${id}`, message, stack: error instanceof Error ? error.stack : undefined })
      notices.push(`${id} could not update.`)
      return undefined
    }
  }

  const requestBase = (connector: ConnectorConfig) => ({
    connector,
    demoMode: options.demoMode,
  })

  const quests = await runOne('quests', agents.quests, (connector, contextMessages) => runQuestTracker({
    request: requestBase(connector),
    messages: options.messages,
    quests: chat.quests ?? [],
    contextMessages,
  }))
  if (quests) chat = { ...chat, quests }

  const relationships = await runOne('relationships', agents.relationships, (connector, contextMessages) => runRelationshipTracker({
    request: requestBase(connector),
    messages: options.messages,
    relationships: chat.relationships ?? [],
    names: options.names,
    contextMessages,
  }))
  if (relationships) chat = { ...chat, relationships }

  const sceneState = await runOne('state', agents.state, (connector, contextMessages) => runStateTracker({
    request: requestBase(connector),
    messages: options.messages,
    previous: chat.sceneState ?? defaultSceneState(),
    contextMessages,
  }))
  if (sceneState) chat = { ...chat, sceneState, weather: sceneState.weather }

  const summary = await runOne('summarizer', agents.summarizer, (connector, contextMessages) => runSummarizer({
    request: requestBase(connector),
    messages: options.messages,
    previous: chat.chatSummary,
    contextMessages,
  }))
  if (summary) chat = { ...chat, chatSummary: summary, messagesSinceSummary: 0 }

  const book = options.lorebooks[0]
  const drafts = book
    ? await runOne('lorekeeper', agents.lorekeeper, (connector, contextMessages) => runLorekeeper({
      request: requestBase(connector),
      messages: options.messages,
      book,
      contextMessages,
    }))
    : undefined
  if (drafts?.length) chat = { ...chat, pendingLoreDrafts: [...(chat.pendingLoreDrafts ?? []), ...drafts] }

  const cyoa = await runOne('cyoa', agents.cyoa, (connector, contextMessages) => runCyoaChoices({
    request: requestBase(connector),
    messages: options.messages,
    count: options.settings.cyoaChoiceCount,
    contextMessages,
  }))
  if (cyoa) chat = { ...chat, cyoaChoices: cyoa }

  const diceAdvice = await runOne('dice', agents.dice, (connector, contextMessages) => runDiceReferee({
    request: requestBase(connector),
    messages: options.messages,
    contextMessages,
    combatActive: options.combatActive,
  }))

  if (notices.length) chat = { ...chat, lastAgentNotice: notices.join(' ') }
  return { chat, notices, diceAdvice }
}

export type { QuestEntry, RelationshipEntry, SceneState }
