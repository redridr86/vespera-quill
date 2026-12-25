import type { DiceRollResult } from '../types'
import { formatRoll } from '../lib/dice'

export function RollCard({ roll }: { roll: DiceRollResult }) {
  return (
    <div className="roll-card">
      <div className="meta">{roll.actor ?? 'Dice'} · {roll.label ?? 'Honest roll'}</div>
      <strong>
        {roll.expression} → {roll.total}
        {roll.vs !== undefined ? ` vs AC ${roll.vs}` : ''}
        {roll.success === true ? ' · Hit' : roll.success === false ? ' · Miss' : ''}
      </strong>
      <div className="meta">{formatRoll(roll)}</div>
      {roll.critical ? <div className="meta">Natural 20</div> : null}
      {roll.fumble ? <div className="meta">Natural 1</div> : null}
    </div>
  )
}
