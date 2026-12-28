import { useAppStore } from '../store'

export function MapPinReview() {
  const chats = useAppStore((s) => s.chats)
  const activeChatId = useAppStore((s) => s.activeChatId)
  const approveMapPin = useAppStore((s) => s.approveMapPin)
  const rejectMapPin = useAppStore((s) => s.rejectMapPin)
  const chat = chats.find((item) => item.id === activeChatId)
  const drafts = chat?.pendingMapPins ?? []
  if (!drafts.length) return null
  return (
    <div className="lorekeeper-review" data-testid="map-pin-review">
      <div className="section-label">World Maps drafts</div>
      <p className="small muted">Approve a pin before it is added to the world map.</p>
      {drafts.map((draft) => (
        <div key={draft.id} className="widget" style={{ marginBottom: 8 }}>
          <b>{draft.name}</b>
          <div className="small muted">{Math.round(draft.x)}%, {Math.round(draft.y)}%</div>
          <p className="small">{draft.notes || 'Newly mentioned place.'}</p>
          <div className="toolbar">
            <button className="gold-btn" onClick={() => approveMapPin(draft.id)}>Approve pin</button>
            <button className="chip" onClick={() => rejectMapPin(draft.id)}>Reject</button>
          </div>
        </div>
      ))}
    </div>
  )
}
