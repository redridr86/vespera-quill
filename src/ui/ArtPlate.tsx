import { useRef } from 'react'
import { useLightbox } from './Lightbox'

export function ArtPlate({
  title,
  kind,
  subtitle,
  enlarge = true,
}: {
  title: string
  kind: string
  subtitle?: string
  enlarge?: boolean
}) {
  const hue = hashHue(`${kind}:${title}`)
  const hue2 = (hue + 42) % 360
  const ref = useRef<SVGSVGElement>(null)
  const lightbox = useLightbox()
  return (
    <svg
      ref={ref}
      className="art-plate"
      viewBox="0 0 320 180"
      role="img"
      aria-label={`${title} illustration`}
      style={{ cursor: enlarge ? 'zoom-in' : undefined }}
      onClick={(event) => {
        if (!enlarge) return
        event.stopPropagation()
        const svg = ref.current
        if (!svg) return
        const blob = new Blob([svg.outerHTML], { type: 'image/svg+xml' })
        lightbox.open({ src: URL.createObjectURL(blob), title, caption: subtitle })
      }}
    >
      <defs>
        <linearGradient id={`g-${hue}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={`hsl(${hue} 42% 16%)`} />
          <stop offset="1" stopColor={`hsl(${hue2} 38% 8%)`} />
        </linearGradient>
      </defs>
      <rect width="320" height="180" fill={`url(#g-${hue})`} />
      <circle cx="250" cy="42" r="22" fill={`hsl(${hue2} 70% 72%)`} opacity="0.85" />
      {kind === 'monsters' && <MonsterMark hue={hue} />}
      {kind === 'spells' && <SpellMark hue={hue2} />}
      {kind === 'magicItems' && <ItemMark hue={hue} />}
      {kind === 'classes' && <ClassMark hue={hue2} />}
      {kind !== 'monsters' && kind !== 'spells' && kind !== 'magicItems' && kind !== 'classes' && <BookMark hue={hue} />}
      <text x="16" y="158" fill="#f3eadc" fontSize="16" fontFamily="Georgia, serif">{title.slice(0, 28)}</text>
      {subtitle && <text x="16" y="174" fill="#d4b06a" fontSize="10">{subtitle.slice(0, 42)}</text>}
    </svg>
  )
}

function hashHue(text: string): number {
  let hash = 0
  for (let i = 0; i < text.length; i += 1) hash = (hash * 33 + text.charCodeAt(i)) >>> 0
  return hash % 360
}

function MonsterMark({ hue }: { hue: number }) {
  return (
    <g>
      <ellipse cx="120" cy="108" rx="54" ry="28" fill={`hsl(${hue} 30% 22%)`} />
      <circle cx="96" cy="78" r="22" fill={`hsl(${hue} 35% 28%)`} />
      <circle cx="90" cy="74" r="3" fill="#f3eadc" />
      <path d="M70 70 L48 52 L78 64" fill={`hsl(${hue} 40% 34%)`} />
    </g>
  )
}

function SpellMark({ hue }: { hue: number }) {
  return (
    <g>
      <circle cx="130" cy="86" r="28" fill="none" stroke={`hsl(${hue} 70% 70%)`} strokeWidth="3" />
      <path d="M130 50 L138 86 L130 122 L122 86 Z" fill={`hsl(${hue} 60% 62%)`} />
    </g>
  )
}

function ItemMark({ hue }: { hue: number }) {
  return <rect x="108" y="58" width="52" height="68" rx="8" fill={`hsl(${hue} 35% 30%)`} stroke="#d4b06a" />
}

function ClassMark({ hue }: { hue: number }) {
  return <path d="M130 48 L168 128 L92 128 Z" fill={`hsl(${hue} 40% 32%)`} stroke="#d4b06a" />
}

function BookMark({ hue }: { hue: number }) {
  return <rect x="100" y="54" width="70" height="78" rx="4" fill={`hsl(${hue} 28% 24%)`} stroke="#d4b06a" />
}
