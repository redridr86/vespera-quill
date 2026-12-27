import type { CyoaChoice } from '../types'

const DEMO_CHOICES = [
  { label: 'Step through the gate', text: 'I step through the Ashen Gate and keep my lantern high.' },
  { label: 'Ask who waits beyond', text: 'I call out and ask who is waiting on the other side.' },
  { label: 'Search the stones', text: 'I search the wet stones for a mark, a key, or a warning.' },
  { label: 'Hold and listen', text: 'I hold still and listen before I commit to a path.' },
  { label: 'Turn back for now', text: 'I turn back, but I keep the gate in sight.' },
]

export function clampChoiceCount(count: number): number {
  return Math.min(5, Math.max(2, Math.round(count) || 3))
}

export function parseCyoaChoices(raw: string, count: number): CyoaChoice[] {
  const limit = clampChoiceCount(count)
  const lines = raw.split('\n').map((line) => line.replace(/^\s*(?:\d+[\).\:-]|[-*])\s*/, '').trim()).filter(Boolean)
  const choices = lines.slice(0, limit).map((line, index) => {
    const split = line.split(/\s+[—\-:]\s+/)
    const label = (split[0] || `Choice ${index + 1}`).slice(0, 48)
    const text = split.slice(1).join(' — ') || line
    return { id: crypto.randomUUID(), label, text }
  })
  while (choices.length < limit) {
    const fallback = DEMO_CHOICES[choices.length % DEMO_CHOICES.length]
    choices.push({ id: crypto.randomUUID(), ...fallback })
  }
  return choices
}

export function demoCyoaChoices(count: number, seed = ''): CyoaChoice[] {
  const limit = clampChoiceCount(count)
  const start = Math.abs(hash(seed)) % DEMO_CHOICES.length
  return Array.from({ length: limit }, (_, index) => {
    const item = DEMO_CHOICES[(start + index) % DEMO_CHOICES.length]
    return { id: crypto.randomUUID(), ...item }
  })
}

export function cyoaPrompt(count: number): string {
  return `Offer exactly ${clampChoiceCount(count)} distinct player choices for what happens next. Put each choice on its own line as "Short label — the words the player would say or do". Do not number them.`
}

function hash(text: string): number {
  let value = 0
  for (let i = 0; i < text.length; i += 1) value = (value * 31 + text.charCodeAt(i)) >>> 0
  return value
}
