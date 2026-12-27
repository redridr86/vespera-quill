import type { Character, ChatMessage, ChatSession, ChatSwipe, Persona } from '../types'
import { scanGreetingImages } from './greetingImages'
import { createSwipe, migrateMessageSwipes } from './swipeImages'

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

export function greetingFingerprint(text: string): string {
  let next = text
    .replace(/!\[[^\]]*\]\([^)]+\)/g, '{{IMG}}')
    .replace(/<img\b[^>]*>/gi, '{{IMG}}')
  const urls = new Set(scanGreetingImages(next).map((hit) => hit.url))
  for (const match of next.matchAll(/(?:https?:\/\/[^\s"'<>]+|\/api\/library\/images\/[^\s"'<>]+|\.\/api\/library\/images\/[^\s"'<>]+|data:image\/[^\s"'<>]+)/gi)) {
    urls.add(match[0].replace(/[),.;]+$/, ''))
  }
  for (const url of urls) next = next.split(url).join('{{IMG}}')
  return next.replace(/\s+/g, ' ').trim()
}

export function refreshGreetingMessage(
  message: ChatMessage,
  character: Character | undefined,
  persona: Persona | null,
): ChatMessage {
  if (!message.greeting || !character) return message
  const names = { user: persona?.name || 'You', char: character.name }
  const filled = characterGreetingList(character).map((item) => fillGreetingMacros(item, names))
  if (!filled.length) return message
  const migrated = migrateMessageSwipes(message)
  const swipes = (migrated.swipes ?? []).map((swipe, index) => {
    const byIndex = filled[index]
    if (byIndex && greetingFingerprint(swipe.content) === greetingFingerprint(byIndex)) {
      return swipe.content === byIndex ? swipe : { ...swipe, content: byIndex }
    }
    const match = filled.find((item) => greetingFingerprint(item) === greetingFingerprint(swipe.content))
    if (match && swipe.content !== match) return { ...swipe, content: match }
    return swipe
  })
  return migrateMessageSwipes({ ...migrated, swipes })
}

export function refreshChatGreetingMessages(
  chat: ChatSession,
  characters: Character[],
  personas: Persona[],
): ChatSession {
  const persona = personas.find((item) => item.id === chat.personaId) ?? personas[0] ?? null
  const messages = chat.messages.map((message) => {
    const character = characters.find((item) => item.id === message.speakerId)
      ?? characters.find((item) => chat.characterIds.includes(item.id))
    return refreshGreetingMessage(message, character, persona)
  })
  return { ...chat, messages }
}
