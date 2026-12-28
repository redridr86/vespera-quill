import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import * as CANNON from 'cannon-es'
import type { DiceRoll } from '../types'
import { d100Parts, facesForSides, physicalSides, snapRotationToValue } from '../lib/diceGeometry'

interface DieActor {
  mesh: THREE.Mesh
  body: CANNON.Body
  sides: number
  value: number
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
    camera.position.set(0, 9.5, 11)
    camera.lookAt(0, 0.4, 0)
    scene.add(new THREE.AmbientLight(0xffffff, 0.75))
    const key = new THREE.DirectionalLight(0xffe6b0, 1.15)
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
      const sides = physicalSides(item.sides)
      const mesh = makeDieMesh(sides === 10 && item.sides === 100 ? 10 : sides, item.percentile)
      mesh.position.set((index - visualRolls.length / 2) * 1.6 + (Math.random() - 0.5) * 3.2, 4.2 + Math.random() * 1.8, (Math.random() - 0.5) * 2.4)
      scene.add(mesh)
      const body = new CANNON.Body({
        mass: 1.1,
        material: dieMat,
        shape: new CANNON.Sphere(0.62),
        position: new CANNON.Vec3(mesh.position.x, mesh.position.y, mesh.position.z),
        angularDamping: 0.18,
        linearDamping: 0.08,
      })
      body.velocity.set((Math.random() - 0.5) * 7, 1.2 + Math.random() * 1.6, (Math.random() - 0.5) * 6)
      body.angularVelocity.set((Math.random() - 0.5) * 18, (Math.random() - 0.5) * 18, (Math.random() - 0.5) * 18)
      world.addBody(body)
      return { mesh, body, sides: item.sides, value: item.value }
    })

    if (sounds) playDiceSound()
    let frame = 0
    let settledAt = 0
    let snapped = false
    const started = performance.now()
    const tick = (now: number) => {
      world.step(1 / 60)
      for (const actor of actors) {
        actor.body.position.x = Math.max(-7.1, Math.min(7.1, actor.body.position.x))
        actor.body.position.z = Math.max(-4.1, Math.min(4.1, actor.body.position.z))
        actor.mesh.position.set(actor.body.position.x, actor.body.position.y, actor.body.position.z)
        actor.mesh.quaternion.set(actor.body.quaternion.x, actor.body.quaternion.y, actor.body.quaternion.z, actor.body.quaternion.w)
      }
      renderer.render(scene, camera)
      const sleeping = actors.every((actor) => actor.body.velocity.length() < 0.22 && actor.body.angularVelocity.length() < 0.22)
      if ((sleeping || now - started > 2600) && !snapped) {
        snapped = true
        for (const actor of actors) {
          const snap = snapRotationToValue(actor.sides, actor.value, Math.random() * Math.PI)
          actor.body.quaternion.set(snap.x, snap.y, snap.z, snap.w)
          actor.body.velocity.setZero()
          actor.body.angularVelocity.setZero()
          actor.body.position.y = 0.7
          actor.mesh.quaternion.set(snap.x, snap.y, snap.z, snap.w)
          actor.mesh.position.y = 0.7
        }
        settledAt = now
      }
      if (snapped && now - settledAt > 900) {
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
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    const failSafe = window.setTimeout(() => onSettled(), 5200)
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
  const geometry = geometryForSides(sides)
  const material = new THREE.MeshStandardMaterial({
    color: percentile ? 0x3b2a18 : 0x241c38,
    roughness: 0.38,
    metalness: 0.18,
  })
  const mesh = new THREE.Mesh(geometry, material)
  const faces = facesForSides(percentile ? 100 : sides)
  for (const face of faces) {
    const sprite = makeNumberSprite(String(face.value), percentile)
    const normal = new THREE.Vector3(...face.normal).normalize()
    sprite.position.copy(normal.clone().multiplyScalar(0.72))
    sprite.lookAt(normal.clone().multiplyScalar(2))
    mesh.add(sprite)
  }
  return mesh
}

function geometryForSides(sides: number): THREE.BufferGeometry {
  if (sides === 4) return new THREE.TetrahedronGeometry(0.78)
  if (sides === 6) return new THREE.BoxGeometry(0.95, 0.95, 0.95)
  if (sides === 8) return new THREE.OctahedronGeometry(0.78)
  if (sides === 12) return new THREE.DodecahedronGeometry(0.74)
  if (sides === 20) return new THREE.IcosahedronGeometry(0.78)
  return new THREE.CylinderGeometry(0.62, 0.62, 0.72, 10)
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
  sprite.scale.set(0.42, 0.42, 0.42)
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
