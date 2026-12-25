import type { World, WorldPack } from '../types'

export function isWorldPack(value: unknown): value is WorldPack {
  if (!value || typeof value !== 'object') return false
  const v = value as WorldPack
  return v.format === 'vespera-quill-world-pack' && Array.isArray(v.characters) && Array.isArray(v.bible)
}

export function worldToPack(world: World): WorldPack {
  return {
    format: 'vespera-quill-world-pack',
    version: 1,
    id: `pack_${world.id}`,
    name: world.name,
    description: world.tagline,
    ruleset: world.ruleset,
    characters: world.characters,
    bible: world.bible,
    homebrew: world.homebrew,
  }
}

export function downloadJson(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
