import { useMemo, useState } from 'react'
import { useAppStore } from '../store'
import { emptyLorebookEntry, POSITION_LABELS, resolvePosition } from '../lib/lorebooks'
import { testLorebookKeywords } from '../lib/lorebookActivate'
import { downloadJson } from '../lib/packs'
import { exportLorebookJson } from '../lib/lorebooks'
import type { Lorebook, LorebookEntry, LorebookFolder, LorebookScope } from '../types'
import { bindLorebook } from '../lib/lorebooks'

const SELECTIVE_LABELS = ['AND ANY', 'NOT ALL', 'NOT ANY', 'AND ALL']

export function LorebookEditor({ bookId }: { bookId: string }) {
  const book = useAppStore((s) => s.lorebooks.find((item) => item.id === bookId))
  const lorebooks = useAppStore((s) => s.lorebooks)
  const upsertLorebook = useAppStore((s) => s.upsertLorebook)
  const openLorebookEditor = useAppStore((s) => s.openLorebookEditor)
  const reimportLorebookById = useAppStore((s) => s.reimportLorebookById)
  const characters = useAppStore((s) => s.characters)
  const personas = useAppStore((s) => s.personas)
  const chats = useAppStore((s) => s.chats)
  const bindings = useAppStore((s) => s.lorebookBindings)
  const setLorebookBindings = useAppStore((s) => s.setLorebookBindings)
  const sets = useAppStore((s) => s.lorebookSets)
  const setLorebookSets = useAppStore((s) => s.setLorebookSets)
  const worldId = useAppStore((s) => s.activeWorldId)
  const [query, setQuery] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)
  const [testText, setTestText] = useState('')
  const [section, setSection] = useState<'overview' | 'entries'>('entries')

  const entries = useMemo(() => {
    if (!book) return []
    const q = query.trim().toLowerCase()
    return book.entries.filter((entry) => !q || `${entry.comment} ${entry.keys.join(' ')} ${entry.content}`.toLowerCase().includes(q))
  }, [book, query])

  if (!book) {
    return (
      <div className="lorebook-editor">
        <button className="ghost" onClick={() => openLorebookEditor(null)}>← Back</button>
        <p>Select a lorebook.</p>
      </div>
    )
  }

  const current = book

  function patch(next: Partial<Lorebook>) {
    upsertLorebook({ ...current, ...next })
  }

  function patchEntry(id: string, next: Partial<LorebookEntry>) {
    patch({ entries: current.entries.map((entry) => entry.id === id ? { ...entry, ...next } : entry) })
  }

  function attach(scope: LorebookScope, characterId?: string) {
    const priority = (bindings.filter((item) => item.scope === scope).length + 1) * 10
    setLorebookBindings([...bindings, bindLorebook({ lorebookId: current.id, scope, worldId: scope === 'world' ? worldId : undefined, characterId, priority })])
  }

  const testHits = testText.trim() ? testLorebookKeywords(current, testText) : []

  return (
    <div className="lorebook-editor">
      <header className="lorebook-editor-top">
        <button className="ghost" onClick={() => openLorebookEditor(null)}>← Back</button>
        <div>
          <b>{current.name}</b>
          <div className="small muted">{current.entries.length} entries · {current.sourceFormat}</div>
        </div>
        <div className="toolbar" style={{ marginLeft: 'auto' }}>
          {current.entries.length === 0 && current.raw && <button className="chip" onClick={() => reimportLorebookById(current.id)}>Re-import</button>}
          <button className="chip" onClick={() => downloadJson(`${current.name}.json`, exportLorebookJson(current))}>Export</button>
        </div>
      </header>
      <div className="lorebook-editor-body">
        <aside className="lorebook-editor-nav">
          <input className="search" placeholder="Find a setting" value={query} onChange={(e) => setQuery(e.target.value)} />
          <div className="section-label">THIS LOREBOOK</div>
          <button className={`marinara-nav-row ${section === 'overview' ? 'active' : ''}`} onClick={() => setSection('overview')}>Overview</button>
          <div className="section-label">WHAT IT KNOWS</div>
          <button className={`marinara-nav-row ${section === 'entries' ? 'active' : ''}`} onClick={() => setSection('entries')}>Entries <span className="status-pill">{current.entries.length}</span></button>
        </aside>
        <div className="lorebook-editor-pane">
          {section === 'overview' && (
            <>
              <label className="field">Name<input value={current.name} onChange={(e) => patch({ name: e.target.value })} /></label>
              <label className="field">Description<textarea rows={3} value={current.description} onChange={(e) => patch({ description: e.target.value })} /></label>
              <div className="lorebook-toggle-row">
                <Toggle label="Enabled" hint="When off, entries in this lorebook won't activate" checked={current.enabled} onChange={(enabled) => patch({ enabled })} />
                <Toggle label="Global" hint="Active in every chat when this lorebook is enabled" checked={Boolean(current.isGlobal)} onChange={(isGlobal) => patch({ isGlobal })} />
                <Toggle label="Semantic search" hint="Optional. Keyword matching stays the default. Uses a local embedding model, or a connected provider when available." checked={Boolean(current.semanticSearch)} onChange={(semanticSearch) => patch({ semanticSearch })} />
              </div>
              <div className="section-label">Linked Characters</div>
              <div className="pill-row">
                {characters.map((character) => {
                  const on = current.characterIds?.includes(character.id)
                  return (
                    <button key={character.id} className={`chip ${on ? 'active' : ''}`} onClick={() => patch({ characterIds: on ? (current.characterIds ?? []).filter((id) => id !== character.id) : [...(current.characterIds ?? []), character.id] })}>
                      {character.name}
                    </button>
                  )
                })}
              </div>
              <div className="section-label">Linked Personas</div>
              <div className="pill-row">
                {personas.map((persona) => {
                  const on = current.personaIds?.includes(persona.id)
                  return (
                    <button key={persona.id} className={`chip ${on ? 'active' : ''}`} onClick={() => patch({ personaIds: on ? (current.personaIds ?? []).filter((id) => id !== persona.id) : [...(current.personaIds ?? []), persona.id] })}>
                      {persona.name}
                    </button>
                  )
                })}
              </div>
              <div className="section-label">Per-chat scope</div>
              <div className="pill-row">
                {chats.map((chat) => {
                  const on = current.chatIds?.includes(chat.id)
                  return (
                    <button key={chat.id} className={`chip ${on ? 'active' : ''}`} onClick={() => patch({ chatIds: on ? (current.chatIds ?? []).filter((id) => id !== chat.id) : [...(current.chatIds ?? []), chat.id] })}>
                      {chat.title}
                    </button>
                  )
                })}
              </div>
              <div className="section-label">Attach Global / World / Character</div>
              <div className="toolbar">
                <button className="chip" onClick={() => attach('global')}>Attach Global</button>
                <button className="chip" onClick={() => attach('world')}>Attach World</button>
                <select className="chip" defaultValue="" onChange={(e) => { if (e.target.value) attach('character', e.target.value); e.target.value = '' }}>
                  <option value="">Attach Character…</option>
                  {characters.map((character) => <option key={character.id} value={character.id}>{character.name}</option>)}
                </select>
              </div>
              {bindings.filter((item) => item.lorebookId === current.id).map((binding) => (
                <div key={binding.id} className="skill-row">
                  <span className="small">{binding.scope}{binding.characterId ? ` · ${characters.find((c) => c.id === binding.characterId)?.name}` : ''}</span>
                  <input type="number" value={binding.priority} onChange={(e) => setLorebookBindings(bindings.map((item) => item.id === binding.id ? { ...item, priority: Number(e.target.value) } : item))} />
                  <button className="chip" onClick={() => setLorebookBindings(bindings.filter((item) => item.id !== binding.id))}>Detach</button>
                </div>
              ))}
              <div className="section-label">Scanning</div>
              <div className="grid-2">
                <label className="field">Scan Depth<input type="number" value={current.scanDepth} onChange={(e) => patch({ scanDepth: Number(e.target.value) })} /></label>
                <label className="field">Token Budget<input type="number" value={current.tokenBudget} onChange={(e) => patch({ tokenBudget: Number(e.target.value) })} /></label>
                <label className="field">Entry Limit<input type="number" value={current.entryLimit ?? 100} onChange={(e) => patch({ entryLimit: Number(e.target.value) })} /></label>
              </div>
              <Toggle label="Recursive scanning" hint="Activated entries can trigger further entries" checked={current.recursiveScanning} onChange={(recursiveScanning) => patch({ recursiveScanning })} />
              <div className="section-label">Lorebook Sets</div>
              {sets.map((set) => {
                const on = set.lorebookIds.includes(current.id)
                return (
                  <label key={set.id} className="small" style={{ display: 'flex', gap: 8 }}>
                    <input type="checkbox" checked={on} onChange={(e) => setLorebookSets(sets.map((item) => item.id === set.id ? { ...item, lorebookIds: e.target.checked ? [...item.lorebookIds, current.id] : item.lorebookIds.filter((id) => id !== current.id) } : item))} />
                    {set.name}
                  </label>
                )
              })}
              <button className="chip" onClick={() => setLorebookSets([{ id: crypto.randomUUID(), name: `Set ${sets.length + 1}`, lorebookIds: [current.id] }, ...sets])}>+ New set</button>
              <p className="small muted">Keyword matching stays the default. Semantic search uses the local MiniLM model or a provider embeddings endpoint, and Active Context shows the score.</p>
            </>
          )}
          {section === 'entries' && (
            <>
              <div className="toolbar">
                <input className="search" placeholder="Search entries…" value={query} onChange={(e) => setQuery(e.target.value)} />
                <button className="chip" onClick={() => patch({ folders: [...(current.folders ?? []), { id: crypto.randomUUID(), name: 'New folder', enabled: true, parentFolderId: null, order: (current.folders ?? []).length }] })}>+ Add Folder</button>
                <button className="gold-btn" onClick={() => patch({ entries: [...current.entries, emptyLorebookEntry({ comment: 'New entry' })] })}>+ Add Entry</button>
              </div>
              <label className="field">Keyword test
                <input value={testText} onChange={(e) => setTestText(e.target.value)} placeholder="Type text to see which entries fire" />
              </label>
              {testHits.length > 0 && (
                <div className="widget">
                  {testHits.filter((hit) => hit.matched).map((hit) => <div key={hit.entry.id} className="small">Fired: {hit.entry.comment || hit.entry.keys.join(', ')} · {hit.keys.join(', ')}</div>)}
                  {!testHits.some((hit) => hit.matched) && <div className="small muted">No entries fired.</div>}
                </div>
              )}
              {(current.folders ?? []).map((folder) => (
                <FolderBlock key={folder.id} folder={folder} book={current} entries={entries.filter((entry) => entry.folderId === folder.id)} openId={openId} setOpenId={setOpenId} patch={patch} patchEntry={patchEntry} />
              ))}
              {entries.filter((entry) => !entry.folderId).map((entry) => (
                <EntryRow key={entry.id} entry={entry} open={openId === entry.id} onToggle={() => setOpenId(openId === entry.id ? null : entry.id)} onPatch={(next) => patchEntry(entry.id, next)} folders={current.folders ?? []} characters={characters} />
              ))}
              {!current.entries.length && (
                <p className="small muted">This lorebook has 0 entries. {current.raw ? 'Use Re-import to read the saved source file again.' : 'Import a SillyTavern or Marinara lorebook.'}</p>
              )}
            </>
          )}
        </div>
        <aside className="lorebook-editor-side">
          <div className="section-label">Lorebooks</div>
          {lorebooks.map((item) => (
            <button key={item.id} className={`list-card ${item.id === current.id ? 'active' : ''}`} onClick={() => openLorebookEditor(item.id)}>
              <div>
                <b>{item.name}</b>
                <div className="small muted">{item.entries.length} entries</div>
              </div>
            </button>
          ))}
        </aside>
      </div>
    </div>
  )
}

function FolderBlock({
  folder, book, entries, openId, setOpenId, patch, patchEntry,
}: {
  folder: LorebookFolder
  book: Lorebook
  entries: LorebookEntry[]
  openId: string | null
  setOpenId: (id: string | null) => void
  patch: (next: Partial<Lorebook>) => void
  patchEntry: (id: string, next: Partial<LorebookEntry>) => void
}) {
  return (
    <div className="lorebook-folder">
      <div className="toolbar">
        <input className="search" value={folder.name} onChange={(e) => patch({ folders: (book.folders ?? []).map((item) => item.id === folder.id ? { ...item, name: e.target.value } : item) })} />
        <label className="small"><input type="checkbox" checked={folder.enabled} onChange={(e) => patch({ folders: (book.folders ?? []).map((item) => item.id === folder.id ? { ...item, enabled: e.target.checked } : item) })} /> On</label>
      </div>
      {entries.map((entry) => (
        <EntryRow key={entry.id} entry={entry} open={openId === entry.id} onToggle={() => setOpenId(openId === entry.id ? null : entry.id)} onPatch={(next) => patchEntry(entry.id, next)} folders={book.folders ?? []} characters={[]} />
      ))}
    </div>
  )
}

function EntryRow({
  entry, open, onToggle, onPatch, folders, characters,
}: {
  entry: LorebookEntry
  open: boolean
  onToggle: () => void
  onPatch: (next: Partial<LorebookEntry>) => void
  folders: LorebookFolder[]
  characters: { id: string; name: string }[]
}) {
  const position = resolvePosition(entry.position)
  return (
    <div className={`lorebook-entry-row ${open ? 'open' : ''}`}>
      <div className="lorebook-entry-compact" onClick={onToggle}>
        <button className={`switch ${entry.enabled ? 'on' : ''}`} onClick={(e) => { e.stopPropagation(); onPatch({ enabled: !entry.enabled }) }} />
        <span className="small muted">{entry.constant ? '●' : '○'}</span>
        <b>{entry.comment || entry.keys[0] || 'Untitled entry'}</b>
        <span className="small muted">{entry.constant ? 'constant' : 'normal'}</span>
        <span className="small muted">{POSITION_LABELS[position] ?? position}</span>
        <span className="small muted">ord. {entry.insertionOrder}</span>
        <span className="small muted">{entry.probability}%</span>
      </div>
      {open && (
        <div className="lorebook-entry-drawer">
          <label className="field">Title<input value={entry.comment} onChange={(e) => onPatch({ comment: e.target.value })} /></label>
          <label className="field">Content<textarea rows={5} value={entry.content} onChange={(e) => onPatch({ content: e.target.value })} /></label>
          <KeyField label="Primary keys" value={entry.keys} onChange={(keys) => onPatch({ keys })} />
          <KeyField label="Secondary keys" value={entry.secondaryKeys} onChange={(secondaryKeys) => onPatch({ secondaryKeys, selective: secondaryKeys.length > 0 })} />
          <div className="pill-row">
            <Toggle label="Whole Words" checked={Boolean(entry.matchWholeWords)} onChange={(matchWholeWords) => onPatch({ matchWholeWords })} />
            <Toggle label="Case Sensitive" checked={Boolean(entry.caseSensitive)} onChange={(caseSensitive) => onPatch({ caseSensitive })} />
            <Toggle label="Locked" checked={Boolean(entry.locked)} onChange={(locked) => onPatch({ locked })} />
            <Toggle label="Constant" checked={entry.constant} onChange={(constant) => onPatch({ constant })} />
            <Toggle label="Prevent recursion" checked={entry.preventRecursion} onChange={(preventRecursion) => onPatch({ preventRecursion })} />
            <Toggle label="Exclude recursion" checked={entry.excludeRecursion} onChange={(excludeRecursion) => onPatch({ excludeRecursion })} />
            <Toggle label="Delay until recursion" checked={entry.delayUntilRecursion} onChange={(delayUntilRecursion) => onPatch({ delayUntilRecursion })} />
            <Toggle label="Use probability" checked={entry.useProbability} onChange={(useProbability) => onPatch({ useProbability })} />
          </div>
          <div className="grid-2">
            <label className="field">Selective logic
              <select value={entry.selectiveLogic} onChange={(e) => onPatch({ selectiveLogic: Number(e.target.value), selective: true })}>
                {SELECTIVE_LABELS.map((label, index) => <option key={label} value={index}>{index} {label}</option>)}
              </select>
            </label>
            <label className="field">Position
              <select value={position} onChange={(e) => onPatch({ position: e.target.value })}>
                <option value="before_char">Before character definitions</option>
                <option value="after_char">After character definitions</option>
                <option value="at_depth">At depth</option>
                <option value="outlet">Outlet</option>
              </select>
            </label>
            <label className="field">Order<input type="number" value={entry.insertionOrder} onChange={(e) => onPatch({ insertionOrder: Number(e.target.value) })} /></label>
            <label className="field">Depth<input type="number" value={entry.depth} onChange={(e) => onPatch({ depth: Number(e.target.value) })} /></label>
            <label className="field">Chance<input type="number" value={entry.probability} onChange={(e) => onPatch({ probability: Number(e.target.value) })} /></label>
            <label className="field">Role
              <select value={entry.role} onChange={(e) => onPatch({ role: e.target.value })}>
                <option value="system">System</option>
                <option value="user">User</option>
                <option value="assistant">Assistant</option>
              </select>
            </label>
            <label className="field">Sticky<input type="number" value={entry.sticky ?? 0} onChange={(e) => onPatch({ sticky: Number(e.target.value) || null })} /></label>
            <label className="field">Cooldown<input type="number" value={entry.cooldown ?? 0} onChange={(e) => onPatch({ cooldown: Number(e.target.value) || null })} /></label>
            <label className="field">Delay<input type="number" value={entry.delay ?? 0} onChange={(e) => onPatch({ delay: Number(e.target.value) || null })} /></label>
            <label className="field">Group<input value={entry.group} onChange={(e) => onPatch({ group: e.target.value })} /></label>
            <label className="field">Group weight<input type="number" value={entry.groupWeight ?? 100} onChange={(e) => onPatch({ groupWeight: Number(e.target.value) })} /></label>
            <label className="field">Folder
              <select value={entry.folderId ?? ''} onChange={(e) => onPatch({ folderId: e.target.value || null })}>
                <option value="">Root</option>
                {folders.map((folder) => <option key={folder.id} value={folder.id}>{folder.name}</option>)}
              </select>
            </label>
          </div>
          <div className="section-label">Character filter</div>
          <select value={entry.characterFilterMode ?? 'any'} onChange={(e) => onPatch({ characterFilterMode: e.target.value as LorebookEntry['characterFilterMode'] })}>
            <option value="any">Any</option>
            <option value="include">Include</option>
            <option value="exclude">Exclude</option>
          </select>
          <div className="pill-row">
            {characters.map((character) => {
              const on = entry.characterFilterIds?.includes(character.id)
              return <button key={character.id} className={`chip ${on ? 'active' : ''}`} onClick={() => onPatch({ characterFilterIds: on ? (entry.characterFilterIds ?? []).filter((id) => id !== character.id) : [...(entry.characterFilterIds ?? []), character.id] })}>{character.name}</button>
            })}
          </div>
          <label className="field">Tag filters<input value={(entry.characterTagFilters ?? []).join(', ')} onChange={(e) => onPatch({ characterTagFilters: e.target.value.split(',').map((item) => item.trim()).filter(Boolean), characterTagFilterMode: e.target.value.trim() ? (entry.characterTagFilterMode === 'any' ? 'include' : entry.characterTagFilterMode) : 'any' })} /></label>
        </div>
      )}
    </div>
  )
}

function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="lorebook-toggle">
      <span>
        <b>{label}</b>
        {hint && <div className="small muted">{hint}</div>}
      </span>
      <button type="button" className={`switch ${checked ? 'on' : ''}`} onClick={() => onChange(!checked)} />
    </label>
  )
}

function KeyField({ label, value, onChange }: { label: string; value: string[]; onChange: (keys: string[]) => void }) {
  const [draft, setDraft] = useState(value.join(', '))
  return (
    <label className="field">{label}
      <input value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={() => onChange(draft.split(',').map((item) => item.trim()).filter(Boolean))} placeholder="Type keywords separated by commas" />
    </label>
  )
}
