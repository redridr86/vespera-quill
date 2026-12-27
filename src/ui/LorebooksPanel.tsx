import { useMemo, useState } from 'react'
import { useAppStore } from '../store'
import { createLorebook, parseLorebookJson } from '../lib/lorebooks'

export function LorebooksPanel() {
  const lorebooks = useAppStore((s) => s.lorebooks)
  const upsertLorebook = useAppStore((s) => s.upsertLorebook)
  const openLorebookEditor = useAppStore((s) => s.openLorebookEditor)
  const reimportLorebookById = useAppStore((s) => s.reimportLorebookById)
  const editingLorebookId = useAppStore((s) => s.editingLorebookId)
  const sets = useAppStore((s) => s.lorebookSets)
  const setLorebookSets = useAppStore((s) => s.setLorebookSets)
  const [query, setQuery] = useState('')
  const visible = useMemo(() => lorebooks.filter((book) => `${book.name} ${book.description}`.toLowerCase().includes(query.toLowerCase())), [lorebooks, query])

  return (
    <div className="lorebooks-panel">
      <div className="toolbar">
        <button className="chip" onClick={() => { const book = createLorebook(); upsertLorebook(book); openLorebookEditor(book.id) }}>+ Lorebook</button>
        <label className="chip">Import
          <input type="file" hidden accept=".json" onChange={async (e) => {
            const file = e.target.files?.[0]
            if (!file) return
            const book = parseLorebookJson(JSON.parse(await file.text()), file.name.replace(/\.json$/i, ''))
            upsertLorebook(book)
            openLorebookEditor(book.id)
          }} />
        </label>
      </div>
      <input className="search" placeholder="Search lorebooks" value={query} onChange={(e) => setQuery(e.target.value)} />
      {visible.map((book) => (
        <button key={book.id} className={`list-card ${editingLorebookId === book.id ? 'active' : ''}`} onClick={() => openLorebookEditor(book.id)}>
          <div>
            <b>{book.name}</b>
            <div className="small muted">{book.enabled ? 'Enabled' : 'Disabled'} · {book.entries.length} entries · {book.sourceFormat}</div>
            {book.entries.length === 0 && book.raw && (
              <button className="chip" onClick={(e) => { e.stopPropagation(); reimportLorebookById(book.id) }}>Re-import</button>
            )}
          </div>
        </button>
      ))}
      <div className="section-label">Lorebook Sets</div>
      {sets.map((set) => (
        <div key={set.id} className="list-card">
          <div>
            <b>{set.name}</b>
            <div className="small muted">{set.lorebookIds.length} books</div>
          </div>
        </div>
      ))}
      <button className="chip" onClick={() => setLorebookSets([{ id: crypto.randomUUID(), name: `Set ${sets.length + 1}`, lorebookIds: [] }, ...sets])}>+ New set</button>
      <p className="small muted">Open a book to edit it full-width. Drag the left dock wider if you keep the list here.</p>
    </div>
  )
}
