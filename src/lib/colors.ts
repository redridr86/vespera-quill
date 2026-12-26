import type { CardColors, Character, Persona } from '../types'

export const DIALOGUE_SWATCHES = [
  '#6c5ce7', '#ec4b97', '#f29744', '#36cdde', '#d4b06a',
  '#7dcea0', '#e07a7a', '#9b7dff', '#f3eadc', '#ffffff',
  '#1abc9c', '#3498db', '#e74c3c', '#f1c40f', '#e67e22',
  '#2ecc71', '#8e44ad', '#34495e', '#fd79a8', '#00cec9',
]

export interface GradientStop {
  color: string
  position: number
}

export function defaultCardColors(): CardColors {
  return { primary: '#d4b06a', secondary: '#9b7dff', accent: '#f3eadc' }
}

export function ensureCardColors(colors?: CardColors | { primary: string; secondary: string; accent: string }): CardColors {
  return { ...defaultCardColors(), ...(colors ?? {}) }
}

export function isGradient(value?: string): boolean {
  return Boolean(value && /gradient\(/i.test(value))
}

export function parseLinearGradient(value: string): { angle: number; stops: GradientStop[] } | null {
  const match = value.trim().match(/^linear-gradient\(\s*([0-9.]+)deg\s*,\s*(.+)\)$/i)
  if (!match) return null
  const angle = Number(match[1])
  const stops = match[2].split(',').map((part, index, list) => {
    const bits = part.trim().split(/\s+/)
    const color = bits[0]
    const pos = bits[1]?.endsWith('%') ? Number(bits[1].slice(0, -1)) : (index / Math.max(1, list.length - 1)) * 100
    return { color, position: pos }
  }).filter((stop) => stop.color)
  if (stops.length < 2) return null
  return { angle: Number.isFinite(angle) ? angle : 90, stops }
}

export function formatLinearGradient(angle: number, stops: GradientStop[]): string {
  const body = stops.map((stop) => `${stop.color} ${Math.round(stop.position)}%`).join(', ')
  return `linear-gradient(${Math.round(angle)}deg, ${body})`
}

export function namePaintStyle(color?: string): { color?: string; backgroundImage?: string; WebkitBackgroundClip?: string; backgroundClip?: string; WebkitTextFillColor?: string } {
  if (!color) return {}
  if (isGradient(color)) {
    return {
      backgroundImage: color,
      WebkitBackgroundClip: 'text',
      backgroundClip: 'text',
      WebkitTextFillColor: 'transparent',
      color: 'transparent',
    }
  }
  return { color }
}

export function speakerColors(owner?: Character | Persona | null): CardColors {
  return ensureCardColors(owner?.colors)
}

const QUOTE_RE = /("[^"]+"|'[^']+'|«[^»]+»|「[^」]+」|『[^』]+』)/g

export function splitDialogue(text: string): Array<{ text: string; dialogue: boolean }> {
  const parts: Array<{ text: string; dialogue: boolean }> = []
  let last = 0
  for (const match of text.matchAll(QUOTE_RE)) {
    const index = match.index ?? 0
    if (index > last) parts.push({ text: text.slice(last, index), dialogue: false })
    parts.push({ text: match[0], dialogue: true })
    last = index + match[0].length
  }
  if (last < text.length) parts.push({ text: text.slice(last), dialogue: false })
  return parts.length ? parts : [{ text, dialogue: false }]
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const raw = hex.trim().replace('#', '')
  const full = raw.length === 3 ? raw.split('').map((c) => c + c).join('') : raw
  if (!/^[0-9a-f]{6}$/i.test(full)) return null
  return { r: parseInt(full.slice(0, 2), 16), g: parseInt(full.slice(2, 4), 16), b: parseInt(full.slice(4, 6), 16) }
}

export function rgbToHex(r: number, g: number, b: number): string {
  return `#${[r, g, b].map((n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0')).join('')}`
}

export function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  const rn = r / 255
  const gn = g / 255
  const bn = b / 255
  const max = Math.max(rn, gn, bn)
  const min = Math.min(rn, gn, bn)
  const l = (max + min) / 2
  const d = max - min
  let h = 0
  let s = 0
  if (d !== 0) {
    s = d / (1 - Math.abs(2 * l - 1))
    switch (max) {
      case rn: h = ((gn - bn) / d) % 6; break
      case gn: h = (bn - rn) / d + 2; break
      default: h = (rn - gn) / d + 4
    }
    h *= 60
    if (h < 0) h += 360
  }
  return { h, s: s * 100, l: l * 100 }
}

export function hslToRgb(h: number, s: number, l: number): { r: number; g: number; b: number } {
  const sn = s / 100
  const ln = l / 100
  const c = (1 - Math.abs(2 * ln - 1)) * sn
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1))
  const m = ln - c / 2
  let r = 0
  let g = 0
  let b = 0
  if (h < 60) [r, g, b] = [c, x, 0]
  else if (h < 120) [r, g, b] = [x, c, 0]
  else if (h < 180) [r, g, b] = [0, c, x]
  else if (h < 240) [r, g, b] = [0, x, c]
  else if (h < 300) [r, g, b] = [x, 0, c]
  else [r, g, b] = [c, 0, x]
  return { r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255 }
}

export async function extractColorsFromAvatar(src: string): Promise<{ nameColor: string; dialogueColor: string; messageBoxColor: string; textColor: string }> {
  const image = await loadImage(src)
  const canvas = document.createElement('canvas')
  const size = 64
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas is unavailable for color extraction.')
  ctx.drawImage(image, 0, 0, size, size)
  const data = ctx.getImageData(0, 0, size, size).data
  const buckets = new Map<string, { count: number; r: number; g: number; b: number }>()
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 140) continue
    const r = data[i]
    const g = data[i + 1]
    const b = data[i + 2]
    const key = `${r >> 4}-${g >> 4}-${b >> 4}`
    const current = buckets.get(key) ?? { count: 0, r: 0, g: 0, b: 0 }
    current.count += 1
    current.r += r
    current.g += g
    current.b += b
    buckets.set(key, current)
  }
  const ranked = [...buckets.values()]
    .map((item) => ({ count: item.count, r: item.r / item.count, g: item.g / item.count, b: item.b / item.count }))
    .sort((a, b) => b.count - a.count)
  const pick = (index: number, fallback: string) => {
    const item = ranked[index]
    return item ? rgbToHex(item.r, item.g, item.b) : fallback
  }
  const dominant = pick(0, '#d4b06a')
  const accent = pick(1, '#ec4b97')
  const third = pick(2, '#36cdde')
  return {
    nameColor: formatLinearGradient(90, [
      { color: accent, position: 0 },
      { color: pick(3, '#f29744'), position: 50 },
      { color: third, position: 100 },
    ]),
    dialogueColor: accent,
    messageBoxColor: dominant,
    textColor: pick(4, '#f3eadc'),
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.crossOrigin = 'anonymous'
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('Could not read avatar pixels for color extraction.'))
    image.src = src
  })
}
