import { useAppStore } from '../store'

export function DiceCheckPrompt() {
  const chats = useAppStore((s) => s.chats)
  const activeChatId = useAppStore((s) => s.activeChatId)
  const rollPendingDiceCheck = useAppStore((s) => s.rollPendingDiceCheck)
  const dismissPendingDiceCheck = useAppStore((s) => s.dismissPendingDiceCheck)
  const chat = chats.find((item) => item.id === activeChatId)
  const check = chat?.pendingDiceCheck
  if (!check) return null
  return (
    <div className="dice-check-prompt" data-testid="dice-check-prompt">
      <div className="section-label">Dice referee</div>
      <b>{check.check}{check.dc != null ? ` · DC ${check.dc}` : ''}</b>
      <p className="small">{check.reason}</p>
      <div className="small muted">Prefill: {check.expression}{check.modifier ? ` (modifier ${check.modifier >= 0 ? '+' : ''}${check.modifier})` : ''}</div>
      <div className="toolbar" style={{ marginTop: 8 }}>
        <button className="gold-btn" data-testid="dice-check-roll" onClick={() => void rollPendingDiceCheck()}>Roll {check.expression}</button>
        <button className="chip" onClick={dismissPendingDiceCheck}>Dismiss</button>
      </div>
    </div>
  )
}
