import { useEffect, useMemo, useRef, useState, type DragEvent, type ReactNode } from 'react'
import {
  BookOpen, Dices, Download, Library, MessageSquare, MonitorPlay, Plus, Search, Send,
  Settings, Shield, Sparkles, Swords, Upload, Users, Wand2, X,
} from 'lucide-react'
import { useAppStore } from './store'
import type { Character, ConnectorConfig, StoryCard, ThemeId, ViewMode } from './types'
import { formatModifier } from './lib/dice'
import { IMAGE_PROVIDERS, TEXT_PROVIDERS, VIDEO_PROVIDERS, fetchPackUrl, searchWeb, testConnector } from './lib/ai'
import { parseCardFile, type ParsedCard } from './lib/cards'
import { downloadJson, parseWorldPack } from './lib/packs'
import { loadSrdCompendium, RULESET_PRESETS, searchSrd } from './lib/srd'
import { promptInstall, subscribeInstallPrompt } from './lib/pwa'
import { APP_VERSION } from './version'
import { LibraryView } from './ui/LibraryView'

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

  useEffect(() => {
    void hydrate()
  }, [hydrate])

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
    const id = window.setTimeout(() => setToast(null), 2800)
    return () => window.clearTimeout(id)
  }, [toast, setToast])

  if (!hydrated) {
    return <div className="app-shell" style={{ placeItems: 'center', display: 'grid' }}>Lighting the studio…</div>
  }

  const left = layout.leftCollapsed ? 0 : layout.leftWidth
  const right = layout.rightCollapsed ? 0 : layout.rightWidth

  return (
    <div className="app-shell">
      <TopBar />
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
      <Modals />
      {toast && <div className="toast">{toast}</div>}
    </div>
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
        <img src="./assets/vespera-quill-icon.jpg" alt="Vespera Quill" />
        <div>
          <strong>Vespera Quill</strong>
          <span>Open, Modular AI Roleplay Studio · v{APP_VERSION}</span>
        </div>
      </div>
      <button className="icon-btn" onClick={() => toggleDock('left')} title="Toggle left dock"><Users size={16} /></button>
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
        <button className="icon-btn" onClick={() => setModal('settings')} title="Settings"><Settings size={16} /></button>
        <button className="icon-btn" onClick={() => toggleDock('right')} title="Toggle right dock"><Shield size={16} /></button>
      </div>
    </header>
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
  return (
    <aside className={`dock ${hidden ? 'collapsed' : ''}`}>
      <div className="pill-row">
        <button className={`chip ${layout.leftTab === 'cast' ? 'active' : ''}`} onClick={() => setLeftTab('cast')}>Cast</button>
        <button className={`chip ${layout.leftTab === 'bible' ? 'active' : ''}`} onClick={() => setLeftTab('bible')}>Story Bible</button>
        <button className={`chip ${layout.leftTab === 'packs' ? 'active' : ''}`} onClick={() => setLeftTab('packs')}>Worlds</button>
      </div>
      {layout.leftTab === 'cast' && <CastPanel />}
      {layout.leftTab === 'bible' && <BiblePanel />}
      {layout.leftTab === 'packs' && <WorldPanel />}
    </aside>
  )
}

function CastPanel() {
  const characters = useAppStore((s) => s.characters)
  const campaigns = useAppStore((s) => s.campaigns)
  const worlds = useAppStore((s) => s.worlds)
  const cueSpeaker = useAppStore((s) => s.cueSpeaker)
  const activeSpeakerId = useAppStore((s) => s.activeSpeakerId)
  const updateCharacter = useAppStore((s) => s.updateCharacter)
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
      <div className="section-label">Cast · tap to cue</div>
      {characters.map((character) => (
        <button
          key={character.id}
          className={`list-card ${activeSpeakerId === character.id ? 'active' : ''}`}
          onClick={() => cueSpeaker(character.id)}
        >
          <div className="avatar" style={{ ['--hue' as string]: character.avatarHue }}>{character.name[0]}</div>
          <div style={{ flex: 1 }}>
            <b>{character.name}</b>
            <div className="small muted">{character.title}</div>
          </div>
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
        </button>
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
  if (studioView === 'library') return <LibraryView />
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

function NovelStage() {
  const campaign = useAppStore((s) => s.campaigns.find((c) => c.id === s.activeCampaignId)!)
  const messages = useAppStore((s) => s.messages)
  const streamRef = useStickToBottom(messages.length)
  return (
    <>
      <div className="stage-head">
        <h1>{campaign.chapter}</h1>
        <p>— {campaign.act} —</p>
      </div>
      <div className="stream" ref={streamRef}>
        {messages.map((message) => (
          <article key={message.id} className={`story-beat ${message.role}`}>
            {message.role === 'user' || (message.role === 'assistant' && message.speakerName !== 'Narrator') ? (
              <div className="speaker-label">{message.speakerName}</div>
            ) : null}
            <div className={`prose ${message.role === 'user' ? 'player-line' : ''}`}>{message.content}</div>
            {message.roll && <RollCard messageId={message.id} />}
          </article>
        ))}
      </div>
      <Composer placeholder="Continue the story…" />
    </>
  )
}

function VisualStage() {
  const messages = useAppStore((s) => s.messages)
  const characters = useAppStore((s) => s.characters)
  const activeSpeakerId = useAppStore((s) => s.activeSpeakerId)
  const last = [...messages].reverse().find((m) => m.role === 'assistant' || m.role === 'gm') ?? messages[messages.length - 1]
  const speaker = characters.find((c) => c.id === (last?.speakerId ?? activeSpeakerId)) ?? characters[1]
  return (
    <div className="visual-stage">
      <div className="moon-city" />
      <div className="portrait-frame" style={{ ['--hue' as string]: speaker?.avatarHue ?? 260 }}>
        <div style={{ textAlign: 'center' }}>
          <div className="avatar" style={{ width: 84, height: 84, margin: '0 auto 8px', ['--hue' as string]: speaker?.avatarHue ?? 260 }}>{speaker?.name[0]}</div>
          <b>{speaker?.name}</b>
        </div>
      </div>
      <div className="dialogue-box">
        <div className="small" style={{ color: 'var(--violet-2)', letterSpacing: '0.14em' }}>{(speaker?.name ?? 'NARRATOR').toUpperCase()}</div>
        <div className="small muted">{speaker?.title}</div>
        <p className="prose" style={{ fontSize: 16 }}>{last?.content}</p>
        <Composer placeholder={`Reply to ${speaker?.name ?? 'the scene'}…`} compact />
      </div>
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
            <div className="small muted">{message.speakerName} · {new Date(message.createdAt).toLocaleTimeString()}</div>
            <div>{message.content}</div>
            {message.roll && <RollCard messageId={message.id} />}
          </div>
        ))}
      </div>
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
          <div className="avatar" style={{ margin: '0 auto 6px', ['--hue' as string]: entry.enemy ? 8 : 32 }}>{entry.name[0]}</div>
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
        <button className="chip" onClick={() => void continueStory()} disabled={busy}><Sparkles size={14} /> AI Continue</button>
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
      <div className="pill-row">
        <button className={`chip ${layout.rightTab === 'sheet' ? 'active' : ''}`} onClick={() => setRightTab('sheet')}>Sheet</button>
        <button className={`chip ${layout.rightTab === 'combat' ? 'active' : ''}`} onClick={() => setRightTab('combat')}>Dice</button>
        <button className={`chip ${layout.rightTab === 'director' ? 'active' : ''}`} onClick={() => setRightTab('director')}>Director</button>
        <button className={`chip ${layout.rightTab === 'dials' ? 'active' : ''}`} onClick={() => setRightTab('dials')}>Dials</button>
      </div>
      {layout.rightTab === 'sheet' && <SheetPanel />}
      {layout.rightTab === 'combat' && <DicePanel />}
      {layout.rightTab === 'director' && <DirectorPanel />}
      {layout.rightTab === 'dials' && <DialsPanel />}
    </aside>
  )
}

function SheetPanel() {
  const characters = useAppStore((s) => s.characters)
  const activeSpeakerId = useAppStore((s) => s.activeSpeakerId)
  const updateCharacter = useAppStore((s) => s.updateCharacter)
  const character = characters.find((c) => c.id === activeSpeakerId) ?? characters[0]
  const hpPct = Math.round((character.hp / character.maxHp) * 100)

  return (
    <>
      <div className="section-label">Character Sheet</div>
      <div className="widget">
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <div>
            <b>{character.name}</b>
            <div className="small muted">Level {character.level} {character.className}</div>
          </div>
          <div className="die" style={{ width: 46, height: 46 }}>{character.ac}</div>
        </div>
        <div className="small" style={{ margin: '8px 0 4px' }}>HP {character.hp} / {character.maxHp} {character.tempHp ? `+${character.tempHp} temp` : ''}</div>
        <div className="hp"><span style={{ width: `${hpPct}%` }} /></div>
        <div className="stats" style={{ marginTop: 10 }}>
          {(['str', 'dex', 'con', 'int', 'wis', 'cha'] as const).map((ability) => (
            <label key={ability} className="stat">
              {ability.toUpperCase()}
              <input
                type="number"
                value={character.abilities[ability]}
                onChange={(e) => updateCharacter(character.id, { abilities: { ...character.abilities, [ability]: Number(e.target.value) } })}
                style={{ width: '100%', background: 'transparent', border: 0, textAlign: 'center' }}
              />
              <b>{formatModifier(character.abilities[ability])}</b>
            </label>
          ))}
        </div>
        <div className="field" style={{ marginTop: 10 }}>
          <span className="small muted">HP</span>
          <input type="number" value={character.hp} onChange={(e) => updateCharacter(character.id, { hp: Number(e.target.value) })} />
        </div>
        {character.spellSlots.length > 0 && (
          <>
            <div className="section-label">Spell slots</div>
            {character.spellSlots.map((slot) => (
              <div key={slot.level} className="small">Level {slot.level}: {slot.max - slot.used} / {slot.max}</div>
            ))}
          </>
        )}
        <div className="section-label">Inventory</div>
        {character.inventory.map((item) => (
          <div key={item.id} className="small">{item.name} ×{item.qty}{item.equipped ? ' · equipped' : ''}</div>
        ))}
        {character.conditions.length > 0 && <div className="small" style={{ color: 'var(--danger)' }}>{character.conditions.join(', ')}</div>}
      </div>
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
      <div className="section-label">Enemy HP</div>
      {combat.order.filter((c) => c.enemy).map((enemy) => (
        <div key={enemy.id} className="widget" style={{ marginBottom: 8 }}>
          <b>{enemy.name}</b>
          <div className="small muted">{enemy.hp} / {enemy.maxHp}</div>
          <div className="hp"><span style={{ width: `${(enemy.hp / enemy.maxHp) * 100}%` }} /></div>
        </div>
      ))}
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
  useEffect(() => {
    if (!modal) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setModal(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [modal, setModal])
  if (!modal) return null
  return (
    <div className="modal-backdrop" onClick={() => setModal(null)}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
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
  }[modal] ?? 'Studio'
}

function ConnectorsModal() {
  const connectors = useAppStore((s) => s.connectors)
  const updateConnector = useAppStore((s) => s.updateConnector)
  const [status, setStatus] = useState<Record<string, string>>({})
  return (
    <div className="grid-2">
      {connectors.map((connector) => (
        <ConnectorEditor
          key={connector.id}
          connector={connector}
          status={status[connector.id]}
          onChange={(patch) => updateConnector(connector.id, patch)}
          onTest={async () => {
            const result = await testConnector(connector)
            setStatus((prev) => ({ ...prev, [connector.id]: result.detail }))
          }}
        />
      ))}
    </div>
  )
}

function ConnectorEditor({ connector, onChange, onTest, status }: { connector: ConnectorConfig; onChange: (patch: Partial<ConnectorConfig>) => void; onTest: () => void; status?: string }) {
  const providers = connector.kind === 'text' ? TEXT_PROVIDERS : connector.kind === 'image' ? IMAGE_PROVIDERS : VIDEO_PROVIDERS
  return (
    <div className="widget">
      <b>{connector.label}</b>
      <div className="field"><span className="small muted">Provider</span>
        <select value={connector.provider} onChange={(e) => {
          const provider = providers.find((p) => p.id === e.target.value)
          onChange({ provider: e.target.value, baseUrl: provider && 'defaultUrl' in provider ? provider.defaultUrl : connector.baseUrl, model: provider && 'defaultModel' in provider ? String(provider.defaultModel) : connector.model })
        }}>
          {providers.map((provider) => <option key={provider.id} value={provider.id}>{provider.label}</option>)}
        </select>
      </div>
      <div className="field"><span className="small muted">Base URL</span><input value={connector.baseUrl} onChange={(e) => onChange({ baseUrl: e.target.value })} /></div>
      <div className="field"><span className="small muted">API key</span><input type="password" value={connector.apiKey} onChange={(e) => onChange({ apiKey: e.target.value })} /></div>
      <div className="field"><span className="small muted">Model</span><input value={connector.model} onChange={(e) => onChange({ model: e.target.value })} /></div>
      <button className="chip" onClick={onTest}>Test connection</button>
      {status && <div className="small muted" style={{ marginTop: 6 }}>{status}</div>}
    </div>
  )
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

function CompendiumModal() {
  const data = useMemo(() => loadSrdCompendium(), [])
  const [query, setQuery] = useState('')
  const hits = query ? searchSrd(query, 24) : data.species
  return (
    <>
      <p className="small muted">{data.meta.attribution}</p>
      <input className="search" placeholder="Search species, spells, monsters…" value={query} onChange={(e) => setQuery(e.target.value)} />
      <div className="small muted" style={{ margin: '8px 0' }}>
        {data.meta.counts.species} species · {data.meta.counts.classes} classes · {data.meta.counts.spells} spells · {data.meta.counts.monsters} sample monsters
      </div>
      {hits.map((item) => (
        <div key={`${'collection' in item ? item.collection : 'species'}-${item.id}`} className="list-card">
          <div><b>{item.name}</b><div className="small muted">{item.description?.slice(0, 160)}</div></div>
        </div>
      ))}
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
      <button className="ghost" onClick={resetSample}>Restore sample campaign</button>
      <InstallSettings />
      <p className="small muted" style={{ marginTop: 16 }}>Vespera Quill v{APP_VERSION}</p>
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
