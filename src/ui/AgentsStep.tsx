import type { ChatAgents } from '../types'
import { IllustratorChatSettings } from './IllustratorPanel'
import { AgentRuntimeFields } from './AgentRuntimeFields'

export function AgentsStep({ agents, onChange }: { agents: ChatAgents; onChange: (agents: ChatAgents) => void }) {
  return (
    <div data-testid="agents-step">
      <AgentRuntimeFields agents={agents} onChange={onChange} />
      {agents.illustrator && <IllustratorChatSettings />}
    </div>
  )
}
