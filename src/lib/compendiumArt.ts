import type { CompendiumArtRecord } from '../types'

export interface PreinstalledArtManifest {
  version: number
  count: number
  files: Record<string, string>
}

export type ResolvedArtSource = 'user' | 'preinstalled' | 'fallback'

export interface ResolvedCompendiumArt {
  url?: string
  source: ResolvedArtSource
  preinstalledUrl?: string
}

export function coverImageFor(record?: CompendiumArtRecord) {
  if (!record?.images.length) return undefined
  return record.images.find((image) => image.id === (record.thumbnailId ?? record.coverId)) ?? record.images[0]
}

export function thumbnailUrlFor(record?: CompendiumArtRecord): string | undefined {
  return coverImageFor(record)?.url
}

export function applyCoverAndThumbnail(record: CompendiumArtRecord, imageId: string): CompendiumArtRecord {
  return { ...record, coverId: imageId, thumbnailId: imageId, preferPreinstalled: false }
}

export function artFileFor(collection: string, id: string): string {
  const folder = collection === 'magicItems' ? 'magic-items' : collection
  return `${folder}__${id}.webp`
}

export function preinstalledArtUrl(collection: string, id: string, manifest?: PreinstalledArtManifest | null): string | undefined {
  const key = `${collection}:${id}`
  const filename = manifest?.files?.[key] ?? artFileFor(collection, id)
  if (manifest && !manifest.files?.[key]) return undefined
  return `/api/compendium-art/${filename}`
}

export function resolveCompendiumArt(
  collection: string,
  id: string,
  record?: CompendiumArtRecord,
  manifest?: PreinstalledArtManifest | null,
): ResolvedCompendiumArt {
  const preinstalledUrl = preinstalledArtUrl(collection, id, manifest)
  const userUrl = record?.preferPreinstalled ? undefined : thumbnailUrlFor(record)
  if (userUrl) return { url: userUrl, source: 'user', preinstalledUrl }
  if (preinstalledUrl) return { url: preinstalledUrl, source: 'preinstalled', preinstalledUrl }
  return { source: 'fallback', preinstalledUrl }
}

export async function loadPreinstalledArtManifest(): Promise<PreinstalledArtManifest> {
  const urls = ['/api/compendium-art/manifest.json', './compendium-art/manifest.json']
  for (const url of urls) {
    try {
      const res = await fetch(url)
      if (!res.ok) continue
      const data = await res.json() as PreinstalledArtManifest
      if (data?.files) return data
    } catch {
      // try the next location
    }
  }
  return { version: 1, count: 0, files: {} }
}
