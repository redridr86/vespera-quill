import { useEffect, useState } from 'react'
import { TopBar } from './components/TopBar'
import { LeftDock } from './components/LeftDock'
import { RightDock } from './components/RightDock'
import { Stage } from './components/Stage'
import { CompendiumModal, ConnectorsModal, ImportModal, SearchModal } from './components/Modals'
import { useStudio } from './store/studio'

export default function App() {
  const hydrate = useStudio((s) => s.hydrate)
  const hydrated = useStudio((s) => s.hydrated)
  const theme = useStudio((s) => s.theme)
  const layout = useStudio((s) => s.layout)
  const setLayout = useStudio((s) => s.setLayout)
  const [modal, setModal] = useState<'connectors' | 'import' | 'srd' | 'search' | null>(null)
  const [narrow, setNarrow] = useState(() => window.innerWidth <= 1100)
  const [mobileLeft, setMobileLeft] = useState(false)
  const [mobileRight, setMobileRight] = useState(false)

  useEffect(() => {
    void hydrate()
  }, [hydrate])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  useEffect(() => {
    const onResize = () => setNarrow(window.innerWidth <= 1100)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setModal(null)
        setMobileLeft(false)
        setMobileRight(false)
      }
    }
    window.addEventListener('resize', onResize)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('resize', onResize)
      window.removeEventListener('keydown', onKey)
    }
  }, [])

  if (!hydrated) {
    return <div className="app-shell" style={{ placeItems: 'center', display: 'grid' }}>Opening the studio…</div>
  }

  const columns = narrow
    ? '1fr'
    : [
        layout.leftCollapsed ? null : `${layout.leftWidth}px`,
        layout.leftCollapsed ? null : '6px',
        '1fr',
        layout.rightCollapsed ? null : '6px',
        layout.rightCollapsed ? null : `${layout.rightWidth}px`,
      ]
        .filter(Boolean)
        .join(' ')

  return (
    <div className="app-shell">
      <TopBar
        onConnectors={() => setModal('connectors')}
        onImport={() => setModal('import')}
        onCompendium={() => setModal('srd')}
        onSearch={() => setModal('search')}
        leftOpen={narrow ? mobileLeft : !layout.leftCollapsed}
        rightOpen={narrow ? mobileRight : !layout.rightCollapsed}
        onToggleLeft={() => {
          if (narrow) setMobileLeft((v) => !v)
          else setLayout({ leftCollapsed: !layout.leftCollapsed })
        }}
        onToggleRight={() => {
          if (narrow) setMobileRight((v) => !v)
          else setLayout({ rightCollapsed: !layout.rightCollapsed })
        }}
      />
      <div className="workspace" style={{ gridTemplateColumns: columns, position: 'relative' }}>
        <LeftDock mobileOpen={narrow && mobileLeft} />
        {!narrow && !layout.leftCollapsed ? (
          <div
            className="resize"
            onPointerDown={(e) => {
              const startX = e.clientX
              const startW = layout.leftWidth
              const move = (ev: PointerEvent) => setLayout({ leftWidth: Math.min(420, Math.max(220, startW + ev.clientX - startX)) })
              const up = () => {
                window.removeEventListener('pointermove', move)
                window.removeEventListener('pointerup', up)
              }
              window.addEventListener('pointermove', move)
              window.addEventListener('pointerup', up)
            }}
          />
        ) : null}
        <Stage onImport={() => setModal('import')} />
        {!narrow && !layout.rightCollapsed ? (
          <div
            className="resize"
            onPointerDown={(e) => {
              const startX = e.clientX
              const startW = layout.rightWidth
              const move = (ev: PointerEvent) => setLayout({ rightWidth: Math.min(460, Math.max(260, startW - (ev.clientX - startX))) })
              const up = () => {
                window.removeEventListener('pointermove', move)
                window.removeEventListener('pointerup', up)
              }
              window.addEventListener('pointermove', move)
              window.addEventListener('pointerup', up)
            }}
          />
        ) : null}
        <RightDock mobileOpen={narrow && mobileRight} />
      </div>
      {modal === 'connectors' ? <ConnectorsModal onClose={() => setModal(null)} /> : null}
      {modal === 'import' ? <ImportModal onClose={() => setModal(null)} /> : null}
      {modal === 'srd' ? <CompendiumModal onClose={() => setModal(null)} /> : null}
      {modal === 'search' ? <SearchModal onClose={() => setModal(null)} /> : null}
    </div>
  )
}
