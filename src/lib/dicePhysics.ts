import * as CANNON from 'cannon-es'
import { applyQuat, type Quat } from './diceGeometry'
import { faceNormals, solidForSides, type DieSolid } from './diceSolids'

export interface DieThrowSeed {
  position: [number, number, number]
  quaternion: Quat
  velocity: [number, number, number]
  angularVelocity: [number, number, number]
}

export interface SimulatedThrow {
  seed: DieThrowSeed
  landed: number
  frames: Array<{ position: [number, number, number]; quaternion: Quat }>
}

export function cannonShapeForSides(sides: number, percentile = false): CANNON.ConvexPolyhedron {
  const solid = solidForSides(sides, percentile)
  return new CANNON.ConvexPolyhedron({
    vertices: solid.vertices.map((vertex) => new CANNON.Vec3(vertex[0], vertex[1], vertex[2])),
    faces: solid.faces,
  })
}

export function readLandedFace(sides: number, rotation: Quat, percentile = false): number {
  const solid = solidForSides(sides === 100 ? 10 : sides, percentile || sides === 100)
  const normals = faceNormals(solid)
  if (solid.sides === 4) {
    let best = 0
    let bestY = Infinity
    normals.forEach((normal, index) => {
      const world = applyQuat(rotation, normal)
      if (world[1] < bestY) {
        bestY = world[1]
        best = index
      }
    })
    return solid.faceValues[best]
  }
  let best = 0
  let bestY = -Infinity
  normals.forEach((normal, index) => {
    const world = applyQuat(rotation, normal)
    if (world[1] > bestY) {
      bestY = world[1]
      best = index
    }
  })
  return solid.faceValues[best]
}

function randomSeed(rng: () => number): DieThrowSeed {
  return {
    position: [(rng() - 0.5) * 2.4, 4.1 + rng() * 1.6, (rng() - 0.5) * 2.2],
    quaternion: randomQuat(rng),
    velocity: [(rng() - 0.5) * 7, 1.1 + rng() * 1.5, (rng() - 0.5) * 6],
    angularVelocity: [(rng() - 0.5) * 18, (rng() - 0.5) * 18, (rng() - 0.5) * 18],
  }
}

function randomQuat(rng: () => number): Quat {
  const u1 = rng()
  const u2 = rng()
  const u3 = rng()
  const q = {
    x: Math.sqrt(1 - u1) * Math.sin(2 * Math.PI * u2),
    y: Math.sqrt(1 - u1) * Math.cos(2 * Math.PI * u2),
    z: Math.sqrt(u1) * Math.sin(2 * Math.PI * u3),
    w: Math.sqrt(u1) * Math.cos(2 * Math.PI * u3),
  }
  return q
}

function makeWorld(): CANNON.World {
  const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -22, 0) })
  world.allowSleep = true
  const ground = new CANNON.Body({ mass: 0, shape: new CANNON.Plane() })
  ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0)
  world.addBody(ground)
  const addWall = (x: number, z: number, yaw: number) => {
    const wall = new CANNON.Body({ mass: 0, shape: new CANNON.Plane() })
    wall.position.set(x, 0, z)
    wall.quaternion.setFromEuler(0, yaw, 0)
    world.addBody(wall)
  }
  addWall(-7.6, 0, Math.PI / 2)
  addWall(7.6, 0, -Math.PI / 2)
  addWall(0, -4.6, 0)
  addWall(0, 4.6, Math.PI)
  return world
}

export function simulateThrow(options: {
  sides: number
  percentile?: boolean
  seed: DieThrowSeed
  record?: boolean
  maxSteps?: number
}): SimulatedThrow {
  const world = makeWorld()
  const body = new CANNON.Body({
    mass: 1.1,
    shape: cannonShapeForSides(options.sides, options.percentile),
    position: new CANNON.Vec3(...options.seed.position),
    angularDamping: 0.18,
    linearDamping: 0.08,
  })
  body.quaternion.set(options.seed.quaternion.x, options.seed.quaternion.y, options.seed.quaternion.z, options.seed.quaternion.w)
  body.velocity.set(...options.seed.velocity)
  body.angularVelocity.set(...options.seed.angularVelocity)
  world.addBody(body)
  const frames: SimulatedThrow['frames'] = []
  const maxSteps = options.maxSteps ?? 220
  for (let step = 0; step < maxSteps; step += 1) {
    world.step(1 / 60)
    body.position.x = Math.max(-7.1, Math.min(7.1, body.position.x))
    body.position.z = Math.max(-4.1, Math.min(4.1, body.position.z))
    if (options.record && step % 2 === 0) {
      frames.push({
        position: [body.position.x, body.position.y, body.position.z],
        quaternion: { x: body.quaternion.x, y: body.quaternion.y, z: body.quaternion.z, w: body.quaternion.w },
      })
    }
    if (step > 40 && body.velocity.length() < 0.18 && body.angularVelocity.length() < 0.18) break
  }
  const landed = readLandedFace(options.sides === 100 || options.percentile ? 100 : options.sides, {
    x: body.quaternion.x,
    y: body.quaternion.y,
    z: body.quaternion.z,
    w: body.quaternion.w,
  }, options.percentile || options.sides === 100)
  return { seed: options.seed, landed, frames }
}

export function simulateUntilValue(options: {
  sides: number
  value: number
  percentile?: boolean
  rng?: () => number
  attempts?: number
}): SimulatedThrow {
  const rng = options.rng ?? Math.random
  const attempts = options.attempts ?? 160
  let last = simulateThrow({
    sides: options.sides,
    percentile: options.percentile,
    seed: randomSeed(rng),
    record: true,
  })
  if (last.landed === options.value) return last
  for (let i = 0; i < attempts; i += 1) {
    last = simulateThrow({
      sides: options.sides,
      percentile: options.percentile,
      seed: randomSeed(rng),
      record: true,
    })
    if (last.landed === options.value) return last
  }
  return last
}

export function mulberry32(seed: number): () => number {
  let t = seed >>> 0
  return () => {
    t += 0x6D2B79F5
    let r = Math.imul(t ^ (t >>> 15), 1 | t)
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r)
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
}

export type { DieSolid }
