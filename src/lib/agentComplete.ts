import type { ConnectorConfig } from '../types'
import { completeChatDetailed } from './ai'
import { shouldUseDemoResponder } from './demoMode'
import { demoAgentReply } from './demoAgents'
import { reportError } from './errorReport'
import { defaultMaxTokensForAgent } from './agentConfig'

export interface AgentCompleteRequest {
  agentId: string
  connector: ConnectorConfig
  system: string
  user: string
  demoMode: boolean
  temperature?: number
  maxTokens?: number
}

export interface AgentCompleteResult {
  text: string
  finishReason?: string
  maxTokens: number
}

export type AgentCompleter = (request: AgentCompleteRequest) => Promise<string>

let completerOverride: AgentCompleter | null = null

export function setAgentCompleter(next: AgentCompleter | null): void {
  completerOverride = next
}

export function resolveAgentConnector(options: {
  connectors: ConnectorConfig[]
  chatConnectorId?: string
  chatModel?: string
  modelOverride?: string
}): ConnectorConfig | undefined {
  const primary = options.connectors.find((item) => item.id === (options.chatConnectorId || 'text-primary'))
    ?? options.connectors.find((item) => item.id === 'text-primary')
    ?? options.connectors.find((item) => item.kind === 'text')
  const agent = options.connectors.find((item) => item.id === 'text-agent' && item.provider !== 'demo')
  const base = agent ?? primary
  if (!base) return undefined
  const model = options.modelOverride?.trim() || options.chatModel || base.model
  return { ...base, model }
}

export function isLengthFinish(reason?: string): boolean {
  const value = String(reason ?? '').toLowerCase()
  return value === 'length' || value === 'max_tokens' || value === 'max_output_tokens'
}

export function nextTokenBudget(current: number): number {
  return Math.min(8192, Math.max(current + 512, Math.round(current * 1.75)))
}

export async function completeAgentDetailed(request: AgentCompleteRequest): Promise<AgentCompleteResult> {
  if (completerOverride) {
    const text = await completerOverride(request)
    return { text, maxTokens: request.maxTokens ?? defaultMaxTokensForAgent(request.agentId) }
  }
  if (shouldUseDemoResponder({ demoMode: request.demoMode, connector: request.connector })) {
    return { text: demoAgentReply(request.agentId, request.user), maxTokens: request.maxTokens ?? defaultMaxTokensForAgent(request.agentId) }
  }
  let maxTokens = Math.max(256, request.maxTokens ?? defaultMaxTokensForAgent(request.agentId))
  let lastText = ''
  let lastReason: string | undefined
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const result = await completeChatDetailed({
        connector: request.connector,
        system: request.system,
        messages: [
          { role: 'system', content: request.system },
          { role: 'user', content: request.user },
        ],
        temperature: request.temperature ?? 0.2,
        topP: 0.9,
        maxTokens,
      })
      lastText = result.text
      lastReason = result.finishReason
      if (!isLengthFinish(result.finishReason) || attempt === 3) {
        return { text: result.text, finishReason: result.finishReason, maxTokens }
      }
      maxTokens = nextTokenBudget(maxTokens)
    } catch (error) {
      reportError({
        source: `agent.${request.agentId}`,
        message: error instanceof Error ? error.message : 'Agent request failed',
        details: { provider: request.connector.provider, model: request.connector.model, maxTokens },
        stack: error instanceof Error ? error.stack : undefined,
      })
      throw error
    }
  }
  return { text: lastText, finishReason: lastReason, maxTokens }
}

export async function completeAgent(request: AgentCompleteRequest): Promise<string> {
  const result = await completeAgentDetailed(request)
  return result.text
}
