import { useState } from 'react'
import { htmlToPlainText, looksLikeHtml, sanitizeHtml } from '../lib/htmlSanitize'

export function CreatorNotesPanel({ notes, onChange }: { notes: string; onChange: (value: string) => void }) {
  const [open, setOpen] = useState(false)
  const [raw, setRaw] = useState(false)
  const html = looksLikeHtml(notes)
  return (
    <section className="creator-notes-panel">
      <button className="creator-notes-toggle" onClick={() => setOpen((value) => !value)}>
        <span>{open ? '▾' : '▸'} Creator notes</span>
        <span className="small muted">{notes.trim() ? `${htmlToPlainText(notes).slice(0, 72) || 'HTML notes'}` : 'Empty'}</span>
      </button>
      {open && (
        <div className="creator-notes-body">
          <div className="toolbar" style={{ justifyContent: 'space-between' }}>
            <span className="small muted">Private notes stored on the card. They are never sent as the title.</span>
            <button className="chip" onClick={() => setRaw((value) => !value)}>{raw ? 'Rendered' : 'Raw HTML'}</button>
          </div>
          {raw || !html ? (
            <textarea rows={10} value={notes} onChange={(e) => onChange(e.target.value)} placeholder="Creator notes" />
          ) : (
            <div className="creator-notes-html" dangerouslySetInnerHTML={{ __html: sanitizeHtml(notes) }} />
          )}
        </div>
      )}
    </section>
  )
}
