import { uid } from './ids'
import type { DiceRollResult } from '../types'

export interface ParsedDice {
  count: number
  sides: number
  keep?: { mode: 'kh' | 'kl'; n: number }
  modifier: number
  advantage?: 'advantage' | 'disadvantage'
  raw: string
}

const DICE_RE =
  /^\s*(\d*)d(\d+)(?:(kh|kl)(\d+))?\s*([+-]\s*\d+)?\s*(adv|advantage|dis|disadvantage)?\s*$/i

export function parseDice(expression: string): ParsedDice {
  const raw = expression.trim()
  const match = DICE_RE.exec(raw)
  if (!match) {
    throw new Error(`Could not parse dice expression: ${expression}`)
  }
  const count = match[1] ? Number(match[1]) : 1
  const sides = Number(match[2])
  if (!Number.isInteger(count) || count < 1 || count > 100) {
    throw new Error('Dice count must be between 1 and 100')
  }
  if (!Number.isInteger(sides) || sides < 2 || sides > 1000) {
    throw new Error('Dice sides must be between 2 and 1000')
  }
  let keep: ParsedDice['keep']
  if (match[3] && match[4]) {
    const n = Number(match[4])
    if (n < 1 || n > count) throw new Error('Keep count is out of range')
    keep = { mode: match[3].toLowerCase() as 'kh' | 'kl', n }
  }
  const modifier = match[5] ? Number(match[5].replace(/\s+/g, '')) : 0
  const advToken = match[6]?.toLowerCase()
  let advantage: ParsedDice['advantage']
  if (advToken === 'adv' || advToken === 'advantage') advantage = 'advantage'
  if (advToken === 'dis' || advToken === 'disadvantage') advantage = 'disadvantage'
  if (advantage && (sides !== 20 || count !== 1 || keep)) {
    throw new Error('Advantage and disadvantage apply to a single d20 roll')
  }
  return { count, sides, keep, modifier, advantage, raw }
}

export function randomInt(min: number, max: number): number {
  if (max < min) throw new Error('Invalid random range')
  const range = max - min + 1
  const buf = new Uint32Array(1)
  const limit = Math.floor(0x100000000 / range) * range
  let x = 0
  do {
    crypto.getRandomValues(buf)
    x = buf[0]!
  } while (x >= limit)
  return min + (x % range)
}

export function rollDie(sides: number): number {
  return randomInt(1, sides)
}

export function rollDice(
  expression: string,
  options?: { label?: string; actor?: string; vs?: number; rng?: (sides: number) => number },
): DiceRollResult {
  const parsed = parseDice(expression)
  const rng = options?.rng ?? rollDie
  let count = parsed.count
  let keep = parsed.keep
  if (parsed.advantage) {
    count = 2
    keep = { mode: parsed.advantage === 'advantage' ? 'kh' : 'kl', n: 1 }
  }
  const rolled = Array.from({ length: count }, () => ({
    sides: parsed.sides,
    value: rng(parsed.sides),
    kept: true,
  }))
  if (keep) {
    const indexed = rolled.map((die, i) => ({ ...die, i }))
    indexed.sort((a, b) => (keep!.mode === 'kh' ? b.value - a.value : a.value - b.value))
    const keptIdx = new Set(indexed.slice(0, keep.n).map((d) => d.i))
    rolled.forEach((die, i) => {
      die.kept = keptIdx.has(i)
    })
  }
  const keptValues = rolled.filter((d) => d.kept).map((d) => d.value)
  const total = keptValues.reduce((sum, n) => sum + n, 0) + parsed.modifier
  const natural = parsed.sides === 20 ? keptValues[0] : undefined
  const critical = natural === 20
  const fumble = natural === 1
  const vs = options?.vs
  return {
    id: uid('roll'),
    expression: parsed.raw,
    dice: rolled,
    modifier: parsed.modifier,
    total,
    advantage: parsed.advantage,
    critical,
    fumble,
    label: options?.label,
    actor: options?.actor,
    vs,
    success: vs === undefined ? undefined : total >= vs,
    timestamp: Date.now(),
  }
}

export function formatRoll(result: DiceRollResult): string {
  const faces = result.dice
    .map((d) => (d.kept ? String(d.value) : `(${d.value})`))
    .join(', ')
  const mod = result.modifier === 0 ? '' : result.modifier > 0 ? ` + ${result.modifier}` : ` - ${Math.abs(result.modifier)}`
  const vs = result.vs !== undefined ? ` vs ${result.vs} — ${result.success ? 'Hit' : 'Miss'}` : ''
  const crit = result.critical ? ' Critical!' : result.fumble ? ' Fumble!' : ''
  return `${result.expression}: [${faces}]${mod} = ${result.total}${vs}${crit}`
}

export function findDiceExpressions(text: string): string[] {
  const matches = text.match(/\b\d*d\d+(?:kh\d+|kl\d+)?(?:\s*[+-]\s*\d+)?(?:\s*(?:adv|advantage|dis|disadvantage))?\b/gi)
  return matches ?? []
}
