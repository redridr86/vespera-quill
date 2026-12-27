export type ChatMessageSegment =
  | { type: 'text'; text: string }
  | { type: 'image'; src: string; alt: string; title?: string }

const MARKDOWN_IMAGE = /!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)/g
const HTML_IMAGE = /<img\b([^>]*)>/gi
const RAW_IMAGE_URL = /(?:https?:\/\/[^\s"'<>]+|\/api\/library\/images\/[^\s"'<>]+|\.\/api\/library\/images\/[^\s"'<>]+|data:image\/[^\s"'<>]+)/gi
const IMAGE_EXT = /\.(png|jpe?g|webp|gif|avif|bmp|svg)(?:$|[?#])/i

function cleanUrl(url: string): string {
  return url.trim().replace(/[),.;]+$/, '')
}

export function isSafeChatImageUrl(url: string): boolean {
  const value = cleanUrl(url)
  if (!value) return false
  const lower = value.toLowerCase()
  if (lower.startsWith('javascript:') || lower.startsWith('vbscript:') || lower.startsWith('data:text/html')) return false
  if (lower.startsWith('data:image/')) return /^data:image\/[a-z0-9.+-]+[;,]/i.test(value)
  if (value.startsWith('/api/library/') || value.startsWith('./api/library/')) {
    return !value.includes('..')
  }
  try {
    const parsed = new URL(value)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

export function isChatImageUrl(url: string): boolean {
  const value = cleanUrl(url)
  if (!isSafeChatImageUrl(value)) return false
  if (value.toLowerCase().startsWith('data:image/')) return true
  if (value.startsWith('/api/library/images/') || value.startsWith('./api/library/images/')) return true
  try {
    const parsed = new URL(value, 'http://127.0.0.1')
    return IMAGE_EXT.test(parsed.pathname) || IMAGE_EXT.test(value)
  } catch {
    return IMAGE_EXT.test(value)
  }
}

function htmlAttr(raw: string, name: string): string {
  const pattern = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i')
  const match = pattern.exec(raw)
  return (match?.[1] ?? match?.[2] ?? match?.[3] ?? '').trim()
}

interface ImageMatch {
  start: number
  end: number
  src: string
  alt: string
  title?: string
  raw: string
}

function collectMatches(content: string): ImageMatch[] {
  const matches: ImageMatch[] = []
  const occupied: Array<{ start: number; end: number }> = []
  const overlaps = (start: number, end: number) => occupied.some((range) => start < range.end && end > range.start)

  for (const match of content.matchAll(MARKDOWN_IMAGE)) {
    const start = match.index ?? 0
    const raw = match[0]
    const src = cleanUrl(match[2] ?? '')
    matches.push({ start, end: start + raw.length, src, alt: match[1] ?? '', title: match[3], raw })
    occupied.push({ start, end: start + raw.length })
  }

  for (const match of content.matchAll(HTML_IMAGE)) {
    const start = match.index ?? 0
    const raw = match[0]
    if (overlaps(start, start + raw.length)) continue
    const attrs = match[1] ?? ''
    matches.push({
      start,
      end: start + raw.length,
      src: cleanUrl(htmlAttr(attrs, 'src')),
      alt: htmlAttr(attrs, 'alt'),
      title: htmlAttr(attrs, 'title') || undefined,
      raw,
    })
    occupied.push({ start, end: start + raw.length })
  }

  for (const match of content.matchAll(RAW_IMAGE_URL)) {
    const start = match.index ?? 0
    const raw = match[0]
    const src = cleanUrl(raw)
    const end = start + src.length
    if (overlaps(start, end) || !isChatImageUrl(src)) continue
    matches.push({ start, end, src, alt: '', raw: src })
    occupied.push({ start, end })
  }

  return matches.sort((a, b) => a.start - b.start)
}

export function parseChatMessageContent(content: string): ChatMessageSegment[] {
  if (!content) return [{ type: 'text', text: '' }]
  const matches = collectMatches(content)
  if (!matches.length) return [{ type: 'text', text: content }]

  const segments: ChatMessageSegment[] = []
  let cursor = 0
  for (const match of matches) {
    if (match.start > cursor) segments.push({ type: 'text', text: content.slice(cursor, match.start) })
    if (isSafeChatImageUrl(match.src) && (match.raw.startsWith('![') || match.raw.toLowerCase().startsWith('<img') || isChatImageUrl(match.src))) {
      segments.push({ type: 'image', src: match.src, alt: match.alt, title: match.title })
    } else {
      segments.push({ type: 'text', text: match.raw })
    }
    cursor = match.end
  }
  if (cursor < content.length) segments.push({ type: 'text', text: content.slice(cursor) })
  return segments.length ? segments : [{ type: 'text', text: content }]
}

export function chatMessageImageSrcs(content: string): string[] {
  return parseChatMessageContent(content)
    .filter((segment): segment is Extract<ChatMessageSegment, { type: 'image' }> => segment.type === 'image')
    .map((segment) => segment.src)
}
