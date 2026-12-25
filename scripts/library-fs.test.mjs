import { mkdtemp, readFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  deleteLibraryItem,
  ensureLibraryDirs,
  listLibraryItems,
  readLibraryItem,
  writeLibraryItem,
  mimeTypeFor,
} from './library-fs.mjs'

const temps = []

afterEach(async () => {
  await Promise.all(temps.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

describe('library filesystem bridge', () => {
  it('creates category folders and per-item directories', async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), 'vq-lib-'))
    temps.push(root)
    await ensureLibraryDirs(root)
    const saved = await writeLibraryItem(root, 'characters', 'lyria-ashenwood-allylyri', {
      meta: { name: 'Lyria Ashenwood', description: 'An elf mage.' },
      imageBase64: Buffer.from('portrait-bytes').toString('base64'),
      imageName: 'portrait.png',
    })
    expect(saved.meta.name).toBe('Lyria Ashenwood')
    const listed = await listLibraryItems(root, 'characters')
    expect(listed).toHaveLength(1)
    const loaded = await readLibraryItem(root, 'characters', 'lyria-ashenwood-allylyri')
    expect(loaded.imageName).toBe('portrait.png')
    const meta = JSON.parse(await readFile(path.join(root, 'library/characters/lyria-ashenwood-allylyri/meta.json'), 'utf8'))
    expect(meta.description).toContain('elf mage')
    await deleteLibraryItem(root, 'characters', 'lyria-ashenwood-allylyri')
    expect(await listLibraryItems(root, 'characters')).toHaveLength(0)
  })

  it('serves generated svg and png files with image content types', () => {
    expect(mimeTypeFor('image.svg')).toBe('image/svg+xml')
    expect(mimeTypeFor('image.png')).toBe('image/png')
  })
})
