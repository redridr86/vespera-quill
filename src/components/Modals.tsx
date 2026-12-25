import { useMemo, useState } from 'react'
import { useStudio } from '../store/studio'
import { previewCardFile } from '../lib/cards'
import { loadSrdCompendium, searchSrd } from '../lib/srd'
import { downloadJson } from '../lib/packs'

export function ConnectorsModal({ onClose }: { onClose: () => void }) {
  const connectors = useStudio((s) => s.connectors)
  const update = useStudio((s) => s.updateConnector)
  const ping = useStudio((s) => s.pingConnector)
  const routing = useStudio((s) => s.routing)
  const setRouting = useStudio((s) => s.setRouting)
  const [status, setStatus] = useState<Record<string, string>>({})
  const text = connectors.filter((c) => c.kind === 'text')

  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>Universal AI Connector Hub</h2>
        <p className="meta">Local demo mode works with no keys. Live providers are used when a connector is enabled and reachable.</p>
        <div className="grid-2">
          <label className="field">Creative model
            <select value={routing.creativeConnectorId} onChange={(e) => setRouting({ creativeConnectorId: e.target.value })}>
              {text.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <label className="field">Memory / Story Bible model
            <select value={routing.memoryConnectorId} onChange={(e) => setRouting({ memoryConnectorId: e.target.value })}>
              {text.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
        </div>
        {(['text', 'image', 'video'] as const).map((kind) => (
          <div key={kind}>
            <div className="panel-title">{kind} providers</div>
            {connectors.filter((c) => c.kind === kind).map((c) => (
              <div key={c.id} className="card" style={{ marginBottom: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <strong>{c.name}</strong>
                  <label className="meta"><input type="checkbox" checked={c.enabled} onChange={(e) => update(c.id, { enabled: e.target.checked })} /> enabled</label>
                </div>
                <div className="grid-2">
                  <label className="field">Base URL<input value={c.baseUrl} onChange={(e) => update(c.id, { baseUrl: e.target.value })} /></label>
                  <label className="field">Model<input value={c.model} onChange={(e) => update(c.id, { model: e.target.value })} /></label>
                </div>
                {c.id !== 'demo' ? (
                  <label className="field">API key<input type="password" value={c.apiKey} onChange={(e) => update(c.id, { apiKey: e.target.value })} placeholder={c.local ? 'Optional for local' : 'Stored locally only'} /></label>
                ) : null}
                <button className="chip" onClick={() => { void ping(c.id).then((message) => setStatus((s) => ({ ...s, [c.id]: message }))) }}>Test connection</button>
                {status[c.id] ? <div className="meta">{status[c.id]}</div> : null}
              </div>
            ))}
          </div>
        ))}
        <button className="gold-btn" onClick={onClose}>Done</button>
      </div>
    </div>
  )
}

export function ImportModal({ onClose }: { onClose: () => void }) {
  const queue = useStudio((s) => s.importQueue)
  const queueImport = useStudio((s) => s.queueImport)
  const updateImport = useStudio((s) => s.updateImport)
  const commit = useStudio((s) => s.commitImports)
  const clear = useStudio((s) => s.clearImports)
  const [error, setError] = useState<string | null>(null)

  async function ingest(files: FileList | File[]) {
    setError(null)
    for (const file of Array.from(files)) {
      try {
        queueImport(await previewCardFile(file))
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Import failed')
      }
    }
  }

  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>Import Cards</h2>
        <p className="meta">Marinara Engine cards, Character Card V2/V3 PNG or JSON, and persona JSON. Batch drag-and-drop is supported.</p>
        <div
          className="drop"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            void ingest(e.dataTransfer.files)
          }}
        >
          Drop cards here, or
          <label className="gold-btn" style={{ marginLeft: 8 }}>
            choose files
            <input type="file" hidden multiple accept=".json,.png,.marinara,application/json,image/png" onChange={(e) => e.target.files && void ingest(e.target.files)} />
          </label>
        </div>
        {error ? <div className="error">{error}</div> : null}
        {queue.map((preview, index) => (
          <div key={`${preview.sourceName}-${index}`} className="card" style={{ marginTop: 10 }}>
            <strong>{preview.sourceName}</strong>
            <div className="meta">{preview.format} · {preview.kind}</div>
            {preview.warnings.map((w) => <div key={w} className="meta">{w}</div>)}
            <div className="grid-2">
              <label className="field">Name<input value={preview.mapped.name ?? ''} onChange={(e) => updateImport(index, { name: e.target.value })} /></label>
              <label className="field">Title<input value={preview.mapped.title ?? ''} onChange={(e) => updateImport(index, { title: e.target.value })} /></label>
            </div>
            <label className="field">Description<textarea value={preview.mapped.description ?? ''} onChange={(e) => updateImport(index, { description: e.target.value })} /></label>
            <label className="field">Personality<textarea value={preview.mapped.personality ?? ''} onChange={(e) => updateImport(index, { personality: e.target.value })} /></label>
            <label className="field">First message<textarea value={preview.mapped.firstMessage ?? ''} onChange={(e) => updateImport(index, { firstMessage: e.target.value })} /></label>
            {preview.loreEntries.length ? <div className="meta">{preview.loreEntries.length} lore / worldbook entries will become Story Bible cards.</div> : null}
            {Object.keys(preview.extras).length ? <div className="meta">Extra fields: {Object.keys(preview.extras).join(', ')}</div> : null}
          </div>
        ))}
        <div className="pills">
          <button className="gold-btn" onClick={() => { commit(); onClose() }} disabled={!queue.length}>Import reviewed cards</button>
          <button className="ghost" onClick={clear}>Clear</button>
          <button className="ghost" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  )
}

export function CompendiumModal({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState('')
  const data = useMemo(() => loadSrdCompendium(), [])
  const hits = q ? searchSrd(q, 30) : []
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>SRD 5.2.1 Compendium</h2>
        <p className="meta">{data.index.license.attribution}</p>
        <p className="meta">
          {data.species.length} species · {data.classes.length} classes · {data.subclasses.length} subclasses · {data.spells.length} spells · {data.equipment.length} items · {data.monsters.length} monsters
        </p>
        <input className="search" placeholder="Search species, classes, spells, monsters…" value={q} onChange={(e) => setQ(e.target.value)} />
        <div style={{ marginTop: 12 }}>
          {(hits.length ? hits : data.species.map((s) => ({ kind: 'Species', name: s.name, detail: s.desc }))).map((hit) => (
            <div key={`${hit.kind}-${hit.name}`} className="list-item">
              <div>
                <div>{hit.name}</div>
                <div className="meta">{hit.kind} · {hit.detail.slice(0, 140)}</div>
              </div>
            </div>
          ))}
        </div>
        <button className="gold-btn" onClick={onClose}>Close</button>
      </div>
    </div>
  )
}

export function SearchModal({ onClose }: { onClose: () => void }) {
  const braveKey = useStudio((s) => s.braveKey)
  const tavilyKey = useStudio((s) => s.tavilyKey)
  const setKeys = useStudio((s) => s.setSearchKeys)
  const runSearch = useStudio((s) => s.runSearch)
  const hits = useStudio((s) => s.searchHits)
  const loadPack = useStudio((s) => s.loadPackFromUrl)
  const exportPack = useStudio((s) => s.exportActivePack)
  const [query, setQuery] = useState('Ashen Gate 5e rules')
  const [url, setUrl] = useState('')
  const [brave, setBrave] = useState(braveKey)
  const [tavily, setTavily] = useState(tavilyKey)
  const [note, setNote] = useState('')

  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>Web Search & Pack Loader</h2>
        <div className="grid-2">
          <label className="field">Brave API key<input type="password" value={brave} onChange={(e) => setBrave(e.target.value)} /></label>
          <label className="field">Tavily API key<input type="password" value={tavily} onChange={(e) => setTavily(e.target.value)} /></label>
        </div>
        <button className="chip" onClick={() => setKeys(brave, tavily)}>Save keys locally</button>
        <label className="field">Search<input value={query} onChange={(e) => setQuery(e.target.value)} /></label>
        <button className="gold-btn" onClick={() => void runSearch(query)}>Search</button>
        {hits.map((hit) => (
          <a key={hit.url} className="list-item" href={hit.url} target="_blank" rel="noreferrer">
            <div>
              <div>{hit.title}</div>
              <div className="meta">{hit.snippet}</div>
            </div>
          </a>
        ))}
        <label className="field">Direct JSON / GitHub raw pack URL<input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://raw.githubusercontent.com/.../pack.vqpack.json" /></label>
        <div className="pills">
          <button className="chip" onClick={async () => {
            try {
              await loadPack(url)
              setNote('Pack loaded into the World Packs hub.')
            } catch (err) {
              setNote(err instanceof Error ? err.message : 'Could not load pack')
            }
          }}>Fetch pack</button>
          <button className="chip" onClick={() => downloadJson('broken-north.vqpack.json', exportPack())}>Download current pack</button>
        </div>
        {note ? <div className="meta">{note}</div> : null}
        <button className="ghost" onClick={onClose}>Close</button>
      </div>
    </div>
  )
}
