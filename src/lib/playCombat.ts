import type { Combatant, CombatState, DiceRoll, FiveESheet } from '../types'
import { rollDice } from './dice'

export function rollInitiative(bonus = 0): DiceRoll {
  return rollDice(`1d20${bonus >= 0 ? `+${bonus}` : bonus}`)
}

export function ensureInitiative(combatant: Combatant, bonus = 0): Combatant {
  if (combatant.initiativeRolled) return combatant
  const roll = rollInitiative(bonus)
  return { ...combatant, initiative: roll.total, initiativeRolled: true }
}

export function sortInitiative(order: Combatant[]): Combatant[] {
  return [...order].sort((a, b) => b.initiative - a.initiative || a.name.localeCompare(b.name))
}

export function enterCombatant(state: CombatState, combatant: Combatant, bonus = 0): CombatState {
  const next = ensureInitiative({ ...combatant, initiativeRolled: combatant.initiativeRolled ?? false }, bonus)
  const order = sortInitiative([...state.order.filter((item) => item.id !== next.id), next])
  return { ...state, active: true, order, turnIndex: Math.min(state.turnIndex, Math.max(0, order.length - 1)) }
}

export function tickConditionDurations(state: CombatState): CombatState {
  const order = state.order.map((combatant) => {
    const durations = { ...(combatant.conditionDurations ?? {}) }
    const conditions = combatant.conditions.filter((condition) => {
      if (durations[condition] == null) return true
      durations[condition] -= 1
      return durations[condition] > 0
    })
    return { ...combatant, conditions, conditionDurations: durations }
  })
  return { ...state, order }
}

export function applyDamage(state: CombatState, combatantId: string, amount: number): CombatState {
  return {
    ...state,
    order: state.order.map((item) => item.id === combatantId ? { ...item, hp: Math.max(0, item.hp - amount) } : item),
  }
}

export function liveSheetPatch(sheet: FiveESheet, patch: Partial<FiveESheet>): FiveESheet {
  return { ...sheet, ...patch }
}

export function physicalRollFromEntry(expression: string, typed: string): DiceRoll {
  const values = typed.split(/[,\s]+/).map((item) => Number(item)).filter((item) => Number.isFinite(item) && item > 0)
  return rollDice(expression, values.length ? values : undefined)
}
