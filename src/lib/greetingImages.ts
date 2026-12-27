export interface GreetingImageHit {
  url: string
  alt: string
  source: 'markdown' | 'html' | 'raw'
  field: 'first_mes' | 'alternate_greetings'
  greetingIndex: number
}

const IMAGE_EXT = /\.(png|jpe?g|webp|gif|avif|bmp|svg)(?:$|[?#])/i
const MARKDOWN_IMAGE = /!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g
const HTML_IMAGE = /<img\b[^>]*\bsrc\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))[^>]*>/gi
const RAW_URL = /https?:\/\/[^\s"'<>]+/gi

function cleanUrl(url: string): string {
  return url.trim().replace(/[),.;]+$/, '')
}

export function isImageUrl(url: string): boolean {
  const value = cleanUrl(url)
  if (!value) return false
  if (value.startsWith('data:image/')) return true
  if (value.startsWith('/api/library/images/')) return true
  if (value.startsWith('./api/library/images/')) return true
  try {
    const parsed = new URL(value, 'http://127.0.0.1')
    return IMAGE_EXT.test(parsed.pathname) || IMAGE_EXT.test(value)
  } catch {
    return IMAGE_EXT.test(value)
  }
}

export function isAnimatedGifUrl(url: string): boolean {
  return /\.gif(?:$|[?#])/i.test(cleanUrl(url))
}

export function scanGreetingImages(text: string, field: GreetingImageHit['field'] = 'first_mes', greetingIndex = 0): GreetingImageHit[] {
  const hits: GreetingImageHit[] = []
  const seen = new Set<string>()
  const push = (url: string, alt: string, source: GreetingImageHit['source']) => {
    const cleaned = cleanUrl(url)
    if (!cleaned || seen.has(cleaned) || !isImageUrl(cleaned)) return
    seen.add(cleaned)
    hits.push({ url: cleaned, alt, source, field, greetingIndex })
  }

  for (const match of text.matchAll(MARKDOWN_IMAGE)) push(match[2], match[1] ?? '', 'markdown')
  for (const match of text.matchAll(HTML_IMAGE)) push(match[1] || match[2] || match[3] || '', '', 'html')
  for (const match of text.matchAll(RAW_URL)) {
    const url = cleanUrl(match[0])
    if (hits.some((hit) => hit.url === url || url.startsWith(hit.url))) continue
    push(url, '', 'raw')
  }
  return hits
}

export function scanCardGreetingImages(firstMes: string, alternateGreetings: string[] = []): GreetingImageHit[] {
  return [
    ...scanGreetingImages(firstMes, 'first_mes', 0),
    ...alternateGreetings.flatMap((greeting, index) => scanGreetingImages(greeting, 'alternate_greetings', index)),
  ]
}

export function rewriteGreetingUrl(text: string, fromUrl: string, toUrl: string): string {
  if (!fromUrl || fromUrl === toUrl) return text
  return text.split(fromUrl).join(toUrl)
}

export function rewriteCardGreetings(
  firstMes: string,
  alternateGreetings: string[],
  replacements: Array<{ from: string; to: string }>,
): { greeting: string; alternateGreetings: string[] } {
  let greeting = firstMes
  let alts = [...alternateGreetings]
  for (const replacement of replacements) {
    greeting = rewriteGreetingUrl(greeting, replacement.from, replacement.to)
    alts = alts.map((item) => rewriteGreetingUrl(item, replacement.from, replacement.to))
  }
  return { greeting, alternateGreetings: alts }
}

export function localLibraryImageUrl(id: string): string {
  return `/api/library/images/${id}/image`
}

export function filenameFromImageUrl(url: string, fallback = 'greeting-image'): string {
  try {
    const parsed = new URL(url, 'http://127.0.0.1')
    const base = parsed.pathname.split('/').filter(Boolean).pop() || fallback
    return base.replace(/[^a-zA-Z0-9._-]/g, '_') || fallback
  } catch {
    return fallback
  }
}
