import { describe, expect, it } from 'vitest'
import { findDiceExpressions, parseDice, rollDice } from './dice'

describe('dice roller', () => {
  it('parses standard expressions', () => {
    expect(parseDice('1d20+5')).toMatchObject({ count: 1, sides: 20, modifier: 5 })
    expect(parseDice('2d6+3')).toMatchObject({ count: 2, sides: 6, modifier: 3 })
    expect(parseDice('d20')).toMatchObject({ count: 1, sides: 20, modifier: 0 })
  })

  it('rolls honest totals with a fixed rng', () => {
    const result = rollDice('2d6+3', { rng: () => 4 })
    expect(result.dice).toHaveLength(2)
    expect(result.total).toBe(11)
    expect(result.critical).toBe(false)
  })

  it('supports advantage and disadvantage keep rules', () => {
    const values = [3, 18]
    let i = 0
    const adv = rollDice('1d20 adv', { rng: () => values[i++]! })
    expect(adv.total).toBe(18)
    expect(adv.dice.filter((d) => d.kept)).toHaveLength(1)
    i = 0
    const dis = rollDice('1d20 dis', { rng: () => values[i++]! })
    expect(dis.total).toBe(3)
  })

  it('flags critical hits and fumbles on a d20', () => {
    expect(rollDice('1d20', { rng: () => 20 }).critical).toBe(true)
    expect(rollDice('1d20', { rng: () => 1 }).fumble).toBe(true)
  })

  it('finds inline expressions', () => {
    expect(findDiceExpressions('I attack with 1d20+5 then 2d6+3')).toEqual(['1d20+5', '2d6+3'])
  })
})
