import type { Character, HomebrewEntry, StoryCard, World, WorldPack } from '../types'

export function exportWorldPack(input: {
  world: World
  characters: Character[]
  cards: StoryCard[]
  homebrew: HomebrewEntry[]
}): WorldPack {
  return {
    format: 'vespera-quill-pack',
    version: 1,
    name: input.world.name,
    description: input.world.tagline,
    ruleset: input.world.ruleset,
    world: input.world,
    characters: input.characters,
    cards: input.cards,
    homebrew: input.homebrew.filter((entry) => entry.worldId === input.world.id),
  }
}

export function parseWorldPack(raw: unknown): WorldPack {
  const pack = raw as WorldPack
  if (!pack || pack.format !== 'vespera-quill-pack') {
    throw new Error('Not a Vespera Quill World Pack (.vqpack.json).')
  }
  return pack
}

export function downloadJson(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
