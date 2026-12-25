import type { BibleCard, Character, SecretFact } from '../types'

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9']+/i)
    .map((t) => t.trim())
    .filter((t) => t.length > 2)
}

export function cardMatchesContext(card: BibleCard, context: string): boolean {
  if (card.state === 'archived') return false
  if (card.state === 'pinned') return true
  const hay = context.toLowerCase()
  const keys = card.keywords.length ? card.keywords : tokenize(card.title)
  return keys.some((keyword) => hay.includes(keyword.toLowerCase()))
}

export function selectBibleCards(cards: BibleCard[], context: string): BibleCard[] {
  return cards.filter((card) => cardMatchesContext(card, context))
}

export function factVisibleTo(fact: SecretFact, characterId: string | undefined, asNarrator: boolean): boolean {
  if (asNarrator) return true
  if (!fact.knownBy.length) return true
  if (!characterId) return false
  return fact.knownBy.includes(characterId)
}

export function visibleSecrets(card: BibleCard, characterId: string | undefined, asNarrator: boolean): SecretFact[] {
  return card.secrets.filter((fact) => factVisibleTo(fact, characterId, asNarrator))
}

export function hiddenSecrets(card: BibleCard, characterId: string | undefined, asNarrator: boolean): SecretFact[] {
  if (asNarrator) return []
  return card.secrets.filter((fact) => !factVisibleTo(fact, characterId, asNarrator))
}

export interface PromptAssemblyInput {
  cards: BibleCard[]
  context: string
  speaker?: Character
  asNarrator?: boolean
}

export function buildBiblePrompt(input: PromptAssemblyInput): string {
  const asNarrator = Boolean(input.asNarrator)
  const selected = selectBibleCards(input.cards, input.context)
  if (!selected.length) return ''
  const lines: string[] = ['Story Bible (inject only what this speaker may know):']
  for (const card of selected) {
    lines.push(`## ${card.title} [${card.type}/${card.state}]`)
    lines.push(card.body)
    const known = visibleSecrets(card, input.speaker?.id, asNarrator)
    for (const fact of known) {
      lines.push(`Known fact: ${fact.text}`)
    }
    const hidden = hiddenSecrets(card, input.speaker?.id, asNarrator)
    if (hidden.length) {
      lines.push(`(${hidden.length} secret${hidden.length === 1 ? '' : 's'} withheld from ${input.speaker?.name ?? 'this speaker'}.)`)
    }
  }
  return lines.join('\n')
}

export function extractKeywordsFromText(title: string, body: string): string[] {
  const fromTitle = tokenize(title)
  const counts = new Map<string, number>()
  for (const token of tokenize(body)) counts.set(token, (counts.get(token) ?? 0) + 1)
  const frequent = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([word]) => word)
  return [...new Set([...fromTitle, ...frequent])].slice(0, 10)
}
