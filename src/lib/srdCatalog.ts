import { loadSrdCompendium, type SrdNamed } from './srd'
import type { SrdCollection, SrdOverride } from '../types'

export const SRD_COLLECTIONS: Array<{ id: SrdCollection; label: string }> = [
  { id: 'species', label: 'Species / Races' },
  { id: 'classes', label: 'Classes' },
  { id: 'subclasses', label: 'Subclasses' },
  { id: 'backgrounds', label: 'Backgrounds' },
  { id: 'spells', label: 'Spells' },
  { id: 'equipment', label: 'Equipment / Items' },
  { id: 'feats', label: 'Feats' },
  { id: 'magicItems', label: 'Magic Items' },
  { id: 'monsters', label: 'Monsters' },
  { id: 'conditions', label: 'Conditions' },
  { id: 'glossary', label: 'Rules Glossary' },
  { id: 'rules', label: 'Playing the Game' },
]

export interface SrdCatalogEntry extends SrdNamed {
  collection: SrdCollection
  custom?: boolean
  edited?: boolean
  [key: string]: unknown
}

function collectionItems(collection: SrdCollection): SrdNamed[] {
  const data = loadSrdCompendium()
  return data[collection] as SrdNamed[]
}

export function describeSrdEntry(entry: Record<string, unknown>): string {
  if (typeof entry.description === 'string' && entry.description.trim()) return entry.description
  const parts: string[] = []
  for (const [key, value] of Object.entries(entry)) {
    if (['id', 'name', 'collection', 'custom', 'edited'].includes(key)) continue
    if (value == null || value === '') continue
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
      parts.push(`${labelize(key)}: ${String(value)}`)
    } else if (Array.isArray(value)) {
      parts.push(`${labelize(key)}: ${value.map((item) => (typeof item === 'object' ? JSON.stringify(item) : String(item))).join(', ')}`)
    }
  }
  return parts.join('\n\n')
}

function labelize(key: string): string {
  return key.replace(/([A-Z])/g, ' $1').replace(/[-_]/g, ' ').replace(/^\w/, (c) => c.toUpperCase())
}

export function listSrdEntries(collection: SrdCollection, overrides: SrdOverride[] = []): SrdCatalogEntry[] {
  const deleted = new Set(overrides.filter((item) => item.collection === collection && item.deleted).map((item) => item.id))
  const overrideMap = new Map(overrides.filter((item) => item.collection === collection && !item.deleted).map((item) => [item.id, item]))
  const bundled = collectionItems(collection)
    .filter((item) => !deleted.has(item.id))
    .map((item) => {
      const override = overrideMap.get(item.id)
      const data = override ? { ...item, ...override.data } : { ...item }
      return {
        ...data,
        id: item.id,
        name: String(data.name ?? item.name),
        description: describeSrdEntry(data as Record<string, unknown>),
        collection,
        custom: Boolean(override?.custom),
        edited: Boolean(override && !override.custom),
      } as SrdCatalogEntry
    })
  const extras = overrides
    .filter((item) => item.collection === collection && item.custom && !item.deleted && !bundled.some((entry) => entry.id === item.id))
    .map((item) => ({
      ...item.data,
      id: item.id,
      name: String(item.data.name ?? item.id),
      description: describeSrdEntry(item.data),
      collection,
      custom: true,
      edited: true,
    } as SrdCatalogEntry))
  return [...bundled, ...extras].sort((a, b) => a.name.localeCompare(b.name))
}

export function getSrdEntry(collection: SrdCollection, id: string, overrides: SrdOverride[] = []): SrdCatalogEntry | null {
  return listSrdEntries(collection, overrides).find((item) => item.id === id) ?? null
}

export function searchCatalog(query: string, overrides: SrdOverride[] = [], limit = 40): SrdCatalogEntry[] {
  const q = query.trim().toLowerCase()
  if (!q) return []
  const hits: SrdCatalogEntry[] = []
  for (const collection of SRD_COLLECTIONS) {
    for (const item of listSrdEntries(collection.id, overrides)) {
      if (item.name.toLowerCase().includes(q) || item.id.includes(q) || (item.description ?? '').toLowerCase().includes(q)) {
        hits.push(item)
        if (hits.length >= limit) return hits
      }
    }
  }
  return hits
}

export function upsertSrdOverride(overrides: SrdOverride[], next: SrdOverride): SrdOverride[] {
  const rest = overrides.filter((item) => !(item.collection === next.collection && item.id === next.id))
  return [...rest, next]
}

export function editSrdEntry(overrides: SrdOverride[], collection: SrdCollection, id: string, data: Record<string, unknown>, custom = false): SrdOverride[] {
  return upsertSrdOverride(overrides, { collection, id, data: { ...data, id }, custom })
}

export function resetSrdEntry(overrides: SrdOverride[], collection: SrdCollection, id: string): SrdOverride[] {
  return overrides.filter((item) => !(item.collection === collection && item.id === id && !item.custom))
}

export function duplicateSrdEntry(overrides: SrdOverride[], entry: SrdCatalogEntry): { overrides: SrdOverride[]; entry: SrdCatalogEntry } {
  const id = `${entry.id}-homebrew-${Math.random().toString(36).slice(2, 8)}`
  const data = { ...entry, id, name: `${entry.name} (Homebrew)`, custom: true }
  const next = upsertSrdOverride(overrides, { collection: entry.collection, id, data, custom: true })
  return {
    overrides: next,
    entry: { ...data, collection: entry.collection, custom: true, edited: true, description: describeSrdEntry(data) } as SrdCatalogEntry,
  }
}

export function deleteCustomSrdEntry(overrides: SrdOverride[], collection: SrdCollection, id: string): SrdOverride[] {
  const existing = overrides.find((item) => item.collection === collection && item.id === id)
  if (existing?.custom) return overrides.filter((item) => !(item.collection === collection && item.id === id))
  return upsertSrdOverride(overrides, { collection, id, data: { id }, deleted: true })
}

export function applyActionFor(collection: SrdCollection): 'sheet' | 'inventory' | 'spell' | 'combat' | 'feature' | 'condition' {
  if (collection === 'equipment') return 'inventory'
  if (collection === 'spells') return 'spell'
  if (collection === 'monsters') return 'combat'
  if (collection === 'magicItems') return 'inventory'
  if (collection === 'feats' || collection === 'classes' || collection === 'subclasses') return 'feature'
  if (collection === 'conditions') return 'condition'
  return 'sheet'
}
