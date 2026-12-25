import type { Character, GameStats, Persona, RpgTreeId, TrackerField } from '../types'

export const RPG_TREES: Array<{ id: Exclude<RpgTreeId, 'auto'>; name: string; blurb: string; keywords: string[] }> = [
  { id: 'blade', name: 'Blade', blurb: 'front · damage', keywords: ['blade', 'sword', 'warrior', 'fighter', 'damage', 'berserker'] },
  { id: 'guard', name: 'Guard', blurb: 'front · tank', keywords: ['guard', 'tank', 'shield', 'defend', 'paladin', 'wall'] },
  { id: 'scout', name: 'Scout', blurb: 'front · speed, theft', keywords: ['scout', 'speed', 'theft', 'rogue', 'thief', 'sneak'] },
  { id: 'marksman', name: 'Marksman', blurb: 'back · bows, ammo', keywords: ['marksman', 'bow', 'ammo', 'archer', 'ranger', 'arrow'] },
  { id: 'channeler', name: 'Channeler', blurb: 'back · elements', keywords: ['channeler', 'mage', 'wizard', 'elements', 'spell', 'frost', 'fire'] },
  { id: 'hexer', name: 'Hexer', blurb: 'back · curses, drain', keywords: ['hexer', 'hex', 'curse', 'drain', 'warlock', 'witch'] },
  { id: 'mender', name: 'Mender', blurb: 'back · healing', keywords: ['mender', 'heal', 'healer', 'cleric', 'mend', 'restore'] },
  { id: 'herald', name: 'Herald', blurb: 'back · orders, songs', keywords: ['herald', 'bard', 'song', 'order', 'inspire', 'banner'] },
]

export const RPG_TRAITS = ['Damage', 'Tank', 'Speed', 'Theft', 'Bows', 'Ammo', 'Elements', 'Curses', 'Drain', 'Healing', 'Orders', 'Songs'] as const

export function emptyGameStats(): GameStats {
  return {
    enabled: false,
    iconMode: 'avatar',
    trackerFields: [],
    tree: 'auto',
    strongIn: [],
    weakIn: [],
    startingSheets: {},
  }
}

export function ensureGameStats(stats?: GameStats): GameStats {
  return {
    ...emptyGameStats(),
    ...stats,
    trackerFields: stats?.trackerFields ? stats.trackerFields.map((field) => ({ ...field })) : [],
    strongIn: stats?.strongIn ? [...stats.strongIn] : [],
    weakIn: stats?.weakIn ? [...stats.weakIn] : [],
    startingSheets: { ...(stats?.startingSheets ?? {}) },
  }
}

export function detectTreeFromDescription(text: string): Exclude<RpgTreeId, 'auto'> {
  const haystack = text.toLowerCase()
  let best: { id: Exclude<RpgTreeId, 'auto'>; score: number } = { id: 'blade', score: 0 }
  for (const tree of RPG_TREES) {
    const score = tree.keywords.reduce((sum, keyword) => sum + (haystack.includes(keyword) ? 1 : 0), 0)
    if (score > best.score) best = { id: tree.id, score }
  }
  return best.id
}

export function resolvedTree(stats: GameStats, description: string): Exclude<RpgTreeId, 'auto'> {
  return stats.tree === 'auto' ? detectTreeFromDescription(description) : stats.tree
}

export function treeLabel(id: RpgTreeId, description = ''): string {
  if (id === 'auto') {
    const detected = detectTreeFromDescription(description)
    const tree = RPG_TREES.find((item) => item.id === detected)
    return tree ? `Auto · ${tree.name}` : 'Auto'
  }
  return RPG_TREES.find((item) => item.id === id)?.name ?? id
}

export function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase()
}

export function cloneTrackerFields(fields: TrackerField[]): TrackerField[] {
  return fields.map((field) => ({ ...field, id: crypto.randomUUID() }))
}

export function copyTrackerFields(fields: TrackerField[]): TrackerField[] {
  return fields.map((field) => ({ ...field }))
}

export function gameStatsPromptBlock(owner: { name: string; description: string; gameStats?: GameStats }, chatFields?: TrackerField[]): string {
  const stats = ensureGameStats(owner.gameStats)
  if (!stats.enabled) return ''
  const tree = resolvedTree(stats, owner.description)
  const treeName = RPG_TREES.find((item) => item.id === tree)?.name ?? tree
  const fields = (chatFields ?? stats.trackerFields).map((field) => `${field.key}: ${field.value}`).join('; ')
  return [
    `${owner.name} roleplay stats are enabled.`,
    `Class tree: ${treeName}.`,
    stats.strongIn.length ? `Strong in: ${stats.strongIn.join(', ')}.` : '',
    stats.weakIn.length ? `Weak in: ${stats.weakIn.join(', ')}.` : '',
    fields ? `Tracker: ${fields}.` : '',
  ].filter(Boolean).join(' ')
}

export function withCharacterGameStats(character: Character): Character {
  return { ...character, gameStats: ensureGameStats(character.gameStats) }
}

export function withPersonaGameStats(persona: Persona): Persona {
  return { ...persona, gameStats: ensureGameStats(persona.gameStats) }
}
