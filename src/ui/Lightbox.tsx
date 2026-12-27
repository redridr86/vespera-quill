import { createContext, useContext, useEffect, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react'
import {
  closedLightbox,
  openLightbox,
  panLightbox,
  resetLightbox,
  zoomLightbox,
  type LightboxImage,
  type LightboxViewState,
} from '../lib/lightbox'

const LightboxContext = createContext<{ open: (image: LightboxImage) => void }>({ open: () => undefined })

export function useLightbox() {
  return useContext(LightboxContext)
}

export function LightboxProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<LightboxViewState>(closedLightbox())
  return (
    <LightboxContext.Provider value={{ open: (image) => setState(openLightbox(image)) }}>
      {children}
      {state.open && state.image && <LightboxModal state={state} setState={setState} />}
    </LightboxContext.Provider>
  )
}

export function ZoomableImage({
  src,
  alt,
  title,
  caption,
  prompt,
  negative,
  className,
  style,
}: {
  src?: string
  alt?: string
  title?: string
  caption?: string
  prompt?: string
  negative?: string
  className?: string
  style?: React.CSSProperties
}) {
  const lightbox = useLightbox()
  if (!src) return null
  return (
    <img
      src={src}
      alt={alt ?? title ?? ''}
      title={title}
      className={className}
      style={{ cursor: 'zoom-in', ...style }}
      onClick={(event) => {
        event.stopPropagation()
        lightbox.open({ src, title: title ?? alt, caption, prompt, negative })
      }}
    />
  )
}

function LightboxModal({
  state,
  setState,
}: {
  state: LightboxViewState
  setState: Dispatch<SetStateAction<LightboxViewState>>
}) {
  const image = state.image!
  const drag = useRef<{ x: number; y: number } | null>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const [dims, setDims] = useState('')
  const [promptsOpen, setPromptsOpen] = useState(false)
  const hasPrompts = Boolean(image.prompt || image.negative)

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setState(closedLightbox())
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [setState])

  useEffect(() => {
    const node = stageRef.current
    if (!node) return
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      setState((current) => zoomLightbox(current, current.zoom + (event.deltaY < 0 ? 0.15 : -0.15)))
    }
    node.addEventListener('wheel', onWheel, { passive: false })
    return () => node.removeEventListener('wheel', onWheel)
  }, [setState])

  return (
    <div className="lightbox-backdrop" onClick={() => setState(closedLightbox())}>
      <div className="lightbox" onClick={(event) => event.stopPropagation()}>
        <div className="toolbar lightbox-bar">
          <b>{image.title || 'Image'}</b>
          <span className="small muted">{dims}</span>
          <button className="chip" onClick={() => setState((current) => zoomLightbox(current, current.zoom + 0.25))}>+</button>
          <button className="chip" onClick={() => setState((current) => zoomLightbox(current, current.zoom - 0.25))}>-</button>
          <button className="chip" onClick={() => setState((current) => resetLightbox(current, 'fit'))}>Fit</button>
          <button className="chip" onClick={() => setState((current) => resetLightbox(current, '100%'))}>100%</button>
          <button className="chip" onClick={() => setState((current) => resetLightbox(current, 'reset'))}>Reset</button>
          {hasPrompts && (
            <button className="chip" data-testid="image-prompt-dropdown" onClick={() => setPromptsOpen((value) => !value)}>
              Prompts {promptsOpen ? '▴' : '▾'}
            </button>
          )}
          <a className="chip" href={image.src} download={`${(image.title || 'vespera-image').replace(/\s+/g, '-')}.png`}>Download</a>
          <button className="chip" onClick={() => setState(closedLightbox())}>Close</button>
        </div>
        {promptsOpen && hasPrompts && (
          <div className="lightbox-prompts" data-testid="image-prompt-panel">
            <div><b>Positive</b><p className="small">{image.prompt || '—'}</p></div>
            <div><b>Negative</b><p className="small">{image.negative || '—'}</p></div>
          </div>
        )}
        <div
          ref={stageRef}
          className="lightbox-stage"
          onMouseDown={(event) => { drag.current = { x: event.clientX, y: event.clientY } }}
          onMouseMove={(event) => {
            if (!drag.current) return
            const dx = event.clientX - drag.current.x
            const dy = event.clientY - drag.current.y
            drag.current = { x: event.clientX, y: event.clientY }
            setState((current) => panLightbox(current, dx, dy))
          }}
          onMouseUp={() => { drag.current = null }}
          onMouseLeave={() => { drag.current = null }}
        >
          <img
            src={image.src}
            alt={image.title || ''}
            style={{
              transform: `translate(${state.panX}px, ${state.panY}px) scale(${state.fit ? 1 : state.zoom})`,
              maxWidth: state.fit ? '100%' : 'none',
              maxHeight: state.fit ? '100%' : 'none',
              width: state.fit ? 'auto' : undefined,
              height: state.fit ? 'auto' : undefined,
              objectFit: 'contain',
              cursor: state.zoom > 1 || !state.fit ? 'grab' : 'zoom-in',
            }}
            onLoad={(event) => {
              const node = event.currentTarget
              setDims(`${node.naturalWidth}×${node.naturalHeight}`)
            }}
          />
        </div>
        {image.caption && <p className="small muted">{image.caption}</p>}
      </div>
    </div>
  )
}
