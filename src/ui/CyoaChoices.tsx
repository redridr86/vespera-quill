import { useState } from 'react'
import { useAppStore } from '../store'

export function CyoaChoices() {
  const chats = useAppStore((s) => s.chats)
  const activeChatId = useAppStore((s) => s.activeChatId)
  const pickCyoaChoice = useAppStore((s) => s.pickCyoaChoice)
  const rerollCyoa = useAppStore((s) => s.rerollCyoa)
  const setCyoaEditing = useAppStore((s) => s.setCyoaEditing)
  const updateCyoaChoice = useAppStore((s) => s.updateCyoaChoice)
  const guidedCyoa = useAppStore((s) => s.guidedCyoa)
  const chat = chats.find((item) => item.id === activeChatId)
  const choices = chat?.cyoaChoices ?? []
  const [guide, setGuide] = useState('')
  if (!chat?.agents?.cyoa || !choices.length) return null
  return (
    <div className="cyoa-panel" data-testid="cyoa-choices">
      <div className="toolbar">
        <b>Choices</b>
        <button className="chip" onClick={() => setCyoaEditing(!chat.cyoaEditing)}>{chat.cyoaEditing ? 'Done' : 'Edit'}</button>
        <button className="chip" onClick={() => void rerollCyoa()}>Reroll</button>
        <button className="chip" data-testid="cyoa-guided" onClick={() => void guidedCyoa(guide)}>Guided</button>
        <input className="search" data-testid="cyoa-guide-input" placeholder="Guide the next choices…" value={guide} onChange={(e) => setGuide(e.target.value)} />
      </div>
      <div className="cyoa-grid">
        {choices.map((choice) => (
          <div key={choice.id} className="cyoa-choice">
            {chat.cyoaEditing ? (
              <>
                <input value={choice.label} onChange={(e) => updateCyoaChoice(choice.id, { label: e.target.value })} />
                <textarea rows={2} value={choice.text} onChange={(e) => updateCyoaChoice(choice.id, { text: e.target.value })} />
              </>
            ) : (
              <button className="gold-btn" onClick={() => void pickCyoaChoice(choice.id)}>
                <b>{choice.label}</b>
                <span className="small">{choice.text}</span>
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
