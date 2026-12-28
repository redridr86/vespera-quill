import type { MapPin, MapPinDraft, WorldMapRecord } from '../types'

export function emptyWorldMap(worldId: string): WorldMapRecord {
  return { worldId, imageUrl: '', pins: [] }
}

export function addMapPin(map: WorldMapRecord, pin: Omit<MapPin, 'id'> & { id?: string }): WorldMapRecord {
  return {
    ...map,
    pins: [...map.pins, { id: pin.id ?? crypto.randomUUID(), name: pin.name, x: pin.x, y: pin.y, notes: pin.notes }],
  }
}

export function discoverPlace(map: WorldMapRecord, name: string, notes = ''): WorldMapRecord {
  if (map.pins.some((pin) => pin.name.toLowerCase() === name.toLowerCase())) return map
  const index = map.pins.length
  return addMapPin(map, {
    name,
    notes,
    x: 18 + ((index * 17) % 64),
    y: 22 + ((index * 13) % 56),
  })
}

export function pinDraftFromProposal(pin: { name: string; notes?: string; x?: number; y?: number }, index: number): MapPinDraft {
  return {
    id: crypto.randomUUID(),
    name: pin.name.trim().slice(0, 64),
    notes: (pin.notes ?? '').trim().slice(0, 140),
    x: clampPercent(pin.x, 18 + ((index * 17) % 64)),
    y: clampPercent(pin.y, 22 + ((index * 13) % 56)),
  }
}

function clampPercent(value: number | undefined, fallback: number): number {
  const n = Number(value)
  if (!Number.isFinite(n)) return fallback
  return Math.min(92, Math.max(8, n))
}
