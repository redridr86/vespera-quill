import { BookOpen, MessageCircle, MonitorPlay, Settings, Swords, Upload, Palette } from 'lucide-react'
import { useStudio } from '../store/studio'
import type { ThemeId, ViewMode } from '../types'

const MODES: { id: ViewMode; label: string; icon: typeof BookOpen }[] = [
  { id: 'novel', label: 'Novel', icon: BookOpen },
  { id: 'visual-novel', label: 'Visual Novel', icon: MonitorPlay },
  { id: 'messenger', label: 'Messenger', icon: MessageCircle },
]

const THEMES: { id: ThemeId; label: string }[] = [
  { id: 'vespera-midnight', label: 'Vespera Midnight' },
  { id: 'parchment-chronicle', label: 'Parchment Chronicle' },
  { id: 'cyber-neon', label: 'Cyber Neon' },
  { id: 'velvet-dusk', label: 'Velvet Dusk' },
]

export function TopBar({
  onConnectors,
  onImport,
  onCompendium,
  onSearch,
  leftOpen,
  rightOpen,
  onToggleLeft,
  onToggleRight,
}: {
  onConnectors: () => void
  onImport: () => void
  onCompendium: () => void
  onSearch: () => void
  leftOpen: boolean
  rightOpen: boolean
  onToggleLeft: () => void
  onToggleRight: () => void
}) {
  const viewMode = useStudio((s) => s.viewMode)
  const setViewMode = useStudio((s) => s.setViewMode)
  const theme = useStudio((s) => s.theme)
  const setTheme = useStudio((s) => s.setTheme)
  const startCombat = useStudio((s) => s.startCombat)
  const endCombat = useStudio((s) => s.endCombat)
  const combat = useStudio((s) => s.worlds.find((w) => w.id === s.activeWorldId)?.combat.active)

  return (
    <header className="topbar">
      <div className="brand">
        <img src="/assets/vespera-quill-icon.jpg" alt="Vespera Quill" />
        <div>
          <strong>Vespera Quill</strong>
          <span>AI Roleplay Studio</span>
        </div>
      </div>
      <div className="mode-switch">
        {MODES.map((mode) => {
          const Icon = mode.icon
          return (
            <button key={mode.id} className={viewMode === mode.id ? 'active' : ''} onClick={() => setViewMode(mode.id)}>
              <Icon size={14} style={{ marginRight: 6, verticalAlign: 'middle' }} />
              {mode.label}
            </button>
          )
        })}
      </div>
      <div className="dock-toggles">
        <button className={`chip ${leftOpen ? 'active' : ''}`} onClick={onToggleLeft}>{leftOpen ? 'Hide cast' : 'Cast'}</button>
        <button className={`chip ${rightOpen ? 'active' : ''}`} onClick={onToggleRight}>{rightOpen ? 'Hide dock' : 'Dock'}</button>
      </div>
      <div style={{ marginLeft: 'auto', display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <label className="chip" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <Palette size={14} />
          <select value={theme} onChange={(e) => setTheme(e.target.value as ThemeId)} style={{ background: 'transparent', border: 'none' }}>
            {THEMES.map((t) => (
              <option key={t.id} value={t.id}>{t.label}</option>
            ))}
          </select>
        </label>
        <button className="ghost" onClick={onCompendium}>SRD</button>
        <button className="ghost" onClick={onSearch}>Search</button>
        <button className="ghost" onClick={onImport}><Upload size={14} /> Cards</button>
        <button className="ghost" onClick={combat ? endCombat : startCombat}>
          <Swords size={14} /> {combat ? 'End Combat' : 'Combat'}
        </button>
        <button className="icon-btn" onClick={onConnectors} title="Connectors"><Settings size={16} /></button>
      </div>
    </header>
  )
}
