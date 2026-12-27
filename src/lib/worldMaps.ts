import type { MapPin, WorldMapRecord } from '../types'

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
