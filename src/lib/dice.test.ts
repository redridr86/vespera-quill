import { describe, expect, it } from 'vitest'
import { abilityModifier, findDiceExpressions, parseDiceExpression, rollAttack, rollDice } from './dice'

describe('dice roller', () => {
  it('parses common expressions', () => {
    expect(parseDiceExpression('1d20+5')).toMatchObject({ count: 1, sides: 20, modifier: 5, mode: 'normal' })
    expect(parseDiceExpression('2d6+3')).toMatchObject({ count: 2, sides: 6, modifier: 3 })
    expect(parseDiceExpression('d20 adv').mode).toBe('advantage')
    expect(parseDiceExpression('1d20 disadvantage').mode).toBe('disadvantage')
  })

  it('uses honest forced faces and never invents totals', () => {
    const roll = rollDice('1d20+5', [14])
    expect(roll.total).toBe(19)
    expect(roll.natural).toBe(14)
    expect(roll.critical).toBe(false)
    expect(roll.detail).toContain('19')
  })

  it('flags critical hits and fumbles on a natural d20', () => {
    expect(rollDice('1d20', [20]).critical).toBe(true)
    expect(rollDice('1d20', [1]).fumble).toBe(true)
  })

  it('keeps the higher d20 on advantage', () => {
    const roll = rollDice('1d20 adv', [4, 17])
    expect(roll.total).toBe(17)
    expect(roll.rolls.filter((r) => r.kept)).toHaveLength(1)
  })

  it('resolves attacks against AC', () => {
    const hit = rollAttack(3, 15)
    expect(hit.vsAc).toBe(15)
    expect(typeof hit.hit).toBe('boolean')
  })

  it('finds dice expressions in prose', () => {
    expect(findDiceExpressions('I roll 1d20+2 for perception and 2d6+3 damage.')).toEqual(['1d20+2', '2d6+3'])
  })

  it('computes ability modifiers', () => {
    expect(abilityModifier(16)).toBe(3)
    expect(abilityModifier(8)).toBe(-1)
  })
})
