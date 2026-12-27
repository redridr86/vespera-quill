import { AGENT_CATALOG } from '../lib/appSettings'
import type { ChatAgents } from '../types'
import { IllustratorChatSettings } from './IllustratorPanel'

export function AgentsStep({ agents, onChange }: { agents: ChatAgents; onChange: (agents: ChatAgents) => void }) {
  return (
    <div data-testid="agents-step">
      {AGENT_CATALOG.map((agent) => (
        <label key={agent.id} className="small" style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
          <input
            type="checkbox"
            checked={agents[agent.id]}
            onChange={(e) => onChange({ ...agents, [agent.id]: e.target.checked })}
          />
          <span><b>{agent.name}</b><div className="muted">{agent.detail}</div></span>
        </label>
      ))}
      {agents.illustrator && <IllustratorChatSettings />}
    </div>
  )
}
