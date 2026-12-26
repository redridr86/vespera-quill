import { useMemo, useState } from 'react'
import { useAppStore } from '../store'
import { bindLorebook, createLorebook, emptyLorebookEntry, exportLorebookJson, parseLorebookJson } from '../lib/lorebooks'
import { downloadJson } from '../lib/packs'
import type { Lorebook, LorebookScope } from '../types'

export function LorebooksPanel() {
  const lorebooks = useAppStore((s) => s.lorebooks)
  const bindings = useAppStore((s) => s.lorebookBindings)
  const upsertLorebook = useAppStore((s) => s.upsertLorebook)
  const deleteLorebook = useAppStore((s) => s.deleteLorebook)
  const setLorebookBindings = useAppStore((s) => s.setLorebookBindings)
  const characters = useAppStore((s) => s.characters)
  const worldId = useAppStore((s) => s.activeWorldId)
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(lorebooks[0]?.id ?? null)
  const selected = lorebooks.find((book) => book.id === selectedId) ?? lorebooks[0] ?? null
  const visible = useMemo(() => lorebooks.filter((book) => `${book.name} ${book.description}`.toLowerCase().includes(query.toLowerCase())), [lorebooks, query])

  function patch(next: Partial<Lorebook>) {
    if (!selected) return
    upsertLorebook({ ...selected, ...next })
  }

  function attach(scope: LorebookScope, characterId?: string) {
    if (!selected) return
    const priority = (bindings.filter((item) => item.scope === scope).length + 1) * 10
    setLorebookBindings([...bindings, bindLorebook({ lorebookId: selected.id, scope, worldId: scope === 'world' ? worldId : undefined, characterId, priority })])
  }

  return (
    <div className="lorebooks-panel">
      <div className="toolbar">
        <button className="chip" onClick={() => { const book = createLorebook(); upsertLorebook(book); setSelectedId(book.id) }}>+ Lorebook</button>
        <label className="chip">Import
          <input type="file" hidden accept=".json" onChange={async (e) => {
            const file = e.target.files?.[0]
            if (!file) return
            const book = parseLorebookJson(JSON.parse(await file.text()), file.name.replace(/\.json$/i, ''))
            upsertLorebook(book)
            setSelectedId(book.id)
          }} />
        </label>
      </div>
      <input className="search" placeholder="Search lorebooks" value={query} onChange={(e) => setQuery(e.target.value)} />
      {visible.map((book) => (
        <button key={book.id} className={`list-card ${selected?.id === book.id ? 'active' : ''}`} onClick={() => setSelectedId(book.id)}>
          <div>
            <b>{book.name}</b>
            <div className="small muted">{book.enabled ? 'Enabled' : 'Disabled'} · {book.entries.length} entries · {book.sourceFormat}</div>
          </div>
        </button>
      ))}
      {selected && (
        <div className="widget" style={{ marginTop: 10 }}>
          <input className="search" value={selected.name} onChange={(e) => patch({ name: e.target.value })} />
          <textarea className="search" rows={2} value={selected.description} onChange={(e) => patch({ description: e.target.value })} />
          <label className="small"><input type="checkbox" checked={selected.enabled} onChange={(e) => patch({ enabled: e.target.checked })} /> Enabled</label>
          <div className="grid-2">
            <label className="field">Scan depth<input type="number" value={selected.scanDepth} onChange={(e) => patch({ scanDepth: Number(e.target.value) })} /></label>
            <label className="field">Token budget<input type="number" value={selected.tokenBudget} onChange={(e) => patch({ tokenBudget: Number(e.target.value) })} /></label>
          </div>
          <label className="small"><input type="checkbox" checked={selected.recursiveScanning} onChange={(e) => patch({ recursiveScanning: e.target.checked })} /> Recursive scanning</label>
          <div className="toolbar">
            <button className="chip" onClick={() => attach('global')}>Attach Global</button>
            <button className="chip" onClick={() => attach('world')}>Attach World</button>
            <select className="chip" defaultValue="" onChange={(e) => { if (e.target.value) attach('character', e.target.value); e.target.value = '' }}>
              <option value="">Attach Character…</option>
              {characters.map((character) => <option key={character.id} value={character.id}>{character.name}</option>)}
            </select>
            <button className="chip" onClick={() => downloadJson(`${selected.name}.json`, exportLorebookJson(selected))}>Export</button>
            <button className="chip" onClick={() => deleteLorebook(selected.id)}>Delete</button>
          </div>
          <div className="section-label">Stacking / priority</div>
          {bindings.filter((item) => item.lorebookId === selected.id).map((binding) => (
            <div key={binding.id} className="skill-row">
              <span className="small">{binding.scope}{binding.characterId ? ` · ${characters.find((c) => c.id === binding.characterId)?.name}` : ''}</span>
              <input type="number" value={binding.priority} onChange={(e) => setLorebookBindings(bindings.map((item) => item.id === binding.id ? { ...item, priority: Number(e.target.value) } : item))} />
              <button className="chip" onClick={() => setLorebookBindings(bindings.filter((item) => item.id !== binding.id))}>Detach</button>
            </div>
          ))}
          <div className="section-label">Entries</div>
          <button className="chip" onClick={() => patch({ entries: [...selected.entries, emptyLorebookEntry({ comment: 'New entry' })] })}>+ Entry</button>
          {selected.entries.map((entry) => (
            <div key={entry.id} className="widget" style={{ marginTop: 8 }}>
              <input className="search" value={entry.comment} placeholder="Title / comment" onChange={(e) => patch({ entries: selected.entries.map((item) => item.id === entry.id ? { ...item, comment: e.target.value } : item) })} />
              <KeyListInput key={`${entry.id}-keys`} value={entry.keys} placeholder="Keys" onChange={(keys) => patch({ entries: selected.entries.map((item) => item.id === entry.id ? { ...item, keys } : item) })} />
              <KeyListInput key={`${entry.id}-secondary`} value={entry.secondaryKeys} placeholder="Secondary keys" onChange={(secondaryKeys) => patch({ entries: selected.entries.map((item) => item.id === entry.id ? { ...item, secondaryKeys } : item) })} />
              <textarea className="search" rows={3} value={entry.content} onChange={(e) => patch({ entries: selected.entries.map((item) => item.id === entry.id ? { ...item, content: e.target.value } : item) })} />
              <div className="pill-row">
                <label className="small"><input type="checkbox" checked={entry.enabled} onChange={(e) => patch({ entries: selected.entries.map((item) => item.id === entry.id ? { ...item, enabled: e.target.checked } : item) })} /> On</label>
                <label className="small"><input type="checkbox" checked={entry.constant} onChange={(e) => patch({ entries: selected.entries.map((item) => item.id === entry.id ? { ...item, constant: e.target.checked } : item) })} /> Always active</label>
                <label className="small"><input type="checkbox" checked={entry.selective} onChange={(e) => patch({ entries: selected.entries.map((item) => item.id === entry.id ? { ...item, selective: e.target.checked } : item) })} /> Selective</label>
                <label className="small"><input type="checkbox" checked={entry.excludeRecursion} onChange={(e) => patch({ entries: selected.entries.map((item) => item.id === entry.id ? { ...item, excludeRecursion: e.target.checked } : item) })} /> Exclude recursion</label>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function KeyListInput({ value, placeholder, onChange }: { value: string[]; placeholder: string; onChange: (keys: string[]) => void }) {
  const [draft, setDraft] = useState(value.join(', '))
  return (
    <input
      className="search"
      placeholder={placeholder}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => onChange(draft.split(',').map((key) => key.trim()).filter(Boolean))}
    />
  )
}
