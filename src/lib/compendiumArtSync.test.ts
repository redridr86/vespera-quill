import { describe, expect, it } from 'vitest'
import { applyCoverAndThumbnail, coverImageFor, thumbnailUrlFor } from './compendiumArt'

describe('compendium cover and thumbnail sync', () => {
  it('sets the same image as cover and thumbnail', () => {
    const record = applyCoverAndThumbnail({
      key: 'monsters:aboleth',
      coverId: 'img-1',
      thumbnailId: 'img-1',
      images: [
        { id: 'img-1', url: 'cover-a', prompt: 'a', createdAt: 1 },
        { id: 'img-2', url: 'cover-b', prompt: 'b', createdAt: 2 },
      ],
    }, 'img-2')
    expect(record.coverId).toBe('img-2')
    expect(record.thumbnailId).toBe('img-2')
    expect(coverImageFor(record)?.url).toBe('cover-b')
    expect(thumbnailUrlFor(record)).toBe('cover-b')
    expect(record.preferPreinstalled).toBe(false)
  })
})
