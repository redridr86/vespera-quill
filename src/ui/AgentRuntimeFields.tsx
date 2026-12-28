import { AGENT_CATALOG } from '../lib/appSettings'
import { agentSettingsOf } from '../lib/agentConfig'
import { useAppStore } from '../store'
import type { AgentId, AgentRunTiming, ChatAgents } from '../types'

export function AgentRuntimeFields({ agents, onChange }: { agents: ChatAgents; onChange: (agents: ChatAgents) => void }) {
  const settings = useAppStore((s) => s.appSettings)
  const setAppSettings = useAppStore((s) => s.setAppSettings)
  return (
    <div data-testid="agent-runtime-fields">
      {AGENT_CATALOG.map((agent) => {
        const runtime = agentSettingsOf(settings, agent.id)
        return (
          <div key={agent.id} className="widget" style={{ marginBottom: 8 }}>
            <label className="small" style={{ display: 'flex', gap: 8 }}>
              <input
                type="checkbox"
                checked={agents[agent.id]}
                onChange={(e) => onChange({ ...agents, [agent.id]: e.target.checked })}
              />
              <span><b>{agent.name}</b><div className="muted">{agent.detail}</div></span>
            </label>
            {agent.id !== 'illustrator' && (
              <div className="agent-runtime-grid">
                <label className="field">Run timing
                  <select
                    value={runtime.timing}
                    onChange={(e) => setAppSettings({
                      agentSettings: { ...settings.agentSettings, [agent.id]: { ...runtime, timing: e.target.value as AgentRunTiming } },
                    })}
                  >
                    <option value="after-reply">After each reply</option>
                    <option value="every-n">Every N messages</option>
                    <option value="manual">Manual</option>
                  </select>
                </label>
                <label className="field">Every N
                  <input type="number" min={1} max={100} value={runtime.every} onChange={(e) => setAppSettings({
                    agentSettings: { ...settings.agentSettings, [agent.id]: { ...runtime, every: Number(e.target.value) } },
                  })} />
                </label>
                <label className="field">Context messages
                  <input type="number" min={2} max={40} value={runtime.contextMessages} onChange={(e) => setAppSettings({
                    agentSettings: { ...settings.agentSettings, [agent.id]: { ...runtime, contextMessages: Number(e.target.value) } },
                  })} />
                </label>
                <label className="field">Model override
                  <input value={runtime.modelOverride} placeholder="Use chat model" onChange={(e) => setAppSettings({
                    agentSettings: { ...settings.agentSettings, [agent.id]: { ...runtime, modelOverride: e.target.value } },
                  })} />
                </label>
                <label className="field">Max tokens
                  <input type="number" min={512} max={8192} step={256} value={runtime.maxTokens} onChange={(e) => setAppSettings({
                    agentSettings: { ...settings.agentSettings, [agent.id]: { ...runtime, maxTokens: Number(e.target.value) } },
                  })} />
                </label>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

export function agentManualIds(): AgentId[] {
  return ['summarizer', 'state', 'quests', 'relationships', 'lorekeeper', 'cyoa', 'dice', 'maps']
}
