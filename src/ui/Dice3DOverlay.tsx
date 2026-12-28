import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import * as CANNON from 'cannon-es'
import type { DiceRoll } from '../types'
import { d100Parts } from '../lib/diceGeometry'
import { cannonShapeForSides, readLandedFace, simulateUntilValue } from '../lib/dicePhysics'
import { faceNormals, solidForSides } from '../lib/diceSolids'

interface DieActor {
  mesh: THREE.Mesh
  body: CANNON.Body
  frames: Array<{ position: [number, number, number]; quaternion: { x: number; y: number; z: number; w: number } }>
  landed: number
}

export function Dice3DOverlay({ roll, sounds, onSettled }: { roll: DiceRoll; sounds: boolean; onSettled: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const width = window.innerWidth
    const height = window.innerHeight
    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: false, antialias: true })
    } catch {
      onSettled()
      return
    }
    renderer.setSize(width, height, false)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setClearColor(0x120e0b, 1)
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100)
    camera.position.set(0, 12.5, 7.5)
    camera.lookAt(0, 0.2, 0)
    scene.add(new THREE.AmbientLight(0xffffff, 0.95))
    const key = new THREE.DirectionalLight(0xffe6b0, 1.35)
    key.position.set(5, 12, 6)
    scene.add(key)
    const table = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 10),
      new THREE.MeshStandardMaterial({ color: 0x2a1d14, roughness: 0.9, metalness: 0.04 }),
    )
    table.rotation.x = -Math.PI / 2
    scene.add(table)

    const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -22, 0) })
    world.allowSleep = true
    const ground = new CANNON.Body({ mass: 0, shape: new CANNON.Plane() })
    ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0)
    world.addBody(ground)
    const wallMat = new CANNON.Material('wall')
    const dieMat = new CANNON.Material('die')
    world.addContactMaterial(new CANNON.ContactMaterial(wallMat, dieMat, { friction: 0.4, restitution: 0.32 }))
    const addWall = (x: number, z: number, yaw: number) => {
      const wall = new CANNON.Body({ mass: 0, material: wallMat, shape: new CANNON.Plane() })
      wall.position.set(x, 0, z)
      wall.quaternion.setFromEuler(0, yaw, 0)
      world.addBody(wall)
    }
    addWall(-7.6, 0, Math.PI / 2)
    addWall(7.6, 0, -Math.PI / 2)
    addWall(0, -4.6, 0)
    addWall(0, 4.6, Math.PI)

    const visualRolls = roll.rolls.flatMap((item) => {
      if (item.sides !== 100) return [{ sides: item.sides, value: item.value, percentile: false }]
      const parts = d100Parts(item.value)
      return [
        { sides: 100, value: parts.tens, percentile: true },
        { sides: 10, value: parts.units === 0 && parts.tens === 0 ? 10 : parts.units, percentile: false },
      ]
    })
    const actors: DieActor[] = visualRolls.map((item, index) => {
      const simulated = simulateUntilValue({
        sides: item.sides === 100 ? 10 : item.sides,
        value: item.value,
        percentile: item.percentile,
      })
      const mesh = makeDieMesh(item.sides === 100 ? 10 : item.sides, item.percentile)
      const start = simulated.frames[0]
      mesh.position.set(start?.position[0] ?? (index - visualRolls.length / 2) * 1.6, start?.position[1] ?? 4.2, start?.position[2] ?? 0)
      scene.add(mesh)
      const body = new CANNON.Body({
        mass: 1.1,
        material: dieMat,
        shape: cannonShapeForSides(item.sides === 100 ? 10 : item.sides, item.percentile),
        position: new CANNON.Vec3(mesh.position.x, mesh.position.y, mesh.position.z),
        angularDamping: 0.18,
        linearDamping: 0.08,
      })
      world.addBody(body)
      return { mesh, body, frames: simulated.frames, landed: simulated.landed }
    })

    if (sounds) playDiceSound()
    let frame = 0
    let settledAt = 0
    let playIndex = 0
    const started = performance.now()
    const tick = (now: number) => {
      const playing = actors.some((actor) => playIndex < actor.frames.length)
      if (playing) {
        for (const actor of actors) {
          const sample = actor.frames[Math.min(playIndex, actor.frames.length - 1)]
          if (!sample) continue
          actor.mesh.position.set(sample.position[0], sample.position[1], sample.position[2])
          actor.mesh.quaternion.set(sample.quaternion.x, sample.quaternion.y, sample.quaternion.z, sample.quaternion.w)
          actor.body.position.set(sample.position[0], sample.position[1], sample.position[2])
          actor.body.quaternion.set(sample.quaternion.x, sample.quaternion.y, sample.quaternion.z, sample.quaternion.w)
        }
        playIndex += 1
      } else if (!settledAt) {
        settledAt = now
        canvas.dataset.landedFaces = actors.map((actor) => String(actor.landed)).join(',')
        canvas.dataset.physics = 'convex'
      }
      renderer.render(scene, camera)
      if (settledAt && now - settledAt > 900) {
        const t = Math.min(1, (now - settledAt - 900) / 450)
        actors.forEach((actor, index) => {
          actor.mesh.position.x += (-6.2 + index * 1.1 - actor.mesh.position.x) * 0.18
          actor.mesh.position.z += (3.6 - actor.mesh.position.z) * 0.18
          actor.mesh.position.y += (0.7 - actor.mesh.position.y) * 0.18
        })
        renderer.render(scene, camera)
        if (t >= 1) {
          onSettled()
          return
        }
      }
      if (!settledAt && now - started > 5200) {
        settledAt = now
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    const failSafe = window.setTimeout(() => onSettled(), 7200)
    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(failSafe)
      renderer.dispose()
    }
  }, [roll, sounds, onSettled])

  return (
    <div className="dice-3d-overlay" data-testid="dice-3d-overlay">
      <canvas ref={canvasRef} data-testid="dice-3d-canvas" />
    </div>
  )
}

function makeDieMesh(sides: number, percentile: boolean): THREE.Mesh {
  const solid = solidForSides(sides, percentile)
  const geometry = geometryFromSolid(solid.vertices, solid.faces)
  const material = new THREE.MeshStandardMaterial({
    color: percentile ? 0x6a4a28 : 0x3d3260,
    roughness: 0.38,
    metalness: 0.18,
    flatShading: true,
  })
  const mesh = new THREE.Mesh(geometry, material)
  const normals = faceNormals(solid)
  solid.faceValues.forEach((value, index) => {
    const sprite = makeNumberSprite(String(value), percentile)
    const normal = new THREE.Vector3(...normals[index]).normalize()
    sprite.position.copy(normal.clone().multiplyScalar(0.72))
    sprite.lookAt(normal.clone().multiplyScalar(2))
    mesh.add(sprite)
  })
  return mesh
}

function geometryFromSolid(vertices: Array<[number, number, number]>, faces: number[][]): THREE.BufferGeometry {
  const positions: number[] = []
  for (const face of faces) {
    for (let i = 1; i < face.length - 1; i += 1) {
      for (const index of [face[0], face[i], face[i + 1]]) {
        positions.push(...vertices[index])
      }
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.computeVertexNormals()
  return geometry
}

function makeNumberSprite(text: string, percentile: boolean): THREE.Sprite {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = 'rgba(0,0,0,0)'
  ctx.fillRect(0, 0, 128, 128)
  ctx.fillStyle = '#f0d7a2'
  ctx.font = 'bold 64px Georgia'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(percentile && text !== '0' ? `${text}0` : text, 64, 68)
  const texture = new THREE.CanvasTexture(canvas)
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true })
  const sprite = new THREE.Sprite(material)
  sprite.scale.set(0.5, 0.5, 0.5)
  return sprite
}

function playDiceSound() {
  try {
    const ctx = new AudioContext()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.value = 160 + Math.random() * 90
    gain.gain.value = 0.045
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.14)
  } catch {
    // Audio is optional.
  }
}

export { readLandedFace }
