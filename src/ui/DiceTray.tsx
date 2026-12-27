import { useEffect, useRef, useState } from 'react'
import { useAppStore } from '../store'
import type { DiceRoll } from '../types'

interface FlyingDie {
  id: string
  sides: number
  value: number
  x: number
  y: number
  rot: number
}

export function DiceTray() {
  const roll = useAppStore((s) => s.trayRoll)
  const clearTray = useAppStore((s) => s.clearTray)
  const sounds = useAppStore((s) => s.appSettings.diceSounds)
  const [pos, setPos] = useState({ x: 24, y: 120 })
  const [flying, setFlying] = useState<FlyingDie[]>([])
  const drag = useRef<{ dx: number; dy: number } | null>(null)

  useEffect(() => {
    if (!roll) return
    const dice = roll.rolls.map((item, index) => ({
      id: `${Date.now()}-${index}`,
      sides: item.sides,
      value: item.value,
      x: 8 + Math.random() * 78,
      y: 10 + Math.random() * 70,
      rot: Math.random() * 360,
    }))
    setFlying(dice)
    if (sounds) playDiceSound()
    const timer = window.setTimeout(() => setFlying([]), 1400)
    return () => window.clearTimeout(timer)
  }, [roll, sounds])

  if (!roll && !flying.length) return null
  return (
    <>
      {flying.map((die) => (
        <div
          key={die.id}
          className="flying-die"
          data-testid="flying-die"
          style={{ left: `${die.x}vw`, top: `${die.y}vh`, transform: `rotate(${die.rot}deg)` }}
        >
          d{die.sides}
          <b>{die.value}</b>
        </div>
      ))}
      {roll && (
        <div
          className="dice-tray"
          data-testid="dice-tray"
          style={{ left: pos.x, top: pos.y }}
          onMouseDown={(event) => {
            drag.current = { dx: event.clientX - pos.x, dy: event.clientY - pos.y }
            const move = (ev: MouseEvent) => {
              if (!drag.current) return
              setPos({ x: ev.clientX - drag.current.dx, y: ev.clientY - drag.current.dy })
            }
            const up = () => {
              drag.current = null
              window.removeEventListener('mousemove', move)
              window.removeEventListener('mouseup', up)
            }
            window.addEventListener('mousemove', move)
            window.addEventListener('mouseup', up)
          }}
        >
          <div className="toolbar">
            <b>Dice tray</b>
            <button className="chip" onClick={clearTray}>Close</button>
          </div>
          <div className="small muted">{roll.detail}</div>
          <div className="pill-row">
            {roll.rolls.map((die, index) => (
              <span key={index} className={`tray-die ${die.kept ? '' : 'dropped'}`}>d{die.sides} · {die.value}</span>
            ))}
          </div>
        </div>
      )}
    </>
  )
}

function playDiceSound() {
  try {
    const ctx = new AudioContext()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.value = 180 + Math.random() * 80
    gain.gain.value = 0.04
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.12)
  } catch {
    // Audio is optional.
  }
}

export function trayFromRoll(roll: DiceRoll): DiceRoll {
  return roll
}
