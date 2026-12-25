import type { CompendiumArtRecord } from '../types'

export function coverImageFor(record?: CompendiumArtRecord) {
  if (!record?.images.length) return undefined
  return record.images.find((image) => image.id === (record.thumbnailId ?? record.coverId)) ?? record.images[0]
}

export function thumbnailUrlFor(record?: CompendiumArtRecord): string | undefined {
  return coverImageFor(record)?.url
}

export function applyCoverAndThumbnail(record: CompendiumArtRecord, imageId: string): CompendiumArtRecord {
  return { ...record, coverId: imageId, thumbnailId: imageId }
}
