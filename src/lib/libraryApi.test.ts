/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const memory = new Map<string, { record: unknown; blob?: Blob }>()

vi.mock('./libraryStore', () => ({
  idbList: async (kind: string) => [...memory.values()].map((item) => item.record as { kind?: string }).filter((record) => record.kind === kind),
  idbGetBlob: async (kind: string, id: string) => memory.get(`${kind}:${id}`)?.blob ?? null,
  idbPut: async (record: { kind: string; id: string }, blob?: Blob) => {
    memory.set(`${record.kind}:${record.id}`, { record, blob })
  },
  idbDelete: async (kind: string, id: string) => {
    memory.delete(`${kind}:${id}`)
  },
}))

describe('library fallback and seeding', () => {
  beforeEach(() => {
    memory.clear()
    vi.resetModules()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('falls back to IndexedDB when /api/library is unavailable and still saves imports', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => {
      throw new TypeError('Failed to fetch')
    }))
    const api = await import('./libraryApi')
    api.resetLibraryBridgeCache()
    expect(await api.libraryBridgeMode()).toBe('indexeddb')
    const saved = await api.saveLibraryItem('characters', {
      id: 'pc-garrick',
      name: 'Garrick of Thornvale',
      meta: { name: 'Garrick of Thornvale', description: 'Warrior' },
    })
    expect(saved.id).toBe('pc-garrick')
    const listed = await api.listLibrary('characters')
    expect(listed.map((item) => item.name)).toContain('Garrick of Thornvale')
    const imported = await api.saveLibraryItem('personas', {
      name: 'Imported Persona',
      meta: { name: 'Imported Persona', description: 'From a card' },
    })
    expect((await api.listLibrary('personas')).some((item) => item.id === imported.id)).toBe(true)
  })

  it('uses the filesystem bridge when /api/library is healthy', async () => {
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo) => {
      const url = String(input)
      if (url.includes('/api/library/status')) {
        return new Response(JSON.stringify({ ok: true, bridge: 'filesystem' }), { status: 200 })
      }
      if (url.endsWith('/api/library/characters') || url.includes('/api/library/characters?')) {
        return new Response(JSON.stringify({
          items: [{ id: 'ally-lyria', kind: 'characters', folder: 'ally-lyria', meta: { name: 'Lyria Ashenwood' } }],
        }), { status: 200 })
      }
      return new Response(JSON.stringify({ ok: true }), { status: 200 })
    }))
    const api = await import('./libraryApi')
    api.resetLibraryBridgeCache()
    expect(await api.libraryBridgeMode()).toBe('filesystem')
    const listed = await api.listLibrary('characters')
    expect(listed[0]?.name).toBe('Lyria Ashenwood')
  })
})
