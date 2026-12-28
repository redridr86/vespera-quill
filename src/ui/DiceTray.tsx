import { useCallback, useEffect, useRef, useState } from 'react'
import { useAppStore } from '../store'
import type { DiceRoll } from '../types'
import { Dice3DOverlay } from './Dice3DOverlay'

export function DiceTray() {
  const roll = useAppStore((s) => s.trayRoll)
  const clearTray = useAppStore((s) => s.clearTray)
  const sounds = useAppStore((s) => s.appSettings.diceSounds)
  const playMode = useAppStore((s) => s.appSettings.dicePlayMode)
  const [pos, setPos] = useState({ x: 24, y: 120 })
  const [rolling, setRolling] = useState(false)
  const [shown, setShown] = useState<DiceRoll | null>(null)
  const drag = useRef<{ dx: number; dy: number } | null>(null)

  useEffect(() => {
    if (!roll) {
      setRolling(false)
      setShown(null)
      return
    }
    if (playMode === 'physical') {
      setShown(roll)
      setRolling(false)
      return
    }
    setShown(null)
    setRolling(true)
  }, [roll, playMode])

  const onSettled = useCallback(() => {
    setRolling(false)
    setShown(roll)
  }, [roll])

  if (!roll && !rolling) return null
  return (
    <>
      {rolling && roll && playMode !== 'physical' && (
        <Dice3DOverlay roll={roll} sounds={sounds} onSettled={onSettled} />
      )}
      {shown && (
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
          <div className="small muted">{shown.detail}</div>
          <div className="pill-row">
            {shown.rolls.map((die, index) => (
              <span key={index} className={`tray-die ${die.kept ? '' : 'dropped'}`}>d{die.sides} · {die.value}</span>
            ))}
          </div>
        </div>
      )}
    </>
  )
}

export function trayFromRoll(roll: DiceRoll): DiceRoll {
  return roll
}
