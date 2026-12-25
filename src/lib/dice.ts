import type { DiceRoll } from '../types'

export type RollMode = DiceRoll['mode']

const EXPR_RE =
  /^\s*(\d*)d(\d+)(?:\s*(kh|kl|dh|dl)\s*(\d+))?\s*([+-]\s*\d+)?\s*(adv|advantage|dis|disadvantage)?\s*$/i

function randomInt(max: number): number {
  if (max < 1) throw new Error('Die must have at least 1 side')
  const limit = Math.floor(0x100000000 / max) * max
  const buf = new Uint32Array(1)
  let n = 0
  do {
    crypto.getRandomValues(buf)
    n = buf[0]
  } while (n >= limit)
  return (n % max) + 1
}

export function parseDiceExpression(expression: string): {
  count: number
  sides: number
  keep?: { kind: 'kh' | 'kl' | 'dh' | 'dl'; n: number }
  modifier: number
  mode: RollMode
} {
  const match = expression.trim().match(EXPR_RE)
  if (!match) {
    throw new Error(`Could not parse dice expression: ${expression}`)
  }
  const count = match[1] ? Number(match[1]) : 1
  const sides = Number(match[2])
  if (count < 1 || count > 100) throw new Error('Dice count must be between 1 and 100')
  if (sides < 2 || sides > 1000) throw new Error('Die sides must be between 2 and 1000')
  const keepKind = match[3]?.toLowerCase() as 'kh' | 'kl' | 'dh' | 'dl' | undefined
  const keepN = match[4] ? Number(match[4]) : undefined
  const modifier = match[5] ? Number(match[5].replace(/\s+/g, '')) : 0
  const modeToken = match[6]?.toLowerCase()
  const mode: RollMode =
    modeToken === 'adv' || modeToken === 'advantage'
      ? 'advantage'
      : modeToken === 'dis' || modeToken === 'disadvantage'
        ? 'disadvantage'
        : 'normal'
  return {
    count,
    sides,
    keep: keepKind && keepN ? { kind: keepKind, n: keepN } : undefined,
    modifier,
    mode,
  }
}

function applyKeep(
  values: number[],
  keep?: { kind: 'kh' | 'kl' | 'dh' | 'dl'; n: number },
): boolean[] {
  const kept = values.map(() => true)
  if (!keep) return kept
  const indexed = values.map((value, index) => ({ value, index }))
  indexed.sort((a, b) => a.value - b.value)
  const dropCount =
    keep.kind === 'kh' || keep.kind === 'dl'
      ? Math.max(0, values.length - keep.n)
      : Math.min(values.length, keep.n)
  const dropFromLow = keep.kind === 'kh' || keep.kind === 'dh'
  const victims = dropFromLow ? indexed.slice(0, dropCount) : indexed.slice(-dropCount)
  for (const victim of victims) kept[victim.index] = false
  return kept
}

export function rollDice(expression: string, forced?: number[]): DiceRoll {
  const parsed = parseDiceExpression(expression)
  let count = parsed.count
  let mode = parsed.mode
  if ((mode === 'advantage' || mode === 'disadvantage') && parsed.sides === 20 && count === 1) {
    count = 2
  }

  const values: number[] = []
  for (let i = 0; i < count; i += 1) {
    values.push(forced?.[i] ?? randomInt(parsed.sides))
  }

  let kept = applyKeep(values, parsed.keep)
  if (mode === 'advantage' || mode === 'disadvantage') {
    const best = mode === 'advantage' ? Math.max(...values) : Math.min(...values)
    let taken = false
    kept = values.map((value) => {
      if (!taken && value === best) {
        taken = true
        return true
      }
      return false
    })
  }

  const rolls = values.map((value, index) => ({
    sides: parsed.sides,
    value,
    kept: kept[index],
  }))
  const keptValues = rolls.filter((r) => r.kept).map((r) => r.value)
  const total = keptValues.reduce((sum, n) => sum + n, 0) + parsed.modifier
  const natural = parsed.sides === 20 && keptValues.length === 1 ? keptValues[0] : undefined
  const critical = natural === 20
  const fumble = natural === 1
  const shown = rolls
    .map((r) => (r.kept ? String(r.value) : `${r.value}✕`))
    .join(', ')
  const modText = parsed.modifier === 0 ? '' : parsed.modifier > 0 ? ` + ${parsed.modifier}` : ` - ${Math.abs(parsed.modifier)}`
  const modeText = mode === 'normal' ? '' : ` (${mode})`
  const flag = critical ? ' — Critical!' : fumble ? ' — Fumble!' : ''

  return {
    expression: expression.trim(),
    rolls,
    modifier: parsed.modifier,
    total,
    mode,
    natural,
    critical,
    fumble,
    detail: `${expression.trim()}${modeText}: [${shown}]${modText} = ${total}${flag}`,
  }
}

export function findDiceExpressions(text: string): string[] {
  const found = text.match(/\b\d*d\d+(?:\s*(?:kh|kl|dh|dl)\s*\d+)?(?:\s*[+-]\s*\d+)?(?:\s*(?:adv|advantage|dis|disadvantage))?\b/gi)
  return found ?? []
}

export function abilityModifier(score: number): number {
  return Math.floor((score - 10) / 2)
}

export function formatModifier(score: number): string {
  const mod = abilityModifier(score)
  return mod >= 0 ? `+${mod}` : String(mod)
}

export function rollAttack(bonus: number, ac: number, mode: RollMode = 'normal'): DiceRoll {
  const expr = `1d20${bonus >= 0 ? `+${bonus}` : bonus}${mode === 'normal' ? '' : ` ${mode === 'advantage' ? 'adv' : 'dis'}`}`
  const roll = rollDice(expr)
  const hit = roll.critical || (!roll.fumble && roll.total >= ac)
  return {
    ...roll,
    vsAc: ac,
    hit,
    label: hit ? 'Hit' : 'Miss',
  }
}
