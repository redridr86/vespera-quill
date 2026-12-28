export const SUPPORTED_DIE_SIDES = [4, 6, 8, 10, 12, 20, 100] as const
export type SupportedDieSides = (typeof SUPPORTED_DIE_SIDES)[number]

export interface FaceDef {
  value: number
  normal: [number, number, number]
}

export interface Quat {
  x: number
  y: number
  z: number
  w: number
}

function normalize(v: [number, number, number]): [number, number, number] {
  const mag = Math.hypot(v[0], v[1], v[2]) || 1
  return [v[0] / mag, v[1] / mag, v[2] / mag]
}

function face(value: number, normal: [number, number, number]): FaceDef {
  return { value, normal: normalize(normal) }
}

export function physicalSides(sides: number): number {
  if (sides === 100) return 10
  if (SUPPORTED_DIE_SIDES.includes(sides as SupportedDieSides) || sides === 10) return sides === 100 ? 10 : sides
  if (sides <= 4) return 4
  if (sides <= 6) return 6
  if (sides <= 8) return 8
  if (sides <= 10) return 10
  if (sides <= 12) return 12
  return 20
}

export function facesForSides(sides: number): FaceDef[] {
  const shape = sides === 100 ? 10 : physicalSides(sides)
  if (shape === 4) {
    return [
      face(1, [1, 1, 1]),
      face(2, [1, -1, -1]),
      face(3, [-1, 1, -1]),
      face(4, [-1, -1, 1]),
    ]
  }
  if (shape === 6) {
    return [
      face(1, [0, 1, 0]),
      face(6, [0, -1, 0]),
      face(2, [0, 0, 1]),
      face(5, [0, 0, -1]),
      face(3, [1, 0, 0]),
      face(4, [-1, 0, 0]),
    ]
  }
  if (shape === 8) {
    const normals: Array<[number, number, number]> = []
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) normals.push([x, y, z])
    return normals.map((normal, index) => face(index + 1, normal))
  }
  if (shape === 10) {
    return Array.from({ length: 10 }, (_, index) => {
      const angle = (index / 10) * Math.PI * 2
      const up = index < 5
      const value = sides === 100 ? index : (index === 0 ? 10 : index)
      return face(value, [Math.cos(angle), up ? 0.72 : -0.72, Math.sin(angle)])
    })
  }
  if (shape === 12) {
    const phi = (1 + Math.sqrt(5)) / 2
    const normals: Array<[number, number, number]> = [
      [0, 1, phi], [0, 1, -phi], [0, -1, phi], [0, -1, -phi],
      [1, phi, 0], [1, -phi, 0], [-1, phi, 0], [-1, -phi, 0],
      [phi, 0, 1], [phi, 0, -1], [-phi, 0, 1], [-phi, 0, -1],
    ]
    return normals.map((normal, index) => face(index + 1, normal))
  }
  const phi = (1 + Math.sqrt(5)) / 2
  const inv = 1 / phi
  const normals: Array<[number, number, number]> = []
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) normals.push([x, y, z])
  for (const y of [-inv, inv]) for (const z of [-phi, phi]) normals.push([0, y, z])
  for (const x of [-inv, inv]) for (const y of [-phi, phi]) normals.push([x, y, 0])
  for (const x of [-phi, phi]) for (const z of [-inv, inv]) normals.push([x, 0, z])
  return normals.map((normal, index) => face(index + 1, normal))
}

export function applyQuat(q: Quat, v: [number, number, number]): [number, number, number] {
  const ix = q.w * v[0] + q.y * v[2] - q.z * v[1]
  const iy = q.w * v[1] + q.z * v[0] - q.x * v[2]
  const iz = q.w * v[2] + q.x * v[1] - q.y * v[0]
  const iw = -q.x * v[0] - q.y * v[1] - q.z * v[2]
  return [
    ix * q.w + iw * -q.x + iy * -q.z - iz * -q.y,
    iy * q.w + iw * -q.y + iz * -q.x - ix * -q.z,
    iz * q.w + iw * -q.z + ix * -q.y - iy * -q.x,
  ]
}

export function readTopFace(sides: number, rotation: Quat): number {
  const faces = facesForSides(sides)
  let best = faces[0]
  let bestY = -Infinity
  for (const item of faces) {
    const world = applyQuat(rotation, item.normal)
    if (world[1] > bestY) {
      bestY = world[1]
      best = item
    }
  }
  return best.value
}

function quatFromAxisAngle(axis: [number, number, number], angle: number): Quat {
  const n = normalize(axis)
  const s = Math.sin(angle / 2)
  return { x: n[0] * s, y: n[1] * s, z: n[2] * s, w: Math.cos(angle / 2) }
}

function multiplyQuat(a: Quat, b: Quat): Quat {
  return {
    w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
    x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
    y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
    z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
  }
}

export function quaternionForValue(sides: number, value: number): Quat {
  const faces = facesForSides(sides)
  const mapped = sides === 100 ? value % 10 : value
  const target = faces.find((item) => item.value === mapped) ?? faces[0]
  const from = target.normal
  const to: [number, number, number] = [0, 1, 0]
  const axis: [number, number, number] = [
    from[1] * to[2] - from[2] * to[1],
    from[2] * to[0] - from[0] * to[2],
    from[0] * to[1] - from[1] * to[0],
  ]
  const dot = Math.max(-1, Math.min(1, from[0] * to[0] + from[1] * to[1] + from[2] * to[2]))
  if (Math.hypot(axis[0], axis[1], axis[2]) < 1e-6) {
    return dot > 0 ? { x: 0, y: 0, z: 0, w: 1 } : quatFromAxisAngle([1, 0, 0], Math.PI)
  }
  return quatFromAxisAngle(axis, Math.acos(dot))
}

export function snapRotationToValue(sides: number, value: number, spin = 0): Quat {
  const aligned = quaternionForValue(sides, value)
  if (!spin) return aligned
  return multiplyQuat(quatFromAxisAngle([0, 1, 0], spin), aligned)
}

export function d100Parts(total: number): { tens: number; units: number } {
  const value = ((total % 100) + 100) % 100
  if (total === 100 || value === 0) return { tens: 0, units: 0 }
  return { tens: Math.floor(value / 10), units: value % 10 }
}

export function d100Total(tens: number, units: number): number {
  const value = (tens % 10) * 10 + (units % 10)
  return value === 0 ? 100 : value
}
