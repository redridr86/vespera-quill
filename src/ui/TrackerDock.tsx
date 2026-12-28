import { useAppStore } from '../store'
import { ZoomableImage } from './Lightbox'
import { LorekeeperReview } from './LorekeeperReview'
import { MapPinReview } from './MapPinReview'

export function TrackerDock({ tab }: { tab: 'quests' | 'relationships' | 'state' | 'map' | 'summary' | 'context' | 'rolls' }) {
  const chats = useAppStore((s) => s.chats)
  const activeChatId = useAppStore((s) => s.activeChatId)
  const chat = chats.find((item) => item.id === activeChatId)
  const updateActiveChat = useAppStore((s) => s.updateActiveChat)
  const summarizeNow = useAppStore((s) => s.summarizeNow)
  const runAgentNow = useAppStore((s) => s.runAgentNow)
  const worldMaps = useAppStore((s) => s.worldMaps)
  const activeWorldId = useAppStore((s) => s.activeWorldId)
  const addWorldPin = useAppStore((s) => s.addWorldPin)
  if (!chat) return <p className="small muted">No active chat.</p>

  if (tab === 'quests') {
    return (
      <div data-testid="quest-tracker">
        <div className="section-label">Quests</div>
        <button className="chip" onClick={() => void runAgentNow('quests')}>Update quests</button>
        {(chat.quests ?? []).map((quest) => (
          <div key={quest.id} className="widget" style={{ marginBottom: 8 }}>
            <b>{quest.title}</b>
            <div className="small muted">{quest.status}</div>
            {(quest.objectives ?? []).map((objective) => <div key={objective} className="small">• {objective}</div>)}
            <textarea rows={2} value={quest.notes} onChange={(e) => updateActiveChat({ quests: (chat.quests ?? []).map((item) => item.id === quest.id ? { ...item, notes: e.target.value } : item) })} />
          </div>
        ))}
        <button className="chip" onClick={() => updateActiveChat({ quests: [{ id: crypto.randomUUID(), title: 'New quest', status: 'active', notes: '', objectives: [] }, ...(chat.quests ?? [])] })}>Add quest</button>
      </div>
    )
  }

  if (tab === 'relationships') {
    return (
      <div data-testid="relationship-tracker">
        <div className="section-label">Relationships</div>
        <button className="chip" onClick={() => void runAgentNow('relationships')}>Update relationships</button>
        {(chat.relationships ?? []).map((row) => (
          <div key={row.id} className="widget" style={{ marginBottom: 8 }}>
            <b>{row.fromName} → {row.toName}</b>
            <div className="small muted">{row.label} · {row.score}</div>
            {row.notes && <p className="small">{row.notes}</p>}
            <label className="small"><input type="checkbox" checked={Boolean(row.locked)} onChange={(e) => updateActiveChat({ relationships: (chat.relationships ?? []).map((item) => item.id === row.id ? { ...item, locked: e.target.checked } : item) })} /> Lock</label>
          </div>
        ))}
        {!(chat.relationships ?? []).length && <p className="small muted">No tracked relationships yet.</p>}
      </div>
    )
  }

  if (tab === 'state') {
    const state = chat.sceneState ?? { location: '', time: '', weather: 'clear' as const, inventory: '', notes: '', present: [] }
    return (
      <div data-testid="state-tracker">
        <div className="section-label">State</div>
        <button className="chip" onClick={() => void runAgentNow('state')}>Update state</button>
        <label className="field">Location<input value={state.location} onChange={(e) => updateActiveChat({ sceneState: { ...state, location: e.target.value } })} /></label>
        <label className="field">Time<input value={state.time} onChange={(e) => updateActiveChat({ sceneState: { ...state, time: e.target.value } })} /></label>
        <label className="field">Weather<input value={state.weather} onChange={(e) => updateActiveChat({ sceneState: { ...state, weather: e.target.value as typeof state.weather }, weather: e.target.value as typeof state.weather })} /></label>
        <label className="field">Present<input value={(state.present ?? []).join(', ')} onChange={(e) => updateActiveChat({ sceneState: { ...state, present: e.target.value.split(',').map((item) => item.trim()).filter(Boolean) } })} /></label>
        <label className="field">Inventory<textarea rows={3} value={state.inventory} onChange={(e) => updateActiveChat({ sceneState: { ...state, inventory: e.target.value } })} /></label>
      </div>
    )
  }

  if (tab === 'map') {
    const map = worldMaps[activeWorldId]
    return (
      <div data-testid="world-map">
        <div className="section-label">World Map</div>
        <MapPinReview />
        <button className="chip" onClick={() => void runAgentNow('maps')}>Propose pins</button>
        {map?.imageUrl ? <ZoomableImage className="world-map-image" src={map.imageUrl} alt="World map" title="World map" prompt={map.prompt} /> : <p className="small muted">Generate or upload a map in Chat Settings.</p>}
        <div className="world-map-pins">
          {(map?.pins ?? []).map((pin) => (
            <div key={pin.id} className="widget" style={{ marginTop: 8 }}>
              <b>{pin.name}</b>
              <div className="small muted">{pin.notes || 'Discovered'}</div>
            </div>
          ))}
        </div>
        <button className="chip" onClick={() => {
          const name = window.prompt('Place name')
          if (name) addWorldPin(name)
        }}>Add pin</button>
      </div>
    )
  }

  if (tab === 'summary') {
    return (
      <div data-testid="chat-summary">
        <div className="section-label">Running summary</div>
        <textarea rows={10} value={chat.chatSummary ?? ''} onChange={(e) => updateActiveChat({ chatSummary: e.target.value })} />
        <button className="gold-btn" onClick={() => void summarizeNow()}>Summarize now</button>
      </div>
    )
  }

  if (tab === 'context') {
    return (
      <div data-testid="active-context">
        <div className="section-label">Active Context</div>
        <LorekeeperReview />
        {chat.lastEmbeddingBackend && (
          <p className="small muted" data-testid="embedding-backend-label">
            Embeddings: {chat.lastEmbeddingBackend === 'lexical-fallback'
              ? 'Lexical last-resort matcher (token overlap, not neural embeddings)'
              : `${chat.lastEmbeddingBackend}${chat.lastEmbeddingModel ? ` · ${chat.lastEmbeddingModel}` : ''}`}
          </p>
        )}
        {(chat.lastActiveLore ?? []).map((hit) => (
          <div key={`${hit.bookId}-${hit.entryId}`} className="widget" style={{ marginBottom: 8 }}>
            <b>{hit.title}</b>
            <div className="small muted">{hit.bookName} · {hit.source} · {hit.matchedKeys.join(', ')}{hit.score != null ? ` · score ${hit.score.toFixed(2)}` : ''}</div>
          </div>
        ))}
        {!(chat.lastActiveLore ?? []).length && <p className="small muted">No lore fired on the last reply.</p>}
      </div>
    )
  }

  return (
    <div data-testid="roll-history">
      <div className="section-label">Roll history</div>
      {(chat.diceHistory ?? []).map((roll, index) => (
        <div key={`${roll.detail}-${index}`} className="widget" style={{ marginBottom: 8 }}>
          <b>{roll.label ?? roll.expression}</b>
          <div className="small muted">{roll.detail}</div>
        </div>
      ))}
    </div>
  )
}
