import { useEffect, useRef, useState, type DragEvent, type ReactNode } from 'react'
import {
  BookOpen, Dices, Download, Image as ImageIcon, Library, MessageSquare, MonitorPlay, Plus, Search, Send,
  Settings, Shield, Sparkles, Swords, Upload, Users, Wand2, X,
} from 'lucide-react'
import { draftPromptForComposer, draftPromptForMessage, useAppStore } from './store'
import type { Character, StoryCard, ThemeId, ViewMode } from './types'
import { parseCardFile, type ParsedCard } from './lib/cards'
import { downloadJson, parseWorldPack } from './lib/packs'
import { RULESET_PRESETS } from './lib/srd'
import { promptInstall, subscribeInstallPrompt } from './lib/pwa'
import { APP_VERSION } from './version'
import { LibraryView } from './ui/LibraryView'
import { CompendiumModal, CompendiumDock } from './ui/CompendiumDock'
import { MarinaraCard } from './ui/MarinaraCard'
import { ConnectorsModal } from './ui/ConnectorsModal'
import { CreateChatModal } from './ui/CreateChatModal'
import { ImageGenModal } from './ui/ImageGenModal'
import { FiveESheetEditor } from './ui/FiveESheet'
import { chatModeLabel } from './lib/chats'
import { fetchPackUrl, searchWeb } from './lib/ai'
import { ZoomableImage } from './ui/Lightbox'
import { Avatar, avatarPositionCss } from './ui/Avatar'
import { LorebooksPanel } from './ui/LorebooksPanel'
import { LorebookEditor } from './ui/LorebookEditor'
import { GreetingPicker } from './ui/GreetingPicker'
import { castTagline, clampPlainLine, realCardTitle } from './lib/cardDisplay'
import { ChatPresetsPanel } from './ui/ChatPresetsPanel'
import { namePaintStyle, speakerColors, splitDialogue } from './lib/colors'
import { displayMessage } from './lib/swipeImages'
import { parseChatMessageContent } from './lib/messageImages'
import { PresetVariablePickers } from './ui/PresetVariablePickers'
import { resolveActivePreset } from './lib/chatPresets'
import { IllustratorReviewModal } from './ui/IllustratorReviewModal'
import { ChatGalleryModal } from './ui/ChatGalleryModal'
import { IllustratorChatSettings, IllustratorGlobalSettings } from './ui/IllustratorPanel'
import { CyoaChoices } from './ui/CyoaChoices'
import { DiceTray } from './ui/DiceTray'
import { TrackerDock } from './ui/TrackerDock'
import { WeatherOverlay } from './ui/WeatherOverlay'
import { BackgroundsLibrary } from './ui/BackgroundsLibrary'
import { ChatListPanel as FolderChatList } from './ui/ChatListPanel'
import { ModelMenu } from './ui/ModelMenu'
import { AgentRuntimeFields } from './ui/AgentRuntimeFields'
import { LorekeeperReview } from './ui/LorekeeperReview'
import { DiceCheckPrompt } from './ui/DiceCheckPrompt'
import { AgentProgress } from './ui/AgentProgress'
import { canDeleteSwipe } from './lib/swipeDelete'
import { Trash2 } from 'lucide-react'

const THEMES: { id: ThemeId; name: string }[] = [
  { id: 'midnight', name: 'Vespera Midnight' },
  { id: 'parchment', name: 'Parchment Chronicle' },
  { id: 'cyber', name: 'Cyber Neon' },
  { id: 'velvet', name: 'Velvet Dusk' },
]

export default function App() {
  const hydrate = useAppStore((s) => s.hydrate)
  const hydrated = useAppStore((s) => s.hydrated)
  const theme = useAppStore((s) => s.theme)
  const layout = useAppStore((s) => s.layout)
  const toast = useAppStore((s) => s.toast)
  const setToast = useAppStore((s) => s.setToast)
  const combat = useAppStore((s) => s.combat)
  const studioView = useAppStore((s) => s.studioView)
  const editingCard = useAppStore((s) => s.editingCard)
  const setCompendiumDock = useAppStore((s) => s.setCompendiumDock)

  useEffect(() => {
    void hydrate()
  }, [hydrate])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.altKey && event.key.toLowerCase() === 'c') {
        event.preventDefault()
        setCompendiumDock(!useAppStore.getState().compendiumDockOpen)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [setCompendiumDock])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  useEffect(() => {
    const collapseIfNarrow = () => {
      if (window.innerWidth > 980) return
      const layout = useAppStore.getState().layout
      if (!layout.leftCollapsed || !layout.rightCollapsed) {
        useAppStore.setState({ layout: { ...layout, leftCollapsed: true, rightCollapsed: true } })
      }
    }
    collapseIfNarrow()
    window.addEventListener('resize', collapseIfNarrow)
    return () => window.removeEventListener('resize', collapseIfNarrow)
  }, [])

  useEffect(() => {
    if (!toast) return
    const hold = /fail|error|could not|unable|demo mode is off|connect a live/i.test(toast) ? 12000 : 2800
    const id = window.setTimeout(() => setToast(null), hold)
    return () => window.clearTimeout(id)
  }, [toast, setToast])

  if (!hydrated) {
    return <div className="app-shell" style={{ placeItems: 'center', display: 'grid' }}>Lighting the studio…</div>
  }

  if (editingCard) {
    return (
      <div className="app-shell card-mode">
        <CompendiumSplit>
          <MarinaraCard />
        </CompendiumSplit>
        {toast && <div className="toast">{toast}</div>}
      </div>
    )
  }

  const left = layout.leftCollapsed ? 0 : layout.leftWidth
  const right = layout.rightCollapsed ? 0 : layout.rightWidth

  return (
    <div className="app-shell">
      <TopBar />
      <CompendiumSplit>
        <SheetDockSplit>
        <div
          className={`workspace ${layout.leftCollapsed ? 'left-collapsed' : ''} ${layout.rightCollapsed ? 'right-collapsed' : ''}`}
          style={{ gridTemplateColumns: `${left}px ${layout.leftCollapsed ? 0 : 6}px 1fr ${layout.rightCollapsed ? 0 : 6}px ${right}px` }}
        >
          <LeftDock hidden={layout.leftCollapsed} />
          <ResizeHandle side="left" hidden={layout.leftCollapsed} />
          <main className="stage">
            {combat.active && studioView === 'play' && <CombatBar />}
            <Stage />
          </main>
          <ResizeHandle side="right" hidden={layout.rightCollapsed} />
          <RightDock hidden={layout.rightCollapsed} />
        </div>
        </SheetDockSplit>
      </CompendiumSplit>
      <Modals />
      <DiceTray />
      <WeatherOverlay />
      {toast && <div className="toast">{toast}</div>}
    </div>
  )
}

function CompendiumSplit({ children }: { children: ReactNode }) {
  const dockOpen = useAppStore((s) => s.compendiumDockOpen)
  const dockWidth = useAppStore((s) => s.compendiumDockWidth)
  const fullView = useAppStore((s) => s.compendiumFullView)
  const split = dockOpen && !fullView
  return (
    <div
      className={`compendium-split ${split ? 'open' : ''}`}
      style={split ? { gridTemplateColumns: `minmax(0, 1fr) 6px ${dockWidth}px` } : undefined}
    >
      <div className="compendium-split-main">{children}</div>
      {split && <CompendiumResizeHandle />}
      {split && (
        <aside className="compendium-side" style={{ width: dockWidth }}>
          <CompendiumDock docked />
        </aside>
      )}
      {dockOpen && fullView && (
        <aside className="compendium-side full">
          <CompendiumDock docked />
        </aside>
      )}
    </div>
  )
}

function CompendiumResizeHandle() {
  const width = useAppStore((s) => s.compendiumDockWidth)
  const setCompendiumDockWidth = useAppStore((s) => s.setCompendiumDockWidth)
  return (
    <div
      className="resize compendium-handle"
      title="Drag to resize Compendium"
      onMouseDown={(event) => {
        const startX = event.clientX
        const start = width
        const move = (ev: MouseEvent) => setCompendiumDockWidth(start + (startX - ev.clientX))
        const up = () => {
          window.removeEventListener('mousemove', move)
          window.removeEventListener('mouseup', up)
          void useAppStore.getState().persist()
        }
        window.addEventListener('mousemove', move)
        window.addEventListener('mouseup', up)
      }}
    />
  )
}

function TopBar() {
  const viewMode = useAppStore((s) => s.viewMode)
  const setViewMode = useAppStore((s) => s.setViewMode)
  const theme = useAppStore((s) => s.theme)
  const setTheme = useAppStore((s) => s.setTheme)
  const setModal = useAppStore((s) => s.setModal)
  const toggleCombat = useAppStore((s) => s.toggleCombat)
  const combat = useAppStore((s) => s.combat)
  const demoMode = useAppStore((s) => s.demoMode)
  const toggleDock = useAppStore((s) => s.toggleDock)
  const studioView = useAppStore((s) => s.studioView)
  const setStudioView = useAppStore((s) => s.setStudioView)
  const [canInstall, setCanInstall] = useState(false)

  useEffect(() => subscribeInstallPrompt(setCanInstall), [])

  return (
    <header className="topbar">
      <div className="brand">
        <ZoomableImage src="./assets/vespera-quill-icon.jpg" alt="Vespera Quill" title="Vespera Quill" />
        <div>
          <strong>Vespera Quill</strong>
          <span>Open, Modular AI Roleplay Studio · v{APP_VERSION}</span>
        </div>
      </div>
      <button className="icon-btn" onClick={() => toggleDock('left')} title="Toggle left dock"><Users size={16} /></button>
      <button className="gold-btn" onClick={() => setModal('new-chat')}><Plus size={14} /> New Story / Chat</button>
      <div className="mode-switch">
        <ModeChip mode="novel" current={viewMode} onClick={setViewMode} icon={<BookOpen size={14} />} label="Novel" />
        <ModeChip mode="visual" current={viewMode} onClick={setViewMode} icon={<MonitorPlay size={14} />} label="Visual Novel" />
        <ModeChip mode="messenger" current={viewMode} onClick={setViewMode} icon={<MessageSquare size={14} />} label="Messenger" />
        <button className={`chip ${studioView === 'library' ? 'active' : ''}`} onClick={() => setStudioView('library')}><Library size={14} /> Library</button>
      </div>
      <button className={`chip ${combat.active ? 'active' : ''}`} onClick={toggleCombat}><Swords size={14} /> Combat</button>
      <select className="chip" value={theme} onChange={(e) => setTheme(e.target.value as ThemeId)}>
        {THEMES.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select>
      <div style={{ marginLeft: 'auto' }} className="toolbar">
        <span className="version-badge">v{APP_VERSION}</span>
        <span className="small muted">{demoMode ? 'Demo AI' : 'Live AI'}</span>
        {canInstall && <button className="chip" onClick={() => void promptInstall()}>Install App</button>}
        <button className="icon-btn" onClick={() => setModal('search')} title="Search & packs"><Search size={16} /></button>
        <button className="icon-btn" onClick={() => setModal('import')} title="Import cards"><Upload size={16} /></button>
        <button className="icon-btn" onClick={() => setModal('connectors')} title="Connectors"><Wand2 size={16} /></button>
        <button className="icon-btn" onClick={() => setModal('compendium')} title="SRD 5.2.1"><BookOpen size={16} /></button>
        <button className="chip" onClick={() => useAppStore.getState().setCompendiumDock(!useAppStore.getState().compendiumDockOpen)}>Compendium</button>
        <button className="icon-btn" onClick={() => setModal('settings')} title="Settings"><Settings size={16} /></button>
        <button className="icon-btn" onClick={() => toggleDock('right')} title="Toggle right dock"><Shield size={16} /></button>
      </div>
    </header>
  )
}

function SheetDockSplit({ children }: { children: ReactNode }) {
  const open = useAppStore((s) => s.sheetDockOpen)
  const width = useAppStore((s) => s.sheetDockWidth)
  const full = useAppStore((s) => s.sheetFullView)
  const chats = useAppStore((s) => s.chats)
  const activeChatId = useAppStore((s) => s.activeChatId)
  const selected = useAppStore((s) => s.selectedSheetOwnerId)
  const updateSheet = useAppStore((s) => s.updateSheet)
  const chat = chats.find((item) => item.id === activeChatId)
  const sheet = chat?.sheets[selected]
  if (!open) return <>{children}</>
  return (
    <div className={`compendium-split open ${full ? 'sheet-full' : ''}`} style={full ? undefined : { gridTemplateColumns: `minmax(0, 1fr) 6px ${width}px` }}>
      <div className="compendium-split-main">{full ? null : children}</div>
      {!full && <div className="resize" onMouseDown={(event) => {
        const startX = event.clientX
        const start = width
        const move = (ev: MouseEvent) => useAppStore.getState().setSheetDockWidth(start + (startX - ev.clientX))
        const up = () => { window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up) }
        window.addEventListener('mousemove', move)
        window.addEventListener('mouseup', up)
      }} />}
      <aside className={`compendium-side ${full ? 'full' : ''}`} style={{ width: full ? undefined : width }}>
        <div className="toolbar">
          <b>5e Sheet</b>
          <button className="chip" onClick={() => useAppStore.getState().setSheetFullView(!full)}>{full ? 'Exit Full View' : 'Full View'}</button>
          <button className="chip" onClick={() => useAppStore.getState().setSheetDock(false)}>Close</button>
        </div>
        {sheet ? <FiveESheetEditor sheet={sheet} liveRolls layout="game" onChange={(next) => updateSheet(sheet.ownerId, next)} /> : <p className="small muted">No sheet for this participant.</p>}
      </aside>
    </div>
  )
}

function MessageSpeaker({ messageSpeakerId, speakerName, role }: { messageSpeakerId?: string; speakerName: string; role: string }) {
  const characters = useAppStore((s) => s.characters)
  const personas = useAppStore((s) => s.personas)
  const owner = characters.find((item) => item.id === messageSpeakerId) ?? personas.find((item) => item.id === messageSpeakerId || item.name === speakerName)
  if (role === 'system') return <div className="speaker-label">{speakerName}</div>
  if (!(role === 'user' || (role === 'assistant' && speakerName !== 'Narrator'))) return null
  return (
    <div className="speaker-label toolbar">
      <Avatar src={owner?.portrait} name={speakerName} hue={owner?.avatarHue} position={owner?.avatarPosition} size={28} />
      <span style={namePaintStyle(owner?.colors?.nameColor)}>{speakerName}</span>
      {(owner?.otherNames ?? []).slice(0, 2).map((alias) => <span key={alias} className="small" style={namePaintStyle(owner?.colors?.nameColor)}>{alias}</span>)}
    </div>
  )
}

function StyledMessage({ speakerId, content, player }: { speakerId?: string; content: string; player?: boolean }) {
  const characters = useAppStore((s) => s.characters)
  const personas = useAppStore((s) => s.personas)
  const owner = characters.find((item) => item.id === speakerId) ?? personas.find((item) => item.id === speakerId)
  const colors = speakerColors(owner)
  const segments = parseChatMessageContent(content)
  return (
    <div className={`prose ${player ? 'player-line' : ''}`} style={{ color: colors.textColor || undefined, background: colors.messageBoxColor ? `color-mix(in srgb, ${colors.messageBoxColor} 28%, transparent)` : undefined }}>
      {segments.map((segment, segmentIndex) => {
        if (segment.type === 'image') {
          return (
            <ZoomableImage
              key={`img-${segmentIndex}`}
              className="chat-inline-image"
              src={segment.src}
              alt={segment.alt || 'Chat image'}
              title={segment.title || segment.alt || 'Chat image'}
            />
          )
        }
        return splitDialogue(segment.text).map((part, index) => (
          <span key={`${segmentIndex}-${index}`} style={part.dialogue ? { color: colors.dialogueColor || undefined } : undefined}>{part.text}</span>
        ))
      })}
    </div>
  )
}

function CombatAvatar({ entry }: { entry: { characterId?: string; name: string; enemy: boolean } }) {
  const characters = useAppStore((s) => s.characters)
  const owner = characters.find((item) => item.id === entry.characterId)
  return <Avatar src={owner?.portrait} name={entry.name} hue={owner?.avatarHue ?? (entry.enemy ? 8 : 32)} position={owner?.avatarPosition} />
}

function DemoModeSettings() {
  const demoMode = useAppStore((s) => s.demoMode)
  const setDemoMode = useAppStore((s) => s.setDemoMode)
  return (
    <>
      <div className="section-label">Demo Mode</div>
      <label className="small"><input type="checkbox" checked={demoMode} onChange={(e) => setDemoMode(e.target.checked)} /> Use the demo responder even if a live or local Text AI is configured</label>
    </>
  )
}

function ModeChip({ mode, current, onClick, icon, label }: { mode: ViewMode; current: ViewMode; onClick: (m: ViewMode) => void; icon: ReactNode; label: string }) {
  return <button className={`chip ${current === mode ? 'active' : ''}`} onClick={() => onClick(mode)}>{icon}{label}</button>
}

function ResizeHandle({ side, hidden }: { side: 'left' | 'right'; hidden?: boolean }) {
  const setDockWidth = useAppStore((s) => s.setDockWidth)
  const layout = useAppStore((s) => s.layout)
  if (hidden) return <div className={`resize ${side}-handle hidden-handle`} />
  return (
    <div
      className={`resize ${side}-handle`}
      onMouseDown={(event) => {
        const startX = event.clientX
        const start = side === 'left' ? layout.leftWidth : layout.rightWidth
        const move = (ev: MouseEvent) => {
          const delta = side === 'left' ? ev.clientX - startX : startX - ev.clientX
          setDockWidth(side, start + delta)
        }
        const up = () => {
          window.removeEventListener('mousemove', move)
          window.removeEventListener('mouseup', up)
          void useAppStore.getState().persist()
        }
        window.addEventListener('mousemove', move)
        window.addEventListener('mouseup', up)
      }}
    />
  )
}

function LeftDock({ hidden }: { hidden?: boolean }) {
  const layout = useAppStore((s) => s.layout)
  const setLeftTab = useAppStore((s) => s.setLeftTab)
  const setModal = useAppStore((s) => s.setModal)
  return (
    <aside className={`dock ${hidden ? 'collapsed' : ''}`}>
      <button className="gold-btn" style={{ width: '100%', justifyContent: 'center', marginBottom: 8 }} onClick={() => setModal('new-chat')}>
        <Plus size={14} /> New Story / Chat
      </button>
      <div className="pill-row">
        <button className={`chip ${layout.leftTab === 'chats' ? 'active' : ''}`} onClick={() => setLeftTab('chats')}>Chats</button>
        <button className={`chip ${layout.leftTab === 'cast' ? 'active' : ''}`} onClick={() => setLeftTab('cast')}>Cast</button>
        <button className={`chip ${layout.leftTab === 'bible' ? 'active' : ''}`} onClick={() => setLeftTab('bible')}>Story Bible</button>
        <button className={`chip ${layout.leftTab === 'packs' ? 'active' : ''}`} onClick={() => setLeftTab('packs')}>Worlds</button>
        <button className={`chip ${layout.leftTab === 'lorebooks' ? 'active' : ''}`} onClick={() => setLeftTab('lorebooks')}>Lorebooks</button>
        <button className={`chip ${layout.leftTab === 'presets' ? 'active' : ''}`} onClick={() => setLeftTab('presets')}>Presets</button>
      </div>
      {layout.leftTab === 'chats' && <FolderChatList />}
      {layout.leftTab === 'cast' && <CastPanel />}
      {layout.leftTab === 'bible' && <BiblePanel />}
      {layout.leftTab === 'packs' && <WorldPanel />}
      {layout.leftTab === 'lorebooks' && <LorebooksPanel />}
      {layout.leftTab === 'presets' && <p className="small muted">The full Marinara preset editor is open in the main stage.</p>}
    </aside>
  )
}


function CastPanel() {
  const characters = useAppStore((s) => s.characters)
  const personas = useAppStore((s) => s.personas)
  const campaigns = useAppStore((s) => s.campaigns)
  const worlds = useAppStore((s) => s.worlds)
  const cueSpeaker = useAppStore((s) => s.cueSpeaker)
  const activeSpeakerId = useAppStore((s) => s.activeSpeakerId)
  const updateCharacter = useAppStore((s) => s.updateCharacter)
  const openCardEditor = useAppStore((s) => s.openCardEditor)
  const setSelectedSheetOwner = useAppStore((s) => s.setSelectedSheetOwner)
  const world = worlds[0]

  return (
    <>
      <div className="section-label">Worlds</div>
      <div className="list-card active">
        <div className="avatar" style={{ ['--hue' as string]: 42 }}>{world.name[0]}</div>
        <div><b>{world.name}</b><div className="small muted">{world.tagline}</div></div>
      </div>
      <div className="section-label">Campaigns</div>
      {campaigns.map((campaign) => (
        <div key={campaign.id} className={`list-card ${campaign.status === 'active' ? 'active' : ''}`}>
          <div className="avatar" style={{ ['--hue' as string]: 18 }}>{campaign.name[0]}</div>
          <div><b>{campaign.name}</b><div className="small muted">{campaign.status}</div></div>
        </div>
      ))}
      <div className="section-label">Personas</div>
      {personas.map((persona) => (
        <div key={persona.id} className="list-card">
          <button className="avatar" style={{ border: 0, padding: 0 }} onClick={() => setSelectedSheetOwner(persona.id)} title="5e Sheet"><Avatar src={persona.portrait} name={persona.name} hue={persona.avatarHue} position={persona.avatarPosition} /></button>
          <div style={{ flex: 1 }}>
            <b style={namePaintStyle(persona.colors?.nameColor)}>{persona.name}</b>
            <div className="small muted clamp-1">{clampPlainLine(castTagline(persona))}</div>
          </div>
          <button className="chip" onClick={() => openCardEditor('persona', persona.id)}>Edit</button>
        </div>
      ))}
      <div className="section-label">Cast · tap to cue</div>
      {characters.map((character) => (
        <div
          key={character.id}
          className={`list-card ${activeSpeakerId === character.id ? 'active' : ''}`}
          onClick={() => cueSpeaker(character.id)}
        >
          <button className="avatar" style={{ border: 0, padding: 0 }} onClick={(e) => { e.stopPropagation(); setSelectedSheetOwner(character.id) }} title="5e Sheet"><Avatar src={character.portrait} name={character.name} hue={character.avatarHue} position={character.avatarPosition} /></button>
          <div style={{ flex: 1 }}>
            <b style={namePaintStyle(character.colors?.nameColor)}>{character.name}</b>
            <div className="small muted clamp-1">{clampPlainLine(castTagline(character))}</div>
          </div>
          <button className="chip" onClick={(e) => { e.stopPropagation(); openCardEditor('character', character.id) }}>Edit</button>
          <input
            type="checkbox"
            checked={character.inScene}
            onChange={(e) => {
              e.stopPropagation()
              updateCharacter(character.id, { inScene: e.target.checked })
            }}
            onClick={(e) => e.stopPropagation()}
            title="In scene"
          />
        </div>
      ))}
    </>
  )
}

function BiblePanel() {
  const cards = useAppStore((s) => s.cards)
  const updateCard = useAppStore((s) => s.updateCard)
  const addCard = useAppStore((s) => s.addCard)
  const characters = useAppStore((s) => s.characters)
  const [openId, setOpenId] = useState<string | null>(cards[0]?.id ?? null)
  const open = cards.find((c) => c.id === openId) ?? null

  return (
    <>
      <div className="toolbar" style={{ marginTop: 10 }}>
        <button className="chip" onClick={() => addCard({
          id: crypto.randomUUID(), kind: 'lore', title: 'New lore card', body: '', keywords: [], state: 'smart', secrets: [], knownBy: [],
        })}><Plus size={14} /> Card</button>
      </div>
      {cards.map((card) => (
        <button key={card.id} className={`list-card ${openId === card.id ? 'active' : ''}`} onClick={() => setOpenId(card.id)}>
          <div>
            <b>{card.title}</b>
            <div className="small muted">{card.kind} · {card.state}</div>
          </div>
        </button>
      ))}
      {open && <CardEditor card={open} characters={characters} onChange={(patch) => updateCard(open.id, patch)} />}
    </>
  )
}

function CardEditor({ card, characters, onChange }: { card: StoryCard; characters: Character[]; onChange: (patch: Partial<StoryCard>) => void }) {
  return (
    <div className="widget" style={{ marginTop: 10 }}>
      <input className="search" value={card.title} onChange={(e) => onChange({ title: e.target.value })} />
      <div className="pill-row" style={{ margin: '8px 0' }}>
        {(['pinned', 'smart', 'archived'] as const).map((state) => (
          <button key={state} className={`chip ${card.state === state ? 'active' : ''}`} onClick={() => onChange({ state })}>{state}</button>
        ))}
      </div>
      <textarea className="search" rows={5} value={card.body} onChange={(e) => onChange({ body: e.target.value })} />
      <div className="section-label">Who knows what</div>
      {characters.map((character) => (
        <label key={character.id} className="small" style={{ display: 'flex', gap: 6, marginBottom: 4 }}>
          <input
            type="checkbox"
            checked={card.knownBy.includes(character.id) || card.knownBy.length === 0}
            onChange={(e) => {
              const knownBy = e.target.checked
                ? Array.from(new Set([...card.knownBy, character.id]))
                : card.knownBy.filter((id) => id !== character.id)
              onChange({ knownBy })
            }}
          />
          {character.name}
        </label>
      ))}
      {card.secrets.map((secret) => (
        <div key={secret.id} className="small muted" style={{ marginTop: 6 }}>Secret: {secret.text}</div>
      ))}
    </div>
  )
}

function WorldPanel() {
  const worlds = useAppStore((s) => s.worlds)
  const setModal = useAppStore((s) => s.setModal)
  const exportActivePack = useAppStore((s) => s.exportActivePack)
  return (
    <>
      <div className="section-label">World Packs</div>
      {worlds.map((world) => (
        <div key={world.id} className="list-card">
          <div><b>{world.name}</b><div className="small muted">{world.ruleset} · {world.gmStyle}</div></div>
        </div>
      ))}
      <div className="toolbar">
        <button className="chip" onClick={() => setModal('packs')}>Hub</button>
        <button className="chip" onClick={() => downloadJson('eldoria.vqpack.json', exportActivePack())}><Download size={14} /> Export</button>
        <button className="chip" onClick={() => setModal('homebrew')}>Homebrew</button>
        <button className="chip" onClick={() => setModal('compendium')}>SRD</button>
      </div>
    </>
  )
}

function Stage() {
  const studioView = useAppStore((s) => s.studioView)
  const viewMode = useAppStore((s) => s.viewMode)
  const leftTab = useAppStore((s) => s.layout.leftTab)
  const editingLorebookId = useAppStore((s) => s.editingLorebookId)
  if (studioView === 'library') return <LibraryView />
  if (editingLorebookId) return <LorebookEditor bookId={editingLorebookId} />
  if (leftTab === 'presets') {
    return (
      <div className="preset-stage">
        <div className="stage-head">
          <h1>Chat Prompt Presets</h1>
          <p>— MARINARA SECTIONS, VARIABLES, AND THREE CHAT MODES —</p>
        </div>
        <ChatPresetsPanel />
      </div>
    )
  }
  if (viewMode === 'visual') return <VisualStage />
  if (viewMode === 'messenger') return <MessengerStage />
  return <NovelStage />
}

function useStickToBottom(dep: number) {
  const ref = useRef<HTMLDivElement>(null)
  const previous = useRef(dep)
  useEffect(() => {
    const node = ref.current
    if (node && dep > previous.current) node.scrollTop = node.scrollHeight
    previous.current = dep
  }, [dep])
  return ref
}

function MessageImage({ message }: { message: { imageUrl?: string; swipes?: Array<{ imageUrl?: string }>; activeSwipeIndex?: number } }) {
  const visible = displayMessage(message as never)
  const url = visible.imageUrl
  if (!url) return null
  return <ZoomableImage className="chat-image" src={url} alt="Generated illustration" title="Generated illustration" prompt={visible.imagePrompt} negative={visible.imageNegative} />
}

function SearchSources({ messageId }: { messageId: string }) {
  const message = useAppStore((s) => s.messages.find((item) => item.id === messageId))
  const [open, setOpen] = useState(false)
  const sources = message?.searchSources ?? []
  if (!sources.length) return null
  return (
    <div className="sources-pill-wrap">
      <button className="chip sources-pill" onClick={() => setOpen((value) => !value)}>Sources ({sources.length})</button>
      {open && (
        <div className="sources-list">
          {sources.map((source) => (
            <a key={source.url} href={source.url} target="_blank" rel="noreferrer" className="source-row">
              <b>{source.title}</b>
              <div className="small muted">{source.domain || source.source}</div>
              <div className="small">{source.snippet}</div>
            </a>
          ))}
        </div>
      )}
    </div>
  )
}

function SwipeControls({ messageId }: { messageId: string }) {
  const message = useAppStore((s) => s.messages.find((item) => item.id === messageId))
  const swipeMessage = useAppStore((s) => s.swipeMessage)
  const setMessageSwipe = useAppStore((s) => s.setMessageSwipe)
  const createMessageSwipe = useAppStore((s) => s.createMessageSwipe)
  const copySwipeImage = useAppStore((s) => s.copySwipeImage)
  const deleteMessageSwipe = useAppStore((s) => s.deleteMessageSwipe)
  const [picker, setPicker] = useState(false)
  if (!message || message.role === 'user' || message.role === 'system') return null
  const visible = displayMessage(message)
  const count = visible.swipes?.length ?? 1
  const index = visible.activeSwipeIndex ?? 0
  const greetings = visible.swipes?.map((swipe) => swipe.content) ?? [visible.content]
  return (
    <div className="toolbar swipe-controls">
      <button className="chip" disabled={index <= 0} onClick={() => swipeMessage(messageId, -1)}>‹</button>
      <button className="chip" onClick={() => setPicker(true)}>{index + 1} / {count}</button>
      <button className="chip" disabled={index >= count - 1} onClick={() => swipeMessage(messageId, 1)}>›</button>
      {canDeleteSwipe(visible) && (
        <button className="chip" data-testid="delete-swipe" title="Delete swipe" onClick={() => {
          if (window.confirm(visible.greeting ? 'Hide this greeting swipe in this chat? The card greeting stays.' : 'Delete this swipe?')) deleteMessageSwipe(messageId)
        }}><Trash2 size={14} /></button>
      )}
      <button className="chip" onClick={() => void createMessageSwipe(messageId)}>+ Swipe</button>
      {picker && (
        <GreetingPicker
          greetings={greetings}
          activeIndex={index}
          onPick={(next) => { setMessageSwipe(messageId, next); setPicker(false) }}
          onClose={() => setPicker(false)}
        />
      )}
      {visible.imageUrl && count > 1 && (
        <select className="chip" defaultValue="" onChange={(e) => { if (e.target.value) copySwipeImage(messageId, Number(e.target.value)); e.target.value = '' }}>
          <option value="">Copy image to another swipe</option>
          {visible.swipes?.map((swipe, swipeIndex) => swipeIndex === index ? null : <option key={swipe.id} value={swipeIndex}>Swipe {swipeIndex + 1}</option>)}
        </select>
      )}
    </div>
  )
}

function MessageActions({ messageId }: { messageId: string }) {
  const message = useAppStore((s) => s.messages.find((item) => item.id === messageId))
  const openImageDraft = useAppStore((s) => s.openImageDraft)
  const runIllustrator = useAppStore((s) => s.runIllustrator)
  if (!message) return null
  const visible = displayMessage(message)
  return (
    <div className="toolbar message-actions">
      <SwipeControls messageId={messageId} />
      <button className="chip" data-testid={`illustrate-message-${messageId}`} onClick={() => void runIllustrator({ trigger: 'manual', messageId })}><ImageIcon size={14} /> Illustrate</button>
      <button className="chip" onClick={() => useAppStore.getState().branchFromMessage(messageId)}>Branch</button>
      <button className="chip" onClick={() => openImageDraft(draftPromptForMessage(visible, 'message'))}><ImageIcon size={14} /> Edit image prompt</button>
      <button className="chip" onClick={() => openImageDraft(draftPromptForMessage(visible, 'backdrop'))}>Set VN backdrop</button>
      <button className="chip" onClick={() => openImageDraft(draftPromptForMessage(visible, 'portrait'))}>Set VN portrait</button>
    </div>
  )
}

function NovelStage() {
  const chats = useAppStore((s) => s.chats)
  const activeChatId = useAppStore((s) => s.activeChatId)
  const chat = chats.find((item) => item.id === activeChatId)
  const messages = useAppStore((s) => s.messages)
  const streamRef = useStickToBottom(messages.length)
  return (
    <>
      <div className="stage-head">
        <h1>{chat?.title ?? 'Novel'}</h1>
        <p>— {chatModeLabel(chat?.mode ?? 'novel')} —</p>
      </div>
      <div className="stream" ref={streamRef}>
        {messages.map((message) => (
          <article key={message.id} className={`story-beat ${message.role}`}>
            <MessageSpeaker messageSpeakerId={message.speakerId} speakerName={message.speakerName} role={message.role} />
            <StyledMessage speakerId={message.speakerId} content={displayMessage(message).content} player={message.role === 'user'} />
            <MessageImage message={message} />
            <SearchSources messageId={message.id} />
            {message.roll && <RollCard messageId={message.id} />}
            <MessageActions messageId={message.id} />
          </article>
        ))}
      </div>
      <CyoaChoices />
      <LorekeeperReview />
      <DiceCheckPrompt />
      <Composer placeholder="Continue the story…" />
    </>
  )
}

function VisualStage() {
  const messages = useAppStore((s) => s.messages)
  const characters = useAppStore((s) => s.characters)
  const chats = useAppStore((s) => s.chats)
  const activeChatId = useAppStore((s) => s.activeChatId)
  const activeSpeakerId = useAppStore((s) => s.activeSpeakerId)
  const chat = chats.find((item) => item.id === activeChatId)
  const last = [...messages].reverse().find((m) => m.role === 'assistant' || m.role === 'gm') ?? messages[messages.length - 1]
  const speaker = characters.find((c) => c.id === (last?.speakerId ?? activeSpeakerId)) ?? characters[1]
  const backdrop = chat?.sceneBackdrop?.startsWith('data:') || chat?.sceneBackdrop?.startsWith('blob:') || chat?.sceneBackdrop?.includes('/api/library')
    ? chat.sceneBackdrop
    : undefined
  return (
    <div className="visual-stage" style={backdrop ? { backgroundImage: `url(${backdrop})`, backgroundSize: 'cover' } : undefined}>
      {backdrop && <ZoomableImage className="vn-backdrop-hit" src={backdrop} alt="Scene backdrop" title="Scene backdrop" />}
      {!backdrop && <div className="moon-city" />}
      <div className="portrait-frame" style={{ ['--hue' as string]: speaker?.avatarHue ?? 260 }}>
        {chat?.portraitUrl || speaker?.portrait ? <ZoomableImage src={chat?.portraitUrl || speaker?.portrait || ''} alt="" title={speaker?.name ?? 'Portrait'} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: avatarPositionCss(speaker?.avatarPosition), borderRadius: 24 }} /> : (
          <div style={{ textAlign: 'center' }}>
            <Avatar src={speaker?.portrait} name={speaker?.name ?? '?'} hue={speaker?.avatarHue ?? 260} position={speaker?.avatarPosition} size={84} />
            <b style={namePaintStyle(speaker?.colors?.nameColor)}>{speaker?.name}</b>
          </div>
        )}
      </div>
      <div className="dialogue-box">
        <div className="small" style={{ letterSpacing: '0.14em', ...namePaintStyle(speaker?.colors?.nameColor) }}>{(speaker?.name ?? 'NARRATOR').toUpperCase()}</div>
        <div className="small muted clamp-1">{speaker ? clampPlainLine(realCardTitle(speaker) || castTagline(speaker)) : ''}</div>
        <StyledMessage speakerId={speaker?.id} content={last ? displayMessage(last).content : ''} />
        {last && <SearchSources messageId={last.id} />}
        {last && <MessageActions messageId={last.id} />}
        <CyoaChoices />
      <LorekeeperReview />
      <DiceCheckPrompt />
        <div className="vn-composer-pin">
          <Composer placeholder={`Reply to ${speaker?.name ?? 'the scene'}…`} compact />
        </div>
      </div>
      {last && displayMessage(last).imageUrl && (
        <aside className="vn-image-panel" data-testid="vn-image-panel">
          <MessageImage message={last} />
        </aside>
      )}
    </div>
  )
}

function MessengerStage() {
  const messages = useAppStore((s) => s.messages)
  const streamRef = useStickToBottom(messages.length)
  return (
    <>
      <div className="stream messenger" ref={streamRef}>
        {messages.map((message) => (
          <div key={message.id} className={`bubble ${message.role === 'user' ? 'user' : ''}`}>
            <div className="toolbar">
              <MessageSpeaker messageSpeakerId={message.speakerId} speakerName={message.speakerName} role={message.role} />
              <div className="small muted">{new Date(message.createdAt).toLocaleTimeString()}</div>
            </div>
            <StyledMessage speakerId={message.speakerId} content={displayMessage(message).content} player={message.role === 'user'} />
            <MessageImage message={message} />
            <SearchSources messageId={message.id} />
            {message.roll && <RollCard messageId={message.id} />}
            <MessageActions messageId={message.id} />
          </div>
        ))}
      </div>
      <CyoaChoices />
      <LorekeeperReview />
      <DiceCheckPrompt />
      <Composer placeholder="Send a message…" />
    </>
  )
}

function CombatBar() {
  const combat = useAppStore((s) => s.combat)
  const nextTurn = useAppStore((s) => s.nextTurn)
  return (
    <div className="combat-bar">
      <div className="small muted" style={{ alignSelf: 'center' }}>Round {combat.round}</div>
      {combat.order.map((entry, index) => (
        <div key={entry.id} className={`turn ${index === combat.turnIndex ? 'active' : ''}`}>
          <CombatAvatar entry={entry} />
          <div className="small">{entry.name}</div>
          <div className="small muted">{entry.initiative}</div>
        </div>
      ))}
      <button className="chip next-turn" onClick={nextTurn}>Next turn</button>
    </div>
  )
}

function Composer({ placeholder, compact }: { placeholder: string; compact?: boolean }) {
  const composer = useAppStore((s) => s.composer)
  const setComposer = useAppStore((s) => s.setComposer)
  const sendMessage = useAppStore((s) => s.sendMessage)
  const continueStory = useAppStore((s) => s.continueStory)
  const busy = useAppStore((s) => s.busy)
  const rollExpression = useAppStore((s) => s.rollExpression)
  const attackTarget = useAppStore((s) => s.attackTarget)
  const combat = useAppStore((s) => s.combat)
  const setOoc = useAppStore((s) => s.setOoc)
  const openImageDraft = useAppStore((s) => s.openImageDraft)
  const runManualSearch = useAppStore((s) => s.runManualSearch)
  const setModal = useAppStore((s) => s.setModal)
  const chats = useAppStore((s) => s.chats)
  const activeChatId = useAppStore((s) => s.activeChatId)
  const setChatWebSearch = useAppStore((s) => s.setChatWebSearch)
  const chat = chats.find((item) => item.id === activeChatId)

  return (
    <div className="composer" style={compact ? { margin: '10px 0 0', background: 'transparent', border: 0, padding: 0 } : undefined}>
      {!compact && (
        <textarea
          value={composer}
          placeholder={placeholder}
          onChange={(e) => setComposer(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              void sendMessage()
            }
          }}
        />
      )}
      {compact && (
        <input className="search" value={composer} placeholder={placeholder} onChange={(e) => setComposer(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void sendMessage()} />
      )}
      <div className="toolbar" style={{ marginTop: 8 }}>
        <button className="chip" onClick={() => rollExpression('1d20', 'd20')}><Dices size={14} /> Roll</button>
        <ModelMenu />
        <button className="chip" onClick={() => void continueStory()} disabled={busy}><Sparkles size={14} /> AI Continue</button>
        <button className="chip" onClick={() => openImageDraft(draftPromptForComposer())}><ImageIcon size={14} /> Generate Scene / Image</button>
        <button className="chip" data-testid="open-gallery" onClick={() => setModal('gallery')}><ImageIcon size={14} /> Gallery</button>
        <button className="chip" data-testid="composer-illustrate" onClick={() => void useAppStore.getState().runIllustrator({ trigger: 'manual' })}><ImageIcon size={14} /> Illustrate</button>
        <button className="chip" onClick={() => void runManualSearch()} disabled={busy}><Search size={14} /> Search</button>
        <button className={`chip ${chat?.webSearchEnabled ? 'active' : ''}`} onClick={() => setChatWebSearch(!chat?.webSearchEnabled)}>Web Search</button>
        <button className="chip" onClick={() => setModal('chat-settings')}>Chat Settings</button>
        <button className="chip" onClick={attackTarget}><Swords size={14} /> Attack</button>
        <button className={`chip ${combat.oocWhisper ? 'active' : ''}`} onClick={() => setOoc(!combat.oocWhisper)}>OOC Whisper</button>
        <button className="violet-btn" style={{ marginLeft: 'auto' }} onClick={() => void sendMessage()} disabled={busy}><Send size={14} /> Send</button>
      </div>
    </div>
  )
}

function RollCard({ messageId }: { messageId: string }) {
  const message = useAppStore((s) => s.messages.find((m) => m.id === messageId))
  const roll = message?.roll
  if (!roll) return null
  return (
    <div className="roll-card">
      <div className="die">{roll.natural ?? roll.total}</div>
      <div>
        <b>{roll.label ?? roll.expression}</b>
        <div className="small muted">{roll.detail}</div>
        {roll.critical && <div className="small" style={{ color: 'var(--gold)' }}>Critical hit</div>}
        {roll.fumble && <div className="small" style={{ color: 'var(--danger)' }}>Fumble</div>}
      </div>
    </div>
  )
}

function RightDock({ hidden }: { hidden?: boolean }) {
  const layout = useAppStore((s) => s.layout)
  const setRightTab = useAppStore((s) => s.setRightTab)
  return (
    <aside className={`dock right ${hidden ? 'collapsed' : ''}`}>
      <AgentProgress />
      <div className="pill-row">
        <button className={`chip ${layout.rightTab === 'sheet' ? 'active' : ''}`} onClick={() => setRightTab('sheet')}>5e Sheet</button>
        <button className={`chip ${layout.rightTab === 'combat' ? 'active' : ''}`} onClick={() => setRightTab('combat')}>Dice</button>
        <button className={`chip ${layout.rightTab === 'director' ? 'active' : ''}`} onClick={() => setRightTab('director')}>Director</button>
        <button className={`chip ${layout.rightTab === 'dials' ? 'active' : ''}`} onClick={() => setRightTab('dials')}>Dials</button>
        <button className={`chip ${layout.rightTab === 'quests' ? 'active' : ''}`} onClick={() => setRightTab('quests')}>Quests</button>
        <button className={`chip ${layout.rightTab === 'relationships' ? 'active' : ''}`} onClick={() => setRightTab('relationships')}>Relationships</button>
        <button className={`chip ${layout.rightTab === 'state' ? 'active' : ''}`} onClick={() => setRightTab('state')}>State</button>
        <button className={`chip ${layout.rightTab === 'map' ? 'active' : ''}`} onClick={() => setRightTab('map')}>Map</button>
        <button className={`chip ${layout.rightTab === 'summary' ? 'active' : ''}`} onClick={() => setRightTab('summary')}>Summary</button>
        <button className={`chip ${layout.rightTab === 'context' ? 'active' : ''}`} onClick={() => setRightTab('context')}>Context</button>
        <button className={`chip ${layout.rightTab === 'rolls' ? 'active' : ''}`} onClick={() => setRightTab('rolls')}>Rolls</button>
      </div>
      {layout.rightTab === 'sheet' && <SheetPanel />}
      {layout.rightTab === 'combat' && <DicePanel />}
      {layout.rightTab === 'director' && <DirectorPanel />}
      {layout.rightTab === 'dials' && <DialsPanel />}
      {['quests', 'relationships', 'state', 'map', 'summary', 'context', 'rolls'].includes(layout.rightTab) && <TrackerDock tab={layout.rightTab as 'quests' | 'relationships' | 'state' | 'map' | 'summary' | 'context' | 'rolls'} />}
    </aside>
  )
}

function SheetPanel() {
  const chats = useAppStore((s) => s.chats)
  const activeChatId = useAppStore((s) => s.activeChatId)
  const personas = useAppStore((s) => s.personas)
  const characters = useAppStore((s) => s.characters)
  const selectedSheetOwnerId = useAppStore((s) => s.selectedSheetOwnerId)
  const setSelectedSheetOwner = useAppStore((s) => s.setSelectedSheetOwner)
  const updateSheet = useAppStore((s) => s.updateSheet)
  const chat = chats.find((item) => item.id === activeChatId)
  const persona = personas.find((item) => item.id === chat?.personaId)
  const cast = characters.filter((character) => chat?.characterIds.includes(character.id))
  const sheet = chat?.sheets[selectedSheetOwnerId] ?? (persona ? chat?.sheets[persona.id] : undefined) ?? Object.values(chat?.sheets ?? {})[0]

  return (
    <>
      <div className="section-label">5e Sheet</div>
      <div className="participant-bar">
        {persona && (
          <button className={`chip ${selectedSheetOwnerId === persona.id ? 'active' : ''}`} onClick={() => setSelectedSheetOwner(persona.id)}>
            {persona.name} · Persona
          </button>
        )}
        {cast.map((character) => (
          <button key={character.id} className={`chip ${selectedSheetOwnerId === character.id ? 'active' : ''}`} onClick={() => setSelectedSheetOwner(character.id)}>
            {character.name.split(' ')[0]}
          </button>
        ))}
      </div>
      {sheet ? (
        <div className="widget">
          <button className="chip" onClick={() => useAppStore.getState().setSheetDock(true)}>Open sheet dock</button>
          <FiveESheetEditor sheet={sheet} liveRolls layout="game" onChange={(next) => updateSheet(sheet.ownerId, next)} />
        </div>
      ) : (
        <div className="widget small muted">This chat uses a story-light ruleset. Create a D&D 5e chat to copy starting sheets, or pick a participant after switching rulesets.</div>
      )}
      <PinnedBible />
    </>
  )
}

function PinnedBible() {
  const cards = useAppStore((s) => s.cards)
  const pinned = cards.filter((c) => c.state === 'pinned')
  return (
    <>
      <div className="section-label">Story Bible · Pinned</div>
      {pinned.map((card) => (
        <div key={card.id} className="bible-card" style={{ marginBottom: 8 }}>
          <b>{card.title}</b>
          <div className="small muted">{card.body}</div>
        </div>
      ))}
    </>
  )
}

function DicePanel() {
  const rollExpression = useAppStore((s) => s.rollExpression)
  const combat = useAppStore((s) => s.combat)
  const [expr, setExpr] = useState('1d20+2')
  return (
    <>
      <div className="section-label">Honest Dice Roller</div>
      <div className="widget">
        <input className="search" value={expr} onChange={(e) => setExpr(e.target.value)} />
        <div className="toolbar" style={{ marginTop: 8 }}>
          {['1d20', '1d20+5', '2d6+3', '1d20 adv', '1d20 dis', '4d6kh3'].map((item) => (
            <button key={item} className="chip" onClick={() => rollExpression(item)}>{item}</button>
          ))}
        </div>
        <button className="gold-btn" style={{ marginTop: 10 }} onClick={() => rollExpression(expr)}>Roll {expr}</button>
      </div>
      <div className="section-label">Combat tracker</div>
      <div className="widget" data-testid="combat-tracker">
        <div className="small muted">Round {combat.round} · turn {combat.turnIndex + 1}</div>
        {combat.order.map((entry, index) => (
          <div key={entry.id} className={`list-card ${index === combat.turnIndex ? 'active' : ''}`}>
            <div>
              <b>{entry.name}</b>
              <div className="small muted">Init {entry.initiative} · {entry.hp}/{entry.maxHp} HP · AC {entry.ac}</div>
              <div className="small muted">{entry.conditions.join(', ') || 'No conditions'}</div>
            </div>
          </div>
        ))}
      </div>
    </>
  )
}

function DirectorPanel() {
  const autoDirector = useAppStore((s) => s.autoDirector)
  const setAutoDirector = useAppStore((s) => s.setAutoDirector)
  const characters = useAppStore((s) => s.characters).filter((c) => c.inScene)
  const cueSpeaker = useAppStore((s) => s.cueSpeaker)
  const activeSpeakerId = useAppStore((s) => s.activeSpeakerId)
  const worlds = useAppStore((s) => s.worlds)
  return (
    <>
      <div className="section-label">Scene Director</div>
      <label className="small"><input type="checkbox" checked={autoDirector} onChange={(e) => setAutoDirector(e.target.checked)} /> Auto-Director</label>
      <div className="pill-row" style={{ marginTop: 8 }}>
        {characters.map((character) => (
          <button key={character.id} className={`chip ${activeSpeakerId === character.id ? 'active' : ''}`} onClick={() => cueSpeaker(character.id)}>
            {character.name.split(' ')[0]}
          </button>
        ))}
      </div>
      <div className="section-label">GM Style</div>
      <div className="widget small">Current world style: {worlds[0].gmStyle}. Change it in Settings.</div>
    </>
  )
}

function DialsPanel() {
  const dials = useAppStore((s) => s.dials)
  const setModal = useAppStore((s) => s.setModal)
  const persist = useAppStore((s) => s.persist)
  const labels: Array<[keyof typeof dials, string]> = [
    ['pacing', 'Pacing'],
    ['prose', 'Prose Richness'],
    ['gmStrictness', 'GM Strictness'],
    ['drama', 'Drama / Intensity'],
    ['replyLength', 'Reply Length'],
    ['narrationVsDialogue', 'Narration vs Dialogue'],
  ]
  return (
    <>
      <div className="section-label">AI Behavior Dials</div>
      {labels.map(([key, label]) => (
        <label key={key} className="field">
          <span className="small">{label} · {String(dials[key])}</span>
          <input
            className="slider"
            type="range"
            min={0}
            max={100}
            value={Number(dials[key])}
            onChange={(e) => {
              useAppStore.setState({ dials: { ...dials, [key]: Number(e.target.value) } })
              void persist()
            }}
          />
        </label>
      ))}
      <label className="field">
        <span className="small">Content Boundary</span>
        <select
          value={dials.contentBoundary}
          onChange={(e) => {
            useAppStore.setState({ dials: { ...dials, contentBoundary: e.target.value as typeof dials.contentBoundary } })
            void persist()
          }}
        >
          <option value="safe">Safe</option>
          <option value="standard">Standard</option>
          <option value="mature">Mature</option>
          <option value="unfiltered">Unfiltered</option>
        </select>
      </label>
      <button className="chip" onClick={() => setModal('power')}>Power-User Drawer</button>
    </>
  )
}

function Modals() {
  const modal = useAppStore((s) => s.modal)
  const setModal = useAppStore((s) => s.setModal)
  const fullView = useAppStore((s) => s.compendiumFullView)
  useEffect(() => {
    if (!modal) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setModal(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [modal, setModal])
  if (!modal) return null
  const wide = modal === 'connectors' || modal === 'compendium' || modal === 'card'
  return (
    <div className="modal-backdrop" onClick={() => setModal(null)}>
      <div className={`modal ${wide ? 'wide' : ''} ${modal === 'compendium' && fullView ? 'full-view' : ''}`} onClick={(e) => e.stopPropagation()}>
        <div className="toolbar" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
          <b style={{ fontFamily: 'var(--display)' }}>{modalTitle(modal)}</b>
          <button className="icon-btn" onClick={() => setModal(null)}><X size={16} /></button>
        </div>
        {modal === 'connectors' && <ConnectorsModal />}
        {modal === 'import' && <ImportModal />}
        {modal === 'packs' && <PacksModal />}
        {modal === 'homebrew' && <HomebrewModal />}
        {modal === 'compendium' && <CompendiumModal />}
        {modal === 'settings' && <SettingsModal />}
        {modal === 'search' && <SearchModal />}
        {modal === 'power' && <PowerModal />}
        {modal === 'new-chat' && <CreateChatModal />}
        {modal === 'card' && null}
        {modal === 'image' && <ImageGenModal />}
        {modal === 'chat-settings' && <ChatSettingsModal />}
        {modal === 'gallery' && <ChatGalleryModal />}
        {modal === 'illustrator-review' && <IllustratorReviewModal />}
      </div>
    </div>
  )
}

function modalTitle(modal: string) {
  return {
    connectors: 'Universal AI Connector Hub',
    import: 'Import Cards',
    packs: 'World Packs Hub',
    homebrew: 'Custom Homebrew Creator',
    compendium: 'SRD 5.2.1 Compendium',
    settings: 'Studio Settings',
    search: 'Web Search & Pack Loader',
    power: 'Power-User Drawer',
    'new-chat': 'Create New Chat',
    card: 'Character & Persona Card',
    image: 'Generate Image',
    'chat-settings': 'Chat Settings',
    gallery: 'Gallery',
    'illustrator-review': 'Review Image Prompt',
  }[modal] ?? 'Studio'
}

function ImportModal() {
  const importQueue = useAppStore((s) => s.importQueue)
  const setImportQueue = useAppStore((s) => s.setImportQueue)
  const applyImportedCards = useAppStore((s) => s.applyImportedCards)
  const [error, setError] = useState<string | null>(null)

  async function ingest(files: FileList | File[]) {
    const parsed: ParsedCard[] = []
    for (const file of Array.from(files)) {
      const bytes = new Uint8Array(await file.arrayBuffer())
      parsed.push(parseCardFile(bytes, file.name))
    }
    setImportQueue(parsed)
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    void ingest(event.dataTransfer.files).catch((err: unknown) => setError(err instanceof Error ? err.message : 'Import failed'))
  }

  return (
    <>
      <div className="dropzone" onDragOver={(e) => e.preventDefault()} onDrop={onDrop}>
        Drop Marinara, Character Card V2/V3 PNG or JSON, or persona files here.
        <div style={{ marginTop: 10 }}>
          <label className="chip">Choose card files
            <input type="file" multiple accept=".json,.png,.marinara" hidden onChange={(e) => e.target.files && void ingest(e.target.files).catch((err: unknown) => setError(err instanceof Error ? err.message : 'Import failed'))} />
          </label>
        </div>
      </div>
      {error && <p style={{ color: 'var(--danger)' }}>{error}</p>}
      {importQueue.map((card, index) => (
        <div key={`${card.name}-${index}`} className="widget" style={{ marginTop: 10 }}>
          <b>{card.name}</b> <span className="small muted">{card.format} · {card.kind}</span>
          <div className="small">Mapped fields</div>
          {card.mapping.map((field) => (
            <div key={field.source} className="small muted">{field.source} → {field.target}</div>
          ))}
          {card.warnings.map((warning) => <div key={warning} className="small">{warning}</div>)}
          <textarea
            className="search"
            rows={3}
            value={card.fields.description ?? ''}
            onChange={(e) => {
              const next = importQueue.map((item, i) => i === index ? { ...item, fields: { ...item.fields, description: e.target.value } } : item)
              setImportQueue(next)
            }}
          />
        </div>
      ))}
      {importQueue.length > 0 && <button className="gold-btn" style={{ marginTop: 12 }} onClick={() => applyImportedCards(importQueue)}>Import {importQueue.length} card(s)</button>}
    </>
  )
}

function PacksModal() {
  const exportActivePack = useAppStore((s) => s.exportActivePack)
  const importPack = useAppStore((s) => s.importPack)
  const worlds = useAppStore((s) => s.worlds)
  return (
    <>
      {worlds.map((world) => <div key={world.id} className="list-card"><b>{world.name}</b><span className="muted small">{world.tagline}</span></div>)}
      <div className="toolbar">
        <button className="gold-btn" onClick={() => downloadJson('vespera-world.vqpack.json', exportActivePack())}>Export .vqpack.json</button>
        <label className="chip">Import pack
          <input type="file" accept=".json" hidden onChange={async (e) => {
            const file = e.target.files?.[0]
            if (!file) return
            importPack(parseWorldPack(JSON.parse(await file.text())))
          }} />
        </label>
      </div>
    </>
  )
}

function HomebrewModal() {
  const addHomebrew = useAppStore((s) => s.addHomebrew)
  const homebrew = useAppStore((s) => s.homebrew)
  const worldId = useAppStore((s) => s.activeWorldId)
  const [kind, setKind] = useState<'species' | 'class' | 'spell' | 'item' | 'monster'>('species')
  const [name, setName] = useState('')
  const [body, setBody] = useState('')
  return (
    <>
      <div className="grid-2">
        <label className="field">Kind
          <select value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>
            <option value="species">Species / Race</option>
            <option value="class">Class</option>
            <option value="spell">Spell</option>
            <option value="item">Item</option>
            <option value="monster">Monster</option>
          </select>
        </label>
        <label className="field">Name<input value={name} onChange={(e) => setName(e.target.value)} /></label>
      </div>
      <label className="field">Details<textarea rows={5} value={body} onChange={(e) => setBody(e.target.value)} /></label>
      <button className="gold-btn" onClick={() => {
        if (!name.trim()) return
        addHomebrew({ id: crypto.randomUUID(), kind, name, body, worldId })
        setName(''); setBody('')
      }}>Save to world</button>
      {homebrew.map((entry) => <div key={entry.id} className="list-card"><b>{entry.name}</b><span className="small muted">{entry.kind}</span></div>)}
    </>
  )
}

function SettingsModal() {
  const worlds = useAppStore((s) => s.worlds)
  const presets = useAppStore((s) => s.presets)
  const savePreset = useAppStore((s) => s.savePreset)
  const applyPreset = useAppStore((s) => s.applyPreset)
  const importPresetJson = useAppStore((s) => s.importPresetJson)
  const resetSample = useAppStore((s) => s.resetSample)
  const [presetName, setPresetName] = useState('My layout')
  return (
    <>
      <div className="section-label">Ruleset presets</div>
      {RULESET_PRESETS.map((preset) => <div key={preset.id} className="list-card"><div><b>{preset.name}</b><div className="small muted">{preset.blurb}</div></div></div>)}
      <div className="section-label">GM Styles</div>
      <div className="small muted">Cinematic Storyteller, Gritty Tactician, Classic Tabletop Referee, Whimsical Bard. Active: {worlds[0].gmStyle}</div>
      <div className="section-label">Layout presets</div>
      <div className="toolbar">
        <input className="search" value={presetName} onChange={(e) => setPresetName(e.target.value)} />
        <button className="chip" onClick={() => savePreset(presetName)}>Save</button>
        <button className="chip" onClick={() => downloadJson('layout-presets.json', presets)}>Export</button>
        <label className="chip">Import
          <input type="file" hidden accept=".json" onChange={async (e) => {
            const file = e.target.files?.[0]
            if (file) importPresetJson(await file.text())
          }} />
        </label>
      </div>
      {presets.map((preset) => (
        <button key={preset.id} className="list-card" onClick={() => applyPreset(preset.id)}>{preset.name} · {preset.viewMode} · {preset.theme}</button>
      ))}
      <DemoModeSettings />
      <StudioLaunchSettings />
      <PlaySettings />
      <div className="section-label">Chat presets</div>
      <ChatPresetsPanel />
      <WebSearchSettingsPanel />
      <CompendiumSearchSettings />
      <button className="ghost" onClick={resetSample}>Restore sample campaign</button>
      <IllustratorGlobalSettings />
      <InstallSettings />
      <p className="small muted" style={{ marginTop: 16 }}>Vespera Quill v{APP_VERSION}</p>
    </>
  )
}

function ChatSettingsModal() {
  const chats = useAppStore((s) => s.chats)
  const activeChatId = useAppStore((s) => s.activeChatId)
  const chat = chats.find((item) => item.id === activeChatId)
  const presets = useAppStore((s) => s.chatPresets)
  const setChatPlayMode = useAppStore((s) => s.setChatPlayMode)
  const setChatPresetChoices = useAppStore((s) => s.setChatPresetChoices)
  const setChatWebSearch = useAppStore((s) => s.setChatWebSearch)
  const applyChatPreset = useAppStore((s) => s.applyChatPreset)
  const preset = resolveActivePreset({ presets, activeChatPresetId: useAppStore.getState().activeChatPresetId, chat, world: useAppStore.getState().worlds[0] })
  if (!chat) return <p>No active chat.</p>
  return (
    <>
      <div className="section-label">Chat mode</div>
      <div className="pill-row">
        {([['roleplay', 'Roleplay Mode'], ['conversation', 'Conversation Mode'], ['game', 'Game Mode']] as const).map(([id, label]) => (
          <button key={id} className={`chip ${ (chat.playMode ?? 'roleplay') === id ? 'active' : ''}`} onClick={() => setChatPlayMode(id)}>{label}</button>
        ))}
      </div>
      <label className="field">Preset
        <select value={chat.chatPresetId || preset?.id || ''} onChange={(e) => {
          applyChatPreset(e.target.value)
          const next = { ...chat, chatPresetId: e.target.value, updatedAt: Date.now() }
          useAppStore.setState({ chats: chats.map((item) => item.id === chat.id ? next : item) })
        }}>
          {presets.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>
      <label className="small"><input type="checkbox" checked={Boolean(chat.webSearchEnabled)} onChange={(e) => setChatWebSearch(e.target.checked)} /> Automatically search the web when a message needs live or factual info</label>
      <PresetVariablePickers preset={preset} values={chat.presetChoices ?? {}} onChange={setChatPresetChoices} />
      <IllustratorChatSettings />
      <ChatPlaySettings />
    </>
  )
}

function WebSearchSettingsPanel() {
  const settings = useAppStore((s) => s.webSearch)
  const setWebSearch = useAppStore((s) => s.setWebSearch)
  return (
    <>
      <div className="section-label">Web Search</div>
      <p className="small muted">Default search uses DuckDuckGo and Wikipedia through the local server. Optional API-key providers stay redacted in logs.</p>
      <label className="field">Provider
        <select value={settings?.provider ?? 'auto'} onChange={(e) => setWebSearch({ provider: e.target.value as typeof settings.provider })}>
          <option value="auto">Auto (DuckDuckGo + Wikipedia)</option>
          <option value="duckduckgo">DuckDuckGo</option>
          <option value="wikipedia">Wikipedia</option>
          <option value="tavily">Tavily</option>
          <option value="brave">Brave Search</option>
          <option value="searxng">SearXNG</option>
        </select>
      </label>
      <label className="field">Tavily API key<input type="password" value={settings?.tavilyKey ?? ''} onChange={(e) => setWebSearch({ tavilyKey: e.target.value })} /></label>
      <label className="field">Brave Search API key<input type="password" value={settings?.braveKey ?? ''} onChange={(e) => setWebSearch({ braveKey: e.target.value })} /></label>
      <label className="field">SearXNG base URL<input value={settings?.searxngUrl ?? ''} onChange={(e) => setWebSearch({ searxngUrl: e.target.value })} placeholder="https://searx.example" /></label>
    </>
  )
}

function CompendiumSearchSettings() {
  const settings = useAppStore((s) => s.compendiumSearch)
  const setCompendiumSearch = useAppStore((s) => s.setCompendiumSearch)
  return (
    <>
      <div className="section-label">Compendium web search</div>
      <label className="field">Search engine
        <select value={settings.engine} onChange={(e) => setCompendiumSearch({ engine: e.target.value as typeof settings.engine })}>
          <option value="google">Google</option>
          <option value="duckduckgo">DuckDuckGo</option>
          <option value="bing">Bing</option>
          <option value="brave">Brave</option>
          <option value="kagi">Kagi</option>
          <option value="custom">Custom</option>
        </select>
      </label>
      {settings.engine === 'custom' && (
        <label className="field">Custom search URL
          <input value={settings.customUrl} onChange={(e) => setCompendiumSearch({ customUrl: e.target.value })} placeholder="https://example.com/search?q={query}" />
        </label>
      )}
      <label className="field">Lil / Assistant webhook URL
        <input value={settings.lilWebhookUrl} onChange={(e) => setCompendiumSearch({ lilWebhookUrl: e.target.value })} placeholder="https://example.com/lil-prompt" />
      </label>
      <label className="check-row">
        <input type="checkbox" checked={settings.lilUseTextConnector} onChange={(e) => setCompendiumSearch({ lilUseTextConnector: e.target.checked })} />
        Use the active Text AI connector for Lil auto-roundtrip
      </label>
    </>
  )
}

function InstallSettings() {
  const [canInstall, setCanInstall] = useState(false)
  useEffect(() => subscribeInstallPrompt(setCanInstall), [])
  if (!canInstall) return <p className="small muted">Install App appears here when the browser offers a desktop install.</p>
  return <button className="gold-btn" onClick={() => void promptInstall()}>Install App</button>
}

function SearchModal() {
  const [query, setQuery] = useState('Ashen Gate lore')
  const [brave, setBrave] = useState('')
  const [tavily, setTavily] = useState('')
  const [url, setUrl] = useState('')
  const [results, setResults] = useState<{ title: string; url: string; snippet: string }[]>([])
  const [error, setError] = useState<string | null>(null)
  const importPack = useAppStore((s) => s.importPack)
  return (
    <>
      <div className="grid-2">
        <label className="field">Brave API key<input value={brave} onChange={(e) => setBrave(e.target.value)} /></label>
        <label className="field">Tavily API key<input value={tavily} onChange={(e) => setTavily(e.target.value)} /></label>
      </div>
      <div className="toolbar">
        <input className="search" value={query} onChange={(e) => setQuery(e.target.value)} />
        <button className="chip" onClick={() => {
          setError(null)
          void searchWeb(query, { brave, tavily }).then(setResults).catch((err: unknown) => setError(err instanceof Error ? err.message : 'Search failed'))
        }}>Search</button>
      </div>
      <div className="toolbar" style={{ marginTop: 8 }}>
        <input className="search" placeholder="Direct JSON or GitHub raw URL" value={url} onChange={(e) => setUrl(e.target.value)} />
        <button className="chip" onClick={() => {
          setError(null)
          void fetchPackUrl(url).then((raw) => importPack(parseWorldPack(raw))).catch((err: unknown) => setError(err instanceof Error ? err.message : 'Fetch failed'))
        }}>Load pack</button>
      </div>
      {error && <p style={{ color: 'var(--danger)' }}>{error}</p>}
      {results.map((result) => (
        <a key={result.url} className="list-card" href={result.url} target="_blank" rel="noreferrer">
          <div><b>{result.title}</b><div className="small muted">{result.snippet}</div></div>
        </a>
      ))}
    </>
  )
}

function PowerModal() {
  const powerUser = useAppStore((s) => s.powerUser)
  const persist = useAppStore((s) => s.persist)
  return (
    <>
      {([
        ['temperature', 'Temperature', 0, 2, 0.05],
        ['topP', 'Top-p', 0, 1, 0.01],
        ['maxTokens', 'Max tokens', 64, 4000, 1],
        ['contextBudget', 'Context budget', 1000, 32000, 100],
      ] as const).map(([key, label, min, max, step]) => (
        <label key={key} className="field">{label}
          <input type="number" min={min} max={max} step={step} value={powerUser[key]} onChange={(e) => {
            useAppStore.setState({ powerUser: { ...powerUser, [key]: Number(e.target.value) } })
            void persist()
          }} />
        </label>
      ))}
      <label className="field">System prompt override
        <textarea rows={5} value={powerUser.systemOverride} onChange={(e) => {
          useAppStore.setState({ powerUser: { ...powerUser, systemOverride: e.target.value } })
          void persist()
        }} />
      </label>
    </>
  )
}

function StudioLaunchSettings() {
  const settings = useAppStore((s) => s.appSettings)
  const setAppSettings = useAppStore((s) => s.setAppSettings)
  return (
    <>
      <div className="section-label">Launch</div>
      <label className="small"><input type="checkbox" checked={settings.openBrowserOnStart} onChange={(e) => setAppSettings({ openBrowserOnStart: e.target.checked })} /> Open the browser automatically when Vespera Quill starts</label>
    </>
  )
}

function EmbeddingModelField() {
  const settings = useAppStore((s) => s.appSettings)
  const setAppSettings = useAppStore((s) => s.setAppSettings)
  const connectors = useAppStore((s) => s.connectors)
  const [models, setModels] = useState<string[]>([])
  const [notice, setNotice] = useState('')

  useEffect(() => {
    if (settings.embeddingBackend !== 'provider') {
      setNotice('')
      return
    }
    const connector = connectors.find((item) => item.kind === 'text' && item.provider !== 'demo' && item.apiKey)
      ?? connectors.find((item) => item.kind === 'text' && item.baseUrl)
    if (!connector) {
      setNotice('Connect a text provider to list embedding models.')
      return
    }
    let cancelled = false
    void import('./lib/embeddings').then(async ({ probeEmbeddingModels }) => {
      const probe = await probeEmbeddingModels(connector)
      if (cancelled) return
      setModels(probe.models)
      setNotice(probe.notice)
    })
    return () => {
      cancelled = true
    }
  }, [settings.embeddingBackend, connectors])

  return (
    <>
      <label className="field">Embedding model
        <input
          list="embedding-model-options"
          value={settings.embeddingModel}
          placeholder="Pick or type a model. Leave blank to detect."
          onChange={(e) => setAppSettings({ embeddingModel: e.target.value })}
        />
        <datalist id="embedding-model-options">
          {models.map((model) => <option key={model} value={model} />)}
        </datalist>
      </label>
      {notice && <p className="small muted" data-testid="embedding-provider-notice">{notice}</p>}
    </>
  )
}

function PlaySettings() {
  const settings = useAppStore((s) => s.appSettings)
  const setAppSettings = useAppStore((s) => s.setAppSettings)
  return (
    <>
      <div className="section-label">Play</div>
      <label className="field">CYOA choice count
        <input type="number" min={2} max={5} value={settings.cyoaChoiceCount} onChange={(e) => setAppSettings({ cyoaChoiceCount: Number(e.target.value) })} />
      </label>
      <label className="field">When a choice is picked
        <select value={settings.cyoaUseMode} onChange={(e) => setAppSettings({ cyoaUseMode: e.target.value as typeof settings.cyoaUseMode })}>
          <option value="insert">Insert into the writing area</option>
          <option value="send">Send directly</option>
        </select>
      </label>
      <label className="field">Summarize every N messages
        <input type="number" min={2} value={settings.summarizeEvery} onChange={(e) => setAppSettings({ summarizeEvery: Number(e.target.value) })} />
      </label>
      <label className="field">Dice mode
        <select value={settings.dicePlayMode} onChange={(e) => setAppSettings({ dicePlayMode: e.target.value as typeof settings.dicePlayMode })}>
          <option value="auto">App rolls with animated tray</option>
          <option value="physical">I type physical dice results</option>
        </select>
      </label>
      <label className="small"><input type="checkbox" checked={settings.diceSounds} onChange={(e) => setAppSettings({ diceSounds: e.target.checked })} /> Dice sounds</label>
      <label className="field">Agent concurrency
        <input type="number" min={1} max={8} value={settings.agentConcurrency} onChange={(e) => setAppSettings({ agentConcurrency: Number(e.target.value) })} />
      </label>
      <label className="field">Lorebook embeddings
        <select value={settings.embeddingBackend} onChange={(e) => setAppSettings({ embeddingBackend: e.target.value as typeof settings.embeddingBackend })}>
          <option value="local">Local MiniLM (offline after first download)</option>
          <option value="provider">Provider /embeddings (xAI or compatible)</option>
        </select>
      </label>
      <EmbeddingModelField />
      <label className="field">Semantic match threshold {settings.semanticThreshold.toFixed(2)}
        <input className="slider" type="range" min={10} max={90} value={Math.round(settings.semanticThreshold * 100)} onChange={(e) => setAppSettings({ semanticThreshold: Number(e.target.value) / 100 })} />
      </label>
      <label className="small"><input type="checkbox" checked={settings.weatherEnabled} onChange={(e) => setAppSettings({ weatherEnabled: e.target.checked })} /> Weather effects</label>
      <label className="field">Weather intensity
        <input className="slider" type="range" min={0} max={100} value={settings.weatherIntensity} onChange={(e) => setAppSettings({ weatherIntensity: Number(e.target.value) })} />
      </label>
    </>
  )
}

function ChatPlaySettings() {
  const chats = useAppStore((s) => s.chats)
  const activeChatId = useAppStore((s) => s.activeChatId)
  const chat = chats.find((item) => item.id === activeChatId)
  const setChatAgents = useAppStore((s) => s.setChatAgents)
  const setPartyControl = useAppStore((s) => s.setPartyControl)
  const setDmStrictness = useAppStore((s) => s.setDmStrictness)
  const generateWorldMap = useAppStore((s) => s.generateWorldMap)
  if (!chat) return null
  const agents = chat.agents ?? { illustrator: true, summarizer: false, state: false, dice: false, quests: false, relationships: false, cyoa: false, lorekeeper: false, maps: false }
  return (
    <>
      <div className="section-label">Agents</div>
      <AgentRuntimeFields agents={agents} onChange={setChatAgents} />
      <label className="field">Party control
        <select value={chat.partyControl ?? 'all'} onChange={(e) => setPartyControl(e.target.value as NonNullable<typeof chat.partyControl>)}>
          <option value="all">Control every party member</option>
          <option value="own">Play my character, AI runs companions</option>
          <option value="per-character">Switch control per character</option>
        </select>
      </label>
      <label className="field">DM strictness
        <select value={chat.dmStrictness ?? 'slider'} onChange={(e) => setDmStrictness(e.target.value as NonNullable<typeof chat.dmStrictness>, chat.dmSlider)}>
          <option value="strict">Strict SRD 5.2.1</option>
          <option value="loose">Loose story-first</option>
          <option value="slider">Strictness slider</option>
        </select>
      </label>
      <label className="field">Strictness {chat.dmSlider ?? 60}
        <input className="slider" type="range" min={0} max={100} value={chat.dmSlider ?? 60} onChange={(e) => setDmStrictness(chat.dmStrictness ?? 'slider', Number(e.target.value))} />
      </label>
      <button className="chip" onClick={() => void generateWorldMap()}>Generate world map</button>
      <BackgroundsLibrary />
    </>
  )
}
