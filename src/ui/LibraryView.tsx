import { useEffect, useState } from 'react'
import { Plus, Trash2, Upload } from 'lucide-react'
import { useAppStore } from '../store'
import { parseCardFile, type ParsedCard } from '../lib/cards'
import {
  deleteLibraryItem,
  libraryBridgeMode,
  listLibrary,
  saveLibraryItem,
  type LibraryRecord,
} from '../lib/libraryApi'
import type { Character, LibraryTab, Persona } from '../types'
import { emptyGameStats } from '../lib/gameStats'
import { defaultPersona } from '../lib/migrate'
import { ZoomableImage } from './Lightbox'

const TABS: { id: LibraryTab; label: string }[] = [
  { id: 'characters', label: 'Characters' },
  { id: 'personas', label: 'Personas' },
  { id: 'images', label: 'Images' },
]

export function LibraryView() {
  const libraryTab = useAppStore((s) => s.libraryTab)
  const setLibraryTab = useAppStore((s) => s.setLibraryTab)
  const [items, setItems] = useState<LibraryRecord[]>([])
  const [bridge, setBridge] = useState<'filesystem' | 'indexeddb'>('indexeddb')
  const [selected, setSelected] = useState<LibraryRecord | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function refresh(tab = libraryTab, selectId?: string) {
    setBridge(await libraryBridgeMode())
    const next = await listLibrary(tab)
    setItems(next)
    setSelected((current) => next.find((item) => item.id === (selectId ?? current?.id)) ?? next[0] ?? null)
  }

  useEffect(() => {
    void refresh(libraryTab).catch((err: unknown) => {
      const message = err instanceof Error ? err.message : 'Library failed to load'
      setError(message)
      void import('../lib/errorReport').then(({ reportError }) => reportError({ source: 'library', message, stack: err instanceof Error ? err.stack : undefined }))
    })
  }, [libraryTab])

  return (
    <div className="library-view">
      <div className="stage-head">
        <h1>Library</h1>
        <p>— UNLIMITED CHARACTERS, PERSONAS, AND IMAGES —</p>
      </div>
      <div className="library-toolbar">
        <div className="pill-row">
          {TABS.map((tab) => (
            <button key={tab.id} className={`chip ${libraryTab === tab.id ? 'active' : ''}`} onClick={() => setLibraryTab(tab.id)}>
              {tab.label}
            </button>
          ))}
        </div>
        <span className="small muted">{bridge === 'filesystem' ? 'Saving to library/ folders' : 'Saving to IndexedDB'}</span>
      </div>
      {error && <p style={{ color: 'var(--danger)', padding: '0 24px' }}>{error}</p>}
      <div className="library-grid">
        <div className="library-list">
          <LibraryActions tab={libraryTab} onChanged={(id) => void refresh(libraryTab, id)} />
          {items.map((item) => (
            <button key={item.id} className={`list-card ${selected?.id === item.id ? 'active' : ''}`} onClick={() => setSelected(item)}>
              {item.imageUrl ? <ZoomableImage className="library-thumb" src={item.imageUrl} alt="" title={item.name} /> : <div className="avatar" style={{ ['--hue' as string]: 40 }}>{item.name[0]}</div>}
              <div>
                <b>{item.name}</b>
                <div className="small muted">{item.folder}</div>
              </div>
            </button>
          ))}
        </div>
        <div className="library-detail">
          {selected ? (
            <LibraryEditor
              item={selected}
              tab={libraryTab}
              onChanged={() => void refresh()}
            />
          ) : (
            <div className="widget">No items yet. Create one or import a card.</div>
          )}
        </div>
      </div>
    </div>
  )
}

function LibraryActions({ tab, onChanged }: { tab: LibraryTab; onChanged: (id?: string) => void }) {
  const setToast = useAppStore((s) => s.setToast)

  async function createBlank() {
    const name = tab === 'images' ? 'New image' : tab === 'personas' ? 'New persona' : 'New character'
    const saved = await saveLibraryItem(tab, { name, meta: { name, description: '' } })
    const state = useAppStore.getState()
    if (tab === 'characters') {
      const character: Character = {
        id: saved.id,
        name,
        title: 'New character',
        role: 'ally',
        species: '',
        className: '',
        level: 1,
        hp: 8,
        maxHp: 8,
        tempHp: 0,
        ac: 10,
        initiativeBonus: 0,
        speed: 30,
        proficiency: 2,
        abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
        spellSlots: [],
        conditions: [],
        inventory: [],
        abilitiesNotes: [],
        personality: '',
        description: '',
        backstory: '',
        appearance: '',
        scenario: '',
        greeting: '',
        exampleDialogue: '',
        systemPrompt: '',
        tags: [],
        avatarHue: 40,
        inScene: false,
        gameStats: emptyGameStats(),
      }
      useAppStore.setState({ characters: [character, ...state.characters] })
      state.openCardEditor('character', character.id)
    }
    if (tab === 'personas') {
      const persona: Persona = { ...defaultPersona(saved.id, name), description: '' }
      state.upsertPersona(persona)
      state.openCardEditor('persona', persona.id)
    }
    onChanged(saved.id)
  }

  async function importFiles(files: FileList | null) {
    if (!files?.length) return
    for (const file of Array.from(files)) {
      if (tab === 'images') {
        await saveLibraryItem('images', {
          name: file.name,
          meta: { name: file.name, imageKind: 'asset', mime: file.type },
          blob: file,
          imageName: file.name.replace(/[^a-zA-Z0-9._-]/g, '_'),
        })
        continue
      }
      const bytes = new Uint8Array(await file.arrayBuffer())
      const card = parseCardFile(bytes, file.name)
      await saveParsedCard(tab, card)
    }
    setToast(`Imported ${files.length} file${files.length === 1 ? '' : 's'} into the Library.`)
    onChanged()
  }

  return (
    <div className="toolbar" style={{ marginBottom: 10 }}>
      <button className="chip" onClick={() => void createBlank().catch((err: unknown) => {
        const message = err instanceof Error ? err.message : 'Could not create library item'
        setToast(message)
      })}><Plus size={14} /> New</button>
      <label className="chip"><Upload size={14} /> Import
        <input type="file" hidden multiple accept={tab === 'images' ? 'image/*' : '.json,.png,.marinara,image/*'} onChange={(e) => void importFiles(e.target.files).catch((err: unknown) => {
          const message = err instanceof Error ? err.message : 'Import failed'
          setToast(message)
        })} />
      </label>
    </div>
  )
}

async function saveParsedCard(tab: LibraryTab, card: ParsedCard) {
  const kind = card.kind === 'persona' || tab === 'personas' ? 'personas' : 'characters'
  let blob: Blob | undefined
  if (card.avatar?.startsWith('data:')) blob = await (await fetch(card.avatar)).blob()
  await saveLibraryItem(kind, {
    name: card.name,
    meta: {
      name: card.name,
      description: card.fields.description ?? '',
      personality: card.fields.personality ?? '',
      backstory: card.fields.backstory ?? '',
      appearance: card.fields.appearance ?? '',
      greeting: card.greetings[0] ?? '',
      format: card.format,
    },
    blob,
    imageName: blob ? 'portrait.png' : undefined,
  })
}

function LibraryEditor({ item, tab, onChanged }: { item: LibraryRecord; tab: LibraryTab; onChanged: () => void }) {
  const updateCharacter = useAppStore((s) => s.updateCharacter)
  const characters = useAppStore((s) => s.characters)
  const setActivePersona = useAppStore((s) => s.setActivePersona)
  const setToast = useAppStore((s) => s.setToast)
  const [name, setName] = useState(item.name)
  const [description, setDescription] = useState(String(item.meta.description ?? ''))

  useEffect(() => {
    setName(item.name)
    setDescription(String(item.meta.description ?? ''))
  }, [item])

  async function save() {
    await saveLibraryItem(tab, {
      id: item.id,
      name,
      meta: { ...item.meta, name, description },
    })
    if (tab === 'characters') {
      const existing = characters.find((character) => character.id === item.id)
      if (existing) updateCharacter(existing.id, { name, description })
    }
    if (tab === 'personas') setActivePersona(item.id, name)
    setToast(`Saved ${name} to the Library.`)
    onChanged()
  }

  async function addToCast() {
    const character = metaToCharacter(item)
    const state = useAppStore.getState()
    if (!state.characters.some((entry) => entry.id === character.id)) {
      useAppStore.setState({ characters: [character, ...state.characters] })
    } else {
      updateCharacter(character.id, { inScene: true, name: character.name })
    }
    setToast(`${character.name} added to the cast.`)
    void state.persist()
  }

  return (
    <div className="widget">
      {item.imageUrl && <ZoomableImage className="library-hero" src={item.imageUrl} alt={item.name} title={item.name} />}
      <label className="field">Name<input value={name} onChange={(e) => setName(e.target.value)} /></label>
      <label className="field">Description<textarea rows={6} value={description} onChange={(e) => setDescription(e.target.value)} /></label>
      <label className="field">Replace image
        <input type="file" accept="image/*" onChange={(e) => {
          const file = e.target.files?.[0]
          if (!file) return
          void saveLibraryItem(tab, { id: item.id, name, meta: { ...item.meta, name, description }, blob: file, imageName: file.name.replace(/[^a-zA-Z0-9._-]/g, '_') }).then(onChanged)
        }} />
      </label>
      <div className="toolbar">
        <button className="gold-btn" onClick={() => void save()}>Save</button>
        {tab === 'characters' && <button className="chip" onClick={() => {
          const state = useAppStore.getState()
          if (!state.characters.some((character) => character.id === item.id)) {
            useAppStore.setState({ characters: [metaToCharacter(item), ...state.characters] })
          }
          state.openCardEditor('character', item.id)
        }}>Edit card</button>}
        {tab === 'personas' && <button className="chip" onClick={() => {
          const state = useAppStore.getState()
          if (!state.personas.some((persona) => persona.id === item.id)) {
            state.upsertPersona({
              ...defaultPersona(item.id, item.name),
              description: String(item.meta.description ?? ''),
              personality: String(item.meta.personality ?? ''),
              appearance: String(item.meta.appearance ?? ''),
              greeting: String(item.meta.greeting ?? ''),
              portrait: item.imageUrl,
            })
          }
          state.openCardEditor('persona', item.id)
        }}>Edit card</button>}
        {tab === 'characters' && <button className="chip" onClick={() => void addToCast()}>Add to cast</button>}
        {tab === 'personas' && <button className="chip" onClick={() => setActivePersona(item.id, name)}>Use persona</button>}
        <button className="chip" onClick={() => void deleteLibraryItem(tab, item.id).then(onChanged)}><Trash2 size={14} /> Delete</button>
      </div>
      <div className="small muted" style={{ marginTop: 8 }}>Folder: library/{tab}/{item.folder}/</div>
    </div>
  )
}

function metaToCharacter(item: LibraryRecord): Character {
  const meta = item.meta
  return {
    id: item.id,
    name: item.name,
    title: String(meta.title ?? 'Library'),
    role: (meta.role as Character['role']) ?? 'ally',
    species: String(meta.species ?? 'Unknown'),
    className: String(meta.className ?? 'Adventurer'),
    level: Number(meta.level ?? 1),
    hp: Number(meta.hp ?? 10),
    maxHp: Number(meta.maxHp ?? 10),
    tempHp: Number(meta.tempHp ?? 0),
    ac: Number(meta.ac ?? 10),
    initiativeBonus: Number(meta.initiativeBonus ?? 0),
    speed: Number(meta.speed ?? 30),
    proficiency: Number(meta.proficiency ?? 2),
    abilities: (meta.abilities as Character['abilities']) ?? { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
    spellSlots: (meta.spellSlots as Character['spellSlots']) ?? [],
    conditions: (meta.conditions as string[]) ?? [],
    inventory: (meta.inventory as Character['inventory']) ?? [],
    abilitiesNotes: (meta.abilitiesNotes as string[]) ?? [],
    personality: String(meta.personality ?? ''),
    description: String(meta.description ?? ''),
    backstory: String(meta.backstory ?? ''),
    appearance: String(meta.appearance ?? ''),
    scenario: String(meta.scenario ?? ''),
    greeting: String(meta.greeting ?? ''),
    exampleDialogue: String(meta.exampleDialogue ?? ''),
    systemPrompt: String(meta.systemPrompt ?? ''),
    tags: (meta.tags as string[]) ?? [],
    avatarHue: Number(meta.avatarHue ?? 40),
    portrait: item.imageUrl,
    inScene: true,
  }
}
