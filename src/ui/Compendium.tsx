import { useMemo, useState } from 'react'
import { useAppStore } from '../store'
import { loadSrdCompendium } from '../lib/srd'
import { applyActionFor, listSrdEntries, searchCatalog, SRD_COLLECTIONS, type SrdCatalogEntry } from '../lib/srdCatalog'
import type { SrdCollection } from '../types'

export function CompendiumModal() {
  const data = useMemo(() => loadSrdCompendium(), [])
  const overrides = useAppStore((s) => s.srdOverrides)
  const saveSrdOverride = useAppStore((s) => s.saveSrdOverride)
  const resetSrd = useAppStore((s) => s.resetSrd)
  const duplicateSrd = useAppStore((s) => s.duplicateSrd)
  const deleteSrd = useAppStore((s) => s.deleteSrd)
  const applySrdToSheet = useAppStore((s) => s.applySrdToSheet)
  const addMonsterToCombat = useAppStore((s) => s.addMonsterToCombat)
  const selectedSheetOwnerId = useAppStore((s) => s.selectedSheetOwnerId)
  const [collection, setCollection] = useState<SrdCollection>('species')
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<SrdCatalogEntry | null>(null)
  const [draft, setDraft] = useState('')

  const entries = query.trim() ? searchCatalog(query, overrides, 80) : listSrdEntries(collection, overrides)
  const current = selected ? entries.find((item) => item.id === selected.id && item.collection === selected.collection) ?? selected : null

  function open(entry: SrdCatalogEntry) {
    setSelected(entry)
    setDraft(JSON.stringify(stripMeta(entry), null, 2))
  }

  return (
    <div className="compendium">
      <p className="small muted">{data.meta.attribution}</p>
      <input className="search" placeholder="Search species, spells, monsters…" value={query} onChange={(e) => setQuery(e.target.value)} />
      <div className="pill-row" style={{ margin: '10px 0' }}>
        {SRD_COLLECTIONS.map((item) => (
          <button key={item.id} className={`chip ${collection === item.id && !query ? 'active' : ''}`} onClick={() => { setCollection(item.id); setQuery(''); setSelected(null) }}>
            {item.label}
          </button>
        ))}
      </div>
      <div className="compendium-grid">
        <div className="compendium-list">
          {entries.map((item) => (
            <button
              key={`${item.collection}-${item.id}`}
              className={`list-card ${current?.id === item.id && current.collection === item.collection ? 'active' : ''}`}
              onClick={() => open(item)}
            >
              <div>
                <b>{item.name}</b>
                <div className="small muted">{item.collection}{item.custom ? ' · homebrew' : item.edited ? ' · edited' : ''} · {(item.description ?? '').slice(0, 90)}</div>
              </div>
            </button>
          ))}
        </div>
        <div className="widget">
          {current ? (
            <>
              <b>{current.name}</b>
              <div className="small muted">{current.collection} · click Edit to change any field</div>
              <p className="small" style={{ whiteSpace: 'pre-wrap' }}>{current.description}</p>
              <label className="field">Edit JSON / fields
                <textarea rows={12} value={draft} onChange={(e) => setDraft(e.target.value)} />
              </label>
              <div className="toolbar">
                <button className="gold-btn" onClick={() => {
                  const parsed = JSON.parse(draft) as Record<string, unknown>
                  saveSrdOverride(current.collection, current.id, parsed, Boolean(current.custom))
                  setSelected({ ...current, ...parsed, name: String(parsed.name ?? current.name) })
                }}>Save edit</button>
                <button className="chip" onClick={() => { resetSrd(current.collection, current.id); setSelected(null) }}>Reset to SRD default</button>
                <button className="chip" onClick={() => open(duplicateSrd(current))}>Duplicate as Custom Homebrew</button>
                {current.custom && <button className="chip" onClick={() => { deleteSrd(current.collection, current.id); setSelected(null) }}>Delete</button>}
              </div>
              <div className="toolbar" style={{ marginTop: 8 }}>
                {applyActionFor(current.collection) !== 'combat' && (
                  <button className="violet-btn" onClick={() => applySrdToSheet(current, selectedSheetOwnerId)}>
                    {current.collection === 'equipment' ? 'Add to Inventory' : current.collection === 'spells' ? 'Add Spell' : 'Apply to Sheet'}
                  </button>
                )}
                {current.collection === 'monsters' && <button className="violet-btn" onClick={() => addMonsterToCombat(current)}>Add to Combat</button>}
              </div>
            </>
          ) : (
            <div className="small muted">Select any SRD 5.2.1 entry to open its full detail and Edit panel.</div>
          )}
        </div>
      </div>
    </div>
  )
}

function stripMeta(entry: SrdCatalogEntry): Record<string, unknown> {
  const { collection: _c, custom: _u, edited: _e, ...rest } = entry
  return rest
}
