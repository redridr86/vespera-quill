import { describe, expect, it } from 'vitest'
import { isSafeLibraryId, libraryFolderName, libraryItemPath, slugify } from './libraryPaths'
import { APP_VERSION } from '../version'

describe('library paths', () => {
  it('builds per-item folders from slug and id', () => {
    expect(slugify('Lyria Ashenwood')).toBe('lyria-ashenwood')
    expect(libraryFolderName('Lyria Ashenwood', 'ally-lyria')).toBe('lyria-ashenwood-allylyri')
    expect(libraryItemPath('characters', 'pc-garrick')).toBe('library/characters/pc-garrick')
    expect(isSafeLibraryId('pc-garrick')).toBe(true)
    expect(isSafeLibraryId('../escape')).toBe(false)
  })
})

describe('app version', () => {
  it('keeps version 0.0.4', () => {
    expect(APP_VERSION).toBe('0.0.4')
  })
})
