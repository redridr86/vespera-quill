import type { ConnectorConfig } from '../types'
import { completeChat } from './ai'
import { shouldUseDemoResponder } from './demoMode'
import { demoAgentReply } from './demoAgents'
import { reportError } from './errorReport'

export interface AgentCompleteRequest {
  agentId: string
  connector: ConnectorConfig
  system: string
  user: string
  demoMode: boolean
  temperature?: number
  maxTokens?: number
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

export async function completeAgent(request: AgentCompleteRequest): Promise<string> {
  if (completerOverride) return completerOverride(request)
  if (shouldUseDemoResponder({ demoMode: request.demoMode, connector: request.connector })) {
    return demoAgentReply(request.agentId, request.user)
  }
  try {
    return await completeChat({
      connector: request.connector,
      system: request.system,
      messages: [
        { role: 'system', content: request.system },
        { role: 'user', content: request.user },
      ],
      temperature: request.temperature ?? 0.2,
      topP: 0.9,
      maxTokens: request.maxTokens ?? 700,
    })
  } catch (error) {
    reportError({
      source: `agent.${request.agentId}`,
      message: error instanceof Error ? error.message : 'Agent request failed',
      details: { provider: request.connector.provider, model: request.connector.model },
      stack: error instanceof Error ? error.stack : undefined,
    })
    throw error
  }
}
