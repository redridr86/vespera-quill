import { useMemo, useState } from 'react'
import type { CardColors } from '../types'
import {
  DIALOGUE_SWATCHES,
  ensureCardColors,
  extractColorsFromAvatar,
  formatLinearGradient,
  hexToRgb,
  hslToRgb,
  isGradient,
  namePaintStyle,
  parseLinearGradient,
  rgbToHex,
  rgbToHsl,
  type GradientStop,
} from '../lib/colors'

export function ColorEditor({
  colors,
  avatar,
  name,
  otherNames,
  greeting,
  onChange,
}: {
  colors?: CardColors
  avatar?: string
  name: string
  otherNames?: string[]
  greeting?: string
  onChange: (colors: CardColors) => void
}) {
  const current = ensureCardColors(colors)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function extract() {
    if (!avatar) {
      setError('Upload an avatar before extracting colors.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const extracted = await extractColorsFromAvatar(avatar)
      onChange({ ...current, ...extracted, primary: extracted.nameColor, secondary: extracted.dialogueColor, accent: extracted.textColor })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Color extraction failed.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="color-editor">
      <button className="gold-btn extract-colors" disabled={busy} onClick={() => void extract()}>
        {busy ? 'Extracting…' : 'Extract Colors from Avatar'}
      </button>
      {error && <p className="small" style={{ color: 'var(--danger)' }}>{error}</p>}
      <div className="widget color-preview-card">
        <div className="small muted">PREVIEW</div>
        <div className="color-preview-row">
          <div className="token-preview">{avatar ? <img src={avatar} alt="" /> : name[0]}</div>
          <div>
            <b style={namePaintStyle(current.nameColor)}>{name}</b>
            {(otherNames ?? []).length > 0 && <div className="small" style={namePaintStyle(current.nameColor)}>{otherNames!.join(' · ')}</div>}
            <p style={{ color: current.textColor || 'var(--text)' }}>The lantern light catches on the wet stones.</p>
            <p style={{ color: current.dialogueColor || 'var(--violet-2)' }}>"Hello there."</p>
            <div className="preview-bubble" style={{ background: current.messageBoxColor || undefined }}>{greeting || 'Message box preview'}</div>
          </div>
        </div>
      </div>
      <NameColorField value={current.nameColor} onChange={(nameColor) => onChange({ ...current, nameColor, primary: nameColor || current.primary })} />
      <SimpleColorField
        label="Dialogue Highlight Color"
        value={current.dialogueColor}
        swatches
        onChange={(dialogueColor) => onChange({ ...current, dialogueColor, secondary: dialogueColor || current.secondary })}
      />
      <SimpleColorField
        label="Message Box Color"
        value={current.messageBoxColor}
        swatches
        emptyLabel="No color set — uses default"
        onChange={(messageBoxColor) => onChange({ ...current, messageBoxColor })}
      />
      <SimpleColorField
        label="General / Narration Text Color"
        value={current.textColor}
        onChange={(textColor) => onChange({ ...current, textColor, accent: textColor || current.accent })}
      />
    </div>
  )
}

function NameColorField({ value, onChange }: { value?: string; onChange: (value: string | undefined) => void }) {
  const gradient = value && isGradient(value) ? parseLinearGradient(value) : null
  const [tab, setTab] = useState<'solid' | 'gradient' | 'custom' | 'colors'>(gradient ? 'gradient' : 'solid')
  const [angle, setAngle] = useState(gradient?.angle ?? 90)
  const [stops, setStops] = useState<GradientStop[]>(gradient?.stops ?? [{ color: '#ec4b97', position: 0 }, { color: '#f29744', position: 50 }, { color: '#36cdde', position: 100 }])
  const solid = value && !isGradient(value) ? value : '#ec4b97'

  function commitGradient(nextStops = stops, nextAngle = angle) {
    setStops(nextStops)
    setAngle(nextAngle)
    onChange(formatLinearGradient(nextAngle, nextStops))
  }

  return (
    <div className="widget color-block">
      <div className="toolbar" style={{ justifyContent: 'space-between' }}>
        <b>Name Display Color</b>
        <button className="chip" onClick={() => onChange(undefined)}>× Clear</button>
      </div>
      <div className="pill-row">
        {(['solid', 'gradient', 'custom', 'colors'] as const).map((item) => (
          <button key={item} className={`chip ${tab === item ? 'active' : ''}`} onClick={() => setTab(item)}>{item[0].toUpperCase() + item.slice(1)}</button>
        ))}
      </div>
      {(tab === 'gradient' || tab === 'custom') && (
        <>
          <div className="gradient-bar" style={{ background: formatLinearGradient(angle, stops) }} />
          <div className="section-label">Color Stops</div>
          {stops.map((stop, index) => (
            <div key={`${stop.color}-${index}`} className="toolbar">
              <input type="color" value={stop.color.startsWith('#') ? stop.color : '#ec4b97'} onChange={(e) => commitGradient(stops.map((item, i) => i === index ? { ...item, color: e.target.value } : item))} />
              <input className="search" value={stop.color} onChange={(e) => commitGradient(stops.map((item, i) => i === index ? { ...item, color: e.target.value } : item))} />
              <button className="chip" onClick={() => stops.length > 2 && commitGradient(stops.filter((_, i) => i !== index))}>Delete</button>
            </div>
          ))}
          <button className="chip" onClick={() => commitGradient([...stops, { color: '#ffffff', position: 100 }])}>+ Add</button>
          <Picker value={stops[0]?.color ?? '#ec4b97'} onChange={(color) => commitGradient(stops.map((item, i) => i === 0 ? { ...item, color } : item))} />
          <label className="field">Angle
            <input type="range" min={0} max={360} value={angle} onChange={(e) => commitGradient(stops, Number(e.target.value))} />
          </label>
        </>
      )}
      {tab === 'solid' && <Picker value={solid} onChange={onChange} />}
      {tab === 'colors' && (
        <div className="swatch-grid">
          {DIALOGUE_SWATCHES.map((color) => <button key={color} className="swatch" style={{ background: color }} onClick={() => onChange(color)} />)}
        </div>
      )}
    </div>
  )
}

function SimpleColorField({
  label, value, onChange, swatches, emptyLabel,
}: {
  label: string
  value?: string
  onChange: (value: string | undefined) => void
  swatches?: boolean
  emptyLabel?: string
}) {
  const [tab, setTab] = useState<'custom' | 'colors'>('custom')
  return (
    <div className="widget color-block">
      <div className="toolbar" style={{ justifyContent: 'space-between' }}>
        <b>{label}</b>
        <button className="chip" onClick={() => onChange(undefined)}>× Clear</button>
      </div>
      {!value && emptyLabel && <div className="small muted">{emptyLabel}</div>}
      {swatches && (
        <div className="pill-row">
          <button className={`chip ${tab === 'custom' ? 'active' : ''}`} onClick={() => setTab('custom')}>Custom</button>
          <button className={`chip ${tab === 'colors' ? 'active' : ''}`} onClick={() => setTab('colors')}>Colors</button>
        </div>
      )}
      {(!swatches || tab === 'custom') && <Picker value={value || '#6c5ce7'} onChange={onChange} />}
      {swatches && tab === 'colors' && (
        <div className="swatch-grid">
          {DIALOGUE_SWATCHES.map((color) => <button key={color} className="swatch" style={{ background: color }} onClick={() => onChange(color)} />)}
        </div>
      )}
      <input className="search" placeholder="#hex or color name" value={value ?? ''} onChange={(e) => onChange(e.target.value || undefined)} />
    </div>
  )
}

function Picker({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const rgb = hexToRgb(value) ?? { r: 108, g: 92, b: 231 }
  const hsl = useMemo(() => rgbToHsl(rgb.r, rgb.g, rgb.b), [rgb.r, rgb.g, rgb.b])
  const [opacity, setOpacity] = useState(100)
  function commit(h: number, s: number, l: number) {
    const next = hslToRgb(h, s, l)
    onChange(rgbToHex(next.r, next.g, next.b))
  }
  return (
    <div className="picker">
      <div
        className="picker-sl"
        style={{ background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, hsl(${hsl.h} 100% 50%))` }}
        onMouseDown={(event) => {
          const box = event.currentTarget.getBoundingClientRect()
          const move = (ev: MouseEvent) => {
            const s = Math.max(0, Math.min(100, ((ev.clientX - box.left) / box.width) * 100))
            const l = Math.max(0, Math.min(100, (1 - (ev.clientY - box.top) / box.height) * 100))
            commit(hsl.h, s, l)
          }
          move(event.nativeEvent)
          const up = () => {
            window.removeEventListener('mousemove', move)
            window.removeEventListener('mouseup', up)
          }
          window.addEventListener('mousemove', move)
          window.addEventListener('mouseup', up)
        }}
      />
      <input type="range" min={0} max={360} value={hsl.h} onChange={(e) => commit(Number(e.target.value), hsl.s, hsl.l)} />
      <label className="small">Color opacity
        <input type="range" min={0} max={100} value={opacity} onChange={(e) => setOpacity(Number(e.target.value))} />
      </label>
    </div>
  )
}
