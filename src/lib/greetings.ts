import type { Character, ChatMessage, ChatSwipe, Persona } from '../types'
import { createSwipe } from './swipeImages'

export function fillGreetingMacros(text: string, names: { user: string; char: string }): string {
  return text
    .replace(/\{\{\s*user\s*\}\}/gi, names.user)
    .replace(/\{\{\s*char\s*\}\}/gi, names.char)
    .replace(/<user>/gi, names.user)
    .replace(/<bot>/gi, names.char)
    .replace(/<char>/gi, names.char)
}

export function characterGreetingList(character: Pick<Character, 'greeting' | 'alternateGreetings'>): string[] {
  const first = (character.greeting ?? '').trim() ? character.greeting : ''
  const alts = (character.alternateGreetings ?? []).filter((item) => item.trim())
  const list = [first, ...alts].filter((item, index, all) => item && all.indexOf(item) === index)
  return list
}

export function greetingTitle(text: string, index: number): string {
  const named = /^\s*(?:\*\*([^*\n]{1,80})\*\*|\(([^()\n]{1,80})\))/.exec(text)
  if (named) return (named[1] ?? named[2] ?? '').trim()
  const firstLine = text.replace(/[*_"]/g, '').trim().split('\n')[0] ?? ''
  if (firstLine && firstLine.length <= 80) return firstLine
  return `Greeting ${index + 1}`
}

export function greetingPreview(text: string): string {
  return text.replace(/\s+/g, ' ').trim().slice(0, 220)
}

export function seedCharacterGreeting(options: {
  character: Character
  persona: Persona | null
  greetingIndex?: number
  now: number
  modeHint?: ChatMessage['modeHint']
}): ChatMessage | null {
  const greetings = characterGreetingList(options.character)
  if (!greetings.length) return null
  const names = { user: options.persona?.name || 'You', char: options.character.name }
  const filled = greetings.map((item) => fillGreetingMacros(item, names))
  const index = Math.min(Math.max(0, options.greetingIndex ?? 0), filled.length - 1)
  const swipes: ChatSwipe[] = filled.map((content) => createSwipe(content, { createdAt: options.now }))
  return {
    id: crypto.randomUUID(),
    role: 'assistant',
    speakerId: options.character.id,
    speakerName: options.character.name,
    content: filled[index],
    createdAt: options.now,
    modeHint: options.modeHint,
    swipes,
    activeSwipeIndex: index,
    greeting: true,
  }
}
