import type { BackgroundAsset, WeatherKind } from '../types'

export function createBackground(partial: Partial<BackgroundAsset> & { url: string; name: string }): BackgroundAsset {
  return {
    id: partial.id ?? crypto.randomUUID(),
    name: partial.name,
    url: partial.url,
    place: partial.place ?? '',
    tags: partial.tags ?? [],
    source: partial.source ?? 'upload',
    prompt: partial.prompt,
    negative: partial.negative,
    createdAt: partial.createdAt ?? Date.now(),
  }
}

export function matchBackground(backgrounds: BackgroundAsset[], location: string): BackgroundAsset | undefined {
  const needle = location.trim().toLowerCase()
  if (!needle) return undefined
  return backgrounds.find((item) => item.place.toLowerCase() === needle)
    ?? backgrounds.find((item) => item.tags.some((tag) => tag.toLowerCase() === needle) || item.name.toLowerCase().includes(needle) || item.place.toLowerCase().includes(needle))
}

export function weatherClass(kind: WeatherKind | undefined, enabled: boolean): string {
  if (!enabled || !kind || kind === 'clear') return ''
  return `weather-${kind}`
}
