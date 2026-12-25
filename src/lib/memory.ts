import type { Character, StoryCard } from '../types'

export function smartTriggerCards(cards: StoryCard[], context: string): StoryCard[] {
  const haystack = context.toLowerCase()
  return cards.filter((card) => {
    if (card.state === 'archived') return false
    if (card.state === 'pinned') return true
    if (card.state !== 'smart') return false
    const keys = [...card.keywords, card.title].map((k) => k.toLowerCase()).filter(Boolean)
    return keys.some((key) => haystack.includes(key))
  })
}

export function visibleFactsForCharacter(card: StoryCard, characterId: string | null): string[] {
  const facts: string[] = []
  const publicBody = card.body.trim()
  if (publicBody) {
    if (!card.knownBy.length || (characterId && card.knownBy.includes(characterId))) {
      facts.push(publicBody)
    }
  }
  for (const secret of card.secrets) {
    if (!secret.knownBy.length || (characterId && secret.knownBy.includes(characterId))) {
      facts.push(secret.text)
    }
  }
  return facts
}

export function buildWhoKnowsWhatBlock(cards: StoryCard[], speaker: Character | null, context: string): string {
  const active = smartTriggerCards(cards, context)
  const lines: string[] = []
  for (const card of active) {
    const facts = visibleFactsForCharacter(card, speaker?.id ?? null)
    if (!facts.length) continue
    lines.push(`## ${card.title} (${card.kind})`)
    for (const fact of facts) lines.push(`- ${fact}`)
  }
  if (!lines.length) return 'No Story Bible cards are currently in scope for this speaker.'
  const speakerName = speaker?.name ?? 'the narrator'
  return `Story Bible facts known to ${speakerName}:\n${lines.join('\n')}`
}

export function extractKeywords(text: string): string[] {
  return Array.from(
    new Set(
      text
        .toLowerCase()
        .split(/[^a-z0-9']+/i)
        .filter((word) => word.length > 4),
    ),
  ).slice(0, 12)
}
