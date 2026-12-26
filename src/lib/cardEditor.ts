import type { Character, Persona } from '../types'

export type CardSectionId =
  | 'basics'
  | 'personality'
  | 'appearance'
  | 'colors'
  | 'images'
  | 'greetings'
  | 'player'
  | 'conversation'
  | 'voice'
  | 'lorebook'
  | 'game-stats'
  | 'prompts'
  | 'details'

export const CARD_NAV: Array<{ group: string; items: Array<{ id: CardSectionId; label: string }> }> = [
  { group: 'WHO THEY ARE', items: [{ id: 'basics', label: 'Basics' }, { id: 'personality', label: 'Personality & story' }] },
  { group: 'HOW THEY LOOK', items: [{ id: 'appearance', label: 'Appearance' }, { id: 'colors', label: 'Colors' }, { id: 'images', label: 'Images' }] },
  { group: 'HOW THEY TALK', items: [{ id: 'greetings', label: 'Greetings & dialogue' }, { id: 'player', label: 'Player Setup' }, { id: 'conversation', label: 'Conversation' }, { id: 'voice', label: 'Voice' }] },
  { group: 'THEIR WORLD', items: [{ id: 'lorebook', label: 'Lorebook' }, { id: 'game-stats', label: 'Game stats' }] },
  { group: 'BEHIND THE SCENES', items: [{ id: 'prompts', label: 'Prompts & scripts' }, { id: 'details', label: 'Card details' }] },
]

export function tokenCount(text: string): number {
  const trimmed = text.trim()
  if (!trimmed) return 0
  return Math.max(1, Math.round(trimmed.length / 4))
}

export function personalityFilled(card: Partial<Character> & Partial<Persona>): number {
  return [card.summary, card.description, card.personality, card.scenario, card.exampleDialogue].filter((value) => String(value ?? '').trim()).length
}

export function sectionStatus(id: CardSectionId, card: Partial<Character> & Partial<Persona>): string {
  if (id === 'basics') return card.name?.trim() ? 'Done' : 'Empty'
  if (id === 'personality') return `${personalityFilled(card)} of 5`
  if (id === 'appearance') return card.appearance?.trim() ? 'Filled' : 'Empty'
  if (id === 'colors') return card.colors?.nameColor || card.colors?.dialogueColor || card.colors?.primary ? 'Set' : 'Empty'
  if (id === 'images') return `${(card.images?.length ?? 0) + (card.outfits?.length ?? 0) + (card.portrait ? 1 : 0)}`
  if (id === 'greetings') {
    const count = (card.greeting ? 1 : 0) + (card.alternateGreetings?.length ?? 0)
    return count ? String(count) : 'None'
  }
  if (id === 'player') return card.playerSetup?.trim() ? 'On' : 'Off'
  if (id === 'conversation') return card.conversation?.trim() ? 'Set' : 'Not set'
  if (id === 'voice') return card.voice?.trim() ? 'Set' : 'None'
  if (id === 'lorebook') return `${card.loreIds?.length ?? 0}`
  if (id === 'game-stats') return card.gameStats?.enabled ? 'On' : 'Off'
  if (id === 'prompts') return card.systemPrompt?.trim() ? '1' : 'None'
  return card.cardVersion || 'v1.0'
}

export function cardSearchHaystack(id: CardSectionId, label: string): string {
  return `${label} ${id}`.toLowerCase()
}
