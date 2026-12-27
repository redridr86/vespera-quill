import { useEffect, useMemo, useState } from 'react'
import { MessageSquare, Pencil, Plus, Search, Trash2, Upload } from 'lucide-react'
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
import {
  libraryCardSnapshot,
  libraryRecordToCharacter,
  libraryRecordToPersona,
  libraryTabKind,
  parsedCardToLibraryCharacter,
  parsedCardToLibraryPersona,
} from '../lib/libraryCards'
import { useLightbox } from './Lightbox'
import { avatarPositionCss } from './Avatar'
import { BackgroundsLibrary } from './BackgroundsLibrary'

const TABS: { id: LibraryTab; label: string }[] = [
  { id: 'characters', label: 'Characters' },
  { id: 'personas', label: 'Personas' },
  { id: 'images', label: 'Images' },
  { id: 'backgrounds', label: 'Backgrounds' },
]

export function LibraryView() {
  const libraryTab = useAppStore((s) => s.libraryTab)
  const setLibraryTab = useAppStore((s) => s.setLibraryTab)
  const [items, setItems] = useState<LibraryRecord[]>([])
  const [bridge, setBridge] = useState<'filesystem' | 'indexeddb'>('indexeddb')
  const [error, setError] = useState<string | null>(null)
  const [preview, setPreview] = useState<LibraryRecord | null>(null)

  async function refresh(tab = libraryTab) {
    setBridge(await libraryBridgeMode())
    if (tab === 'backgrounds') {
      setItems([])
      return
    }
    setItems(await listLibrary(tab as 'characters' | 'personas' | 'images'))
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
      <div className="library-gallery-wrap">
        {libraryTab !== 'backgrounds' && <LibraryActions tab={libraryTab} onChanged={() => void refresh(libraryTab)} />}
        {libraryTab === 'images' ? (
          <ImageGallery items={items} onPreview={setPreview} onChanged={() => void refresh('images')} />
        ) : libraryTab === 'backgrounds' ? (
          <BackgroundsLibrary />
        ) : (
          <CardGallery items={items} tab={libraryTab} onChanged={() => void refresh(libraryTab)} />
        )}
      </div>
      {preview && <ImagePreview item={preview} onClose={() => setPreview(null)} onChanged={() => { setPreview(null); void refresh('images') }} />}
    </div>
  )
}

function LibraryActions({ tab, onChanged }: { tab: Exclude<LibraryTab, 'backgrounds'>; onChanged: () => void }) {
  const setToast = useAppStore((s) => s.setToast)

  async function createBlank() {
    const name = tab === 'images' ? 'New image' : tab === 'personas' ? 'New persona' : 'New character'
    const saved = await saveLibraryItem(tab, { name, meta: { name, description: '' } })
    const state = useAppStore.getState()
    if (tab === 'characters') {
      const character: Character = {
        id: saved.id, name, title: 'New character', role: 'ally', species: '', className: '', level: 1, hp: 8, maxHp: 8, tempHp: 0, ac: 10,
        initiativeBonus: 0, speed: 30, proficiency: 2, abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
        spellSlots: [], conditions: [], inventory: [], abilitiesNotes: [], personality: '', description: '', backstory: '', appearance: '',
        scenario: '', greeting: '', exampleDialogue: '', systemPrompt: '', tags: [], avatarHue: 40, inScene: false, gameStats: emptyGameStats(),
      }
      useAppStore.setState({ characters: [character, ...state.characters] })
      state.openCardEditor('character', character.id)
    }
    if (tab === 'personas') {
      const persona: Persona = { ...defaultPersona(saved.id, name), description: '' }
      state.upsertPersona(persona)
      state.openCardEditor('persona', persona.id)
    }
    onChanged()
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
    <div className="toolbar" style={{ marginBottom: 12 }}>
      <button className="chip" onClick={() => void createBlank().catch((err: unknown) => setToast(err instanceof Error ? err.message : 'Could not create library item'))}><Plus size={14} /> New</button>
      <label className="chip"><Upload size={14} /> Import
        <input type="file" hidden multiple accept={tab === 'images' ? 'image/*' : '.json,.png,.marinara,image/*'} onChange={(e) => void importFiles(e.target.files).catch((err: unknown) => setToast(err instanceof Error ? err.message : 'Import failed'))} />
      </label>
    </div>
  )
}

function upsertLibraryCharacter(character: Character) {
  const characters = useAppStore.getState().characters
  const exists = characters.some((item) => item.id === character.id)
  useAppStore.setState({
    characters: exists ? characters.map((item) => (item.id === character.id ? character : item)) : [character, ...characters],
  })
}

function upsertLibraryPersona(persona: Persona) {
  const personas = useAppStore.getState().personas
  const exists = personas.some((item) => item.id === persona.id)
  useAppStore.setState({
    personas: exists ? personas.map((item) => (item.id === persona.id ? persona : item)) : [persona, ...personas],
  })
}

export function ensureLibraryCardInStore(item: LibraryRecord, tab: LibraryTab) {
  const state = useAppStore.getState()
  if (tab === 'personas') {
    if (state.personas.some((persona) => persona.id === item.id)) return
    upsertLibraryPersona(libraryRecordToPersona(item))
    return
  }
  if (state.characters.some((character) => character.id === item.id)) return
  upsertLibraryCharacter(libraryRecordToCharacter(item))
}

async function saveParsedCard(tab: LibraryTab, card: ParsedCard) {
  const kind = libraryTabKind(tab, card)
  let blob: Blob | undefined
  if (card.avatar?.startsWith('data:')) blob = await (await fetch(card.avatar)).blob()
  const summary = {
    name: card.name,
    description: card.fields.description ?? '',
    personality: card.fields.personality ?? '',
    greeting: card.fields.greeting ?? card.greetings[0] ?? '',
    alternateGreetings: card.greetings.slice(1),
    format: card.format,
  }
  const saved = await saveLibraryItem(kind, {
    name: card.name,
    meta: summary,
    blob,
    imageName: blob ? 'portrait.png' : undefined,
  })
  const portrait = saved.imageUrl || card.avatar
  if (kind === 'personas') {
    const persona = parsedCardToLibraryPersona(card, saved.id, portrait)
    if (card.lorebook) {
      const book = { ...card.lorebook, id: crypto.randomUUID(), personaIds: [persona.id] }
      const state = useAppStore.getState()
      state.upsertLorebook(book)
      state.setLorebookBindings([...state.lorebookBindings, { id: crypto.randomUUID(), lorebookId: book.id, scope: 'character', characterId: persona.id, priority: 80, enabled: true }])
      persona.loreIds = [...(persona.loreIds ?? []), book.id]
    }
    upsertLibraryPersona(persona)
    await saveLibraryItem(kind, {
      id: saved.id,
      name: persona.name,
      meta: { ...summary, cardData: libraryCardSnapshot(persona) },
      imageName: saved.imageName,
    })
  } else {
    const character = parsedCardToLibraryCharacter(card, saved.id, portrait)
    if (card.lorebook) {
      const book = { ...card.lorebook, id: crypto.randomUUID(), characterIds: [character.id] }
      const state = useAppStore.getState()
      state.upsertLorebook(book)
      state.setLorebookBindings([...state.lorebookBindings, { id: crypto.randomUUID(), lorebookId: book.id, scope: 'character', characterId: character.id, priority: 80, enabled: true }])
      character.loreIds = [...(character.loreIds ?? []), book.id]
    }
    upsertLibraryCharacter(character)
    await saveLibraryItem(kind, {
      id: saved.id,
      name: character.name,
      meta: { ...summary, cardData: libraryCardSnapshot(character) },
      imageName: saved.imageName,
    })
  }
  void useAppStore.getState().persist()
}

function classLabel(item: LibraryRecord, tab: LibraryTab): string {
  const state = useAppStore.getState()
  const owner = tab === 'personas'
    ? state.personas.find((persona) => persona.id === item.id)
    : state.characters.find((character) => character.id === item.id)
  const sheet = owner?.gameStats?.startingSheets?.['dnd-5.2.1']
  const className = sheet?.className || (owner && 'className' in owner ? owner.className : String(item.meta.className ?? ''))
  const level = sheet?.level || (owner && 'level' in owner ? owner.level : Number(item.meta.level ?? 0))
  if (!className) return ''
  return level ? `Level ${level} ${className}` : className
}

function CardGallery({ items, tab, onChanged }: { items: LibraryRecord[]; tab: Exclude<LibraryTab, 'backgrounds' | 'images'>; onChanged: () => void }) {
  const openCardEditor = useAppStore((s) => s.openCardEditor)
  const setToast = useAppStore((s) => s.setToast)
  return (
    <div className="thumb-grid cards">
      {items.map((item) => {
        const state = useAppStore.getState()
        const owner = tab === 'personas' ? state.personas.find((persona) => persona.id === item.id) : state.characters.find((character) => character.id === item.id)
        const portrait = owner?.portrait || item.imageUrl
        const position = owner?.avatarPosition
        return (
          <article key={item.id} className="thumb-tile card-tile">
            <button className="thumb-hit" onClick={() => {
              ensureLibraryCardInStore(item, tab)
              openCardEditor(tab === 'personas' ? 'persona' : 'character', item.id)
            }}>
              {portrait ? (
                <img src={portrait} alt="" style={{ objectPosition: avatarPositionCss(position) }} />
              ) : (
                <div className="monogram-tile">{item.name[0] ?? '?'}</div>
              )}
            </button>
            <div className="thumb-meta">
              <b>{item.name}</b>
              <div className="small muted">{classLabel(item, tab)}</div>
            </div>
            <div className="thumb-actions">
              <button className="icon-btn" title="Start Chat" onClick={() => {
                ensureLibraryCardInStore(item, tab)
                const personaId = useAppStore.getState().activePersonaId
                useAppStore.setState({
                  pendingNewChat: {
                    characterIds: tab === 'characters' ? [item.id] : [],
                    personaId: tab === 'personas' ? item.id : personaId,
                    title: item.name,
                  },
                  modal: 'new-chat',
                  studioView: 'play',
                })
              }}><MessageSquare size={14} /></button>
              <button className="icon-btn" title="Edit" onClick={() => {
                ensureLibraryCardInStore(item, tab)
                openCardEditor(tab === 'personas' ? 'persona' : 'character', item.id)
              }}><Pencil size={14} /></button>
              <button className="icon-btn" title="Delete" onClick={() => void deleteLibraryItem(tab, item.id).then(() => {
                if (tab === 'characters') useAppStore.setState({ characters: useAppStore.getState().characters.filter((character) => character.id !== item.id) })
                if (tab === 'personas') useAppStore.setState({ personas: useAppStore.getState().personas.filter((persona) => persona.id !== item.id) })
                setToast(`Deleted ${item.name}.`)
                onChanged()
              })}><Trash2 size={14} /></button>
            </div>
          </article>
        )
      })}
    </div>
  )
}

function ImageGallery({ items, onPreview, onChanged }: { items: LibraryRecord[]; onPreview: (item: LibraryRecord) => void; onChanged: () => void }) {
  const lightbox = useLightbox()
  return (
    <div className="thumb-grid images">
      {items.map((item) => (
        <article key={item.id} className="thumb-tile image-tile">
          <button className="thumb-hit" onClick={() => onPreview(item)}>
            {item.imageUrl ? <img src={item.imageUrl} alt="" /> : <div className="monogram-tile">{item.name[0] ?? '?'}</div>}
          </button>
          <div className="thumb-actions">
            <button className="icon-btn" title="Preview" onClick={() => item.imageUrl && lightbox.open({ src: item.imageUrl, title: item.name })}><Search size={14} /></button>
            <button className="icon-btn" title="Edit" onClick={() => onPreview(item)}><Pencil size={14} /></button>
            <button className="icon-btn" title="Delete" onClick={() => void deleteLibraryItem('images', item.id).then(onChanged)}><Trash2 size={14} /></button>
          </div>
        </article>
      ))}
    </div>
  )
}

function ImagePreview({ item, onClose, onChanged }: { item: LibraryRecord; onClose: () => void; onChanged: () => void }) {
  const [name, setName] = useState(item.name)
  const meta = useMemo(() => item.meta, [item])
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal wide" onClick={(e) => e.stopPropagation()}>
        <div className="toolbar" style={{ justifyContent: 'space-between' }}>
          <b>{item.name}</b>
          <button className="chip" onClick={onClose}>Close</button>
        </div>
        {item.imageUrl && <img className="library-lightbox-image" src={item.imageUrl} alt={item.name} />}
        <label className="field">Name<input value={name} onChange={(e) => setName(e.target.value)} /></label>
        <div className="small muted">Folder: library/images/{item.folder}/</div>
        {typeof meta.characterName === 'string' && meta.characterName && <div className="small muted">Linked card: {meta.characterName}</div>}
        {typeof meta.sourceUrl === 'string' && meta.sourceUrl && <div className="small muted">Source: {meta.sourceUrl}</div>}
        <div className="toolbar">
          <button className="gold-btn" onClick={() => void saveLibraryItem('images', { id: item.id, name, meta: { ...item.meta, name } }).then(onChanged)}>Save</button>
          {item.imageUrl && <a className="chip" href={item.imageUrl} download={item.name}>Download</a>}
          {item.imageUrl && <button className="chip" onClick={() => void navigator.clipboard.writeText(item.imageUrl || '')}>Copy URL</button>}
          <label className="chip">Replace
            <input type="file" hidden accept="image/*" onChange={(e) => {
              const file = e.target.files?.[0]
              if (!file) return
              void saveLibraryItem('images', { id: item.id, name, meta: { ...item.meta, name }, blob: file, imageName: file.name.replace(/[^a-zA-Z0-9._-]/g, '_') }).then(onChanged)
            }} />
          </label>
        </div>
      </div>
    </div>
  )
}
