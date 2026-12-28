import { useAppStore } from '../store'

export function LorekeeperReview() {
  const chats = useAppStore((s) => s.chats)
  const activeChatId = useAppStore((s) => s.activeChatId)
  const approveLoreDraft = useAppStore((s) => s.approveLoreDraft)
  const rejectLoreDraft = useAppStore((s) => s.rejectLoreDraft)
  const chat = chats.find((item) => item.id === activeChatId)
  const drafts = chat?.pendingLoreDrafts ?? []
  if (!drafts.length) return null
  return (
    <div className="lorekeeper-review" data-testid="lorekeeper-review">
      <div className="section-label">Lorebook Keeper drafts</div>
      <p className="small muted">Review each draft before it is saved to the lorebook.</p>
      {drafts.map((draft) => (
        <div key={draft.id} className="widget" style={{ marginBottom: 8 }}>
          <b>{draft.comment}</b>
          <div className="small muted">{draft.action} · {draft.keys.join(', ')}</div>
          <p className="small">{draft.content}</p>
          <div className="toolbar">
            <button className="gold-btn" onClick={() => approveLoreDraft(draft.id)}>Approve</button>
            <button className="chip" onClick={() => rejectLoreDraft(draft.id)}>Reject</button>
          </div>
        </div>
      ))}
    </div>
  )
}
