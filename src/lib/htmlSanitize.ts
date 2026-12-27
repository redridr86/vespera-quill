const ALLOWED_TAGS = new Set([
  'a', 'abbr', 'article', 'aside', 'b', 'blockquote', 'br', 'caption', 'code', 'col', 'colgroup',
  'dd', 'details', 'div', 'dl', 'dt', 'em', 'figcaption', 'figure', 'footer', 'h1', 'h2', 'h3',
  'h4', 'h5', 'h6', 'header', 'hr', 'i', 'img', 'li', 'main', 'mark', 'nav', 'ol', 'p', 'pre',
  'section', 'small', 'span', 'strong', 'style', 'sub', 'summary', 'sup', 'table', 'tbody',
  'td', 'tfoot', 'th', 'thead', 'tr', 'u', 'ul',
])

const ALLOWED_ATTRS = new Set([
  'alt', 'class', 'colspan', 'height', 'href', 'id', 'rel', 'rowspan', 'src', 'style', 'target',
  'title', 'width',
])

function isSafeUrl(value: string): boolean {
  const trimmed = value.trim().toLowerCase()
  if (!trimmed) return false
  if (trimmed.startsWith('javascript:') || trimmed.startsWith('vbscript:') || trimmed.startsWith('data:text/html')) return false
  return /^(https?:|data:image\/|mailto:|#|\/|\.\/)/i.test(trimmed) || !/^[a-z][a-z0-9+.-]*:/i.test(trimmed)
}

function sanitizeAttributes(tag: string, raw: string): string {
  const attrs: string[] = []
  const pattern = /([^\s=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g
  let match: RegExpExecArray | null
  while ((match = pattern.exec(raw))) {
    const name = match[1].toLowerCase()
    if (name.startsWith('on') || name === 'srcdoc') continue
    if (!ALLOWED_ATTRS.has(name) && !name.startsWith('data-')) continue
    const value = match[2] ?? match[3] ?? match[4] ?? ''
    if ((name === 'href' || name === 'src') && value && !isSafeUrl(value)) continue
    if (name === 'style' && /expression|javascript:|behavior\s*:/i.test(value)) continue
    attrs.push(value ? `${name}="${value.replace(/"/g, '&quot;')}"` : name)
  }
  if (tag === 'a' && !attrs.some((item) => item.startsWith('rel='))) attrs.push('rel="noopener noreferrer"')
  return attrs.length ? ` ${attrs.join(' ')}` : ''
}

export function sanitizeHtml(input: string): string {
  if (!input) return ''
  const withoutDanger = input
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, '')
    .replace(/<object[\s\S]*?<\/object>/gi, '')
    .replace(/<embed[\s\S]*?>/gi, '')
    .replace(/<link[\s\S]*?>/gi, '')
    .replace(/<meta[\s\S]*?>/gi, '')
  return withoutDanger.replace(/<\/?([a-zA-Z][a-zA-Z0-9:-]*)\b([^>]*)>/g, (full, tagName: string, attrs: string) => {
    const tag = tagName.toLowerCase()
    if (!ALLOWED_TAGS.has(tag)) return ''
    if (full.startsWith('</')) return `</${tag}>`
    const selfClosing = /\/>$/.test(full) || tag === 'br' || tag === 'hr' || tag === 'img'
    return `<${tag}${sanitizeAttributes(tag, attrs)}${selfClosing ? ' /' : ''}>`
  })
}

export function htmlToPlainText(input: string): string {
  return input
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, ' ')
    .trim()
}

export function looksLikeHtml(value: string): boolean {
  return /<\/?[a-z][\s\S]*>/i.test(value)
}
