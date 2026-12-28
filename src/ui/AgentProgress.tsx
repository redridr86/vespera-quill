import { useAppStore } from '../store'

const LABELS: Record<string, string> = {
  quests: 'Quests',
  relationships: 'Relationships',
  state: 'State',
  summarizer: 'Summary',
  lorekeeper: 'Lorebook',
  cyoa: 'CYOA',
  dice: 'Referee',
  maps: 'Maps',
}

export function AgentProgress() {
  const progress = useAppStore((s) => s.agentProgress)
  const entries = Object.entries(progress).filter(([, status]) => status && status !== 'skipped')
  if (!entries.length) return null
  return (
    <div className="agent-progress" data-testid="agent-progress">
      {entries.map(([id, status]) => (
        <span key={id} className={`agent-progress-chip ${status}`} data-testid={`agent-progress-${id}`}>
          {LABELS[id] ?? id} · {status}
        </span>
      ))}
    </div>
  )
}
