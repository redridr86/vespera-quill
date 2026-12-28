import type { ChatSession, FiveESheet, PendingDiceCheck, World } from '../types'
import { abilityModifier } from './dice'
import { assembleDmBlock, dmStrictnessValue } from './dmPrompt'
import { SKILLS, saveModifier, skillModifier } from './sheets'

export interface DiceRefereeAdvice {
  needsRoll: boolean
  expression: string
  reason: string
  enemyTurn: boolean
  check: string
  dc?: number
  skill?: string
  modifier: number
}

const SKILL_ALIASES: Record<string, string> = {
  perception: 'perception',
  stealth: 'stealth',
  athletics: 'athletics',
  acrobatics: 'acrobatics',
  insight: 'insight',
  investigation: 'investigation',
  persuasion: 'persuasion',
  deception: 'deception',
  intimidation: 'intimidation',
  arcana: 'arcana',
  history: 'history',
  nature: 'nature',
  religion: 'religion',
  medicine: 'medicine',
  survival: 'survival',
  performance: 'performance',
  'sleight of hand': 'sleight-of-hand',
  'animal handling': 'animal-handling',
}

export function refereeStrictnessBlock(chat: ChatSession | null | undefined, world: World): string {
  const block = assembleDmBlock(chat, world)
  if (block) return block
  const strict = dmStrictnessValue(chat?.dmStrictness ?? (world.ruleset === 'dnd-5.2.1' ? 'strict' : 'slider'), chat?.dmSlider ?? 50)
  if (strict >= 75) return 'Follow SRD 5.2.1 strictly. Ask for ability checks, saves, and attacks before resolving uncertain actions. Never invent dice totals.'
  if (strict <= 30) return 'Story-first rule of cool. Ask for rolls only when the outcome is uncertain and the table wants the tension.'
  return `Use a mixed table style at strictness ${strict}/100. Ask for rolls on risky actions and keep SRD 5.2.1 as the default.`
}

export function parseDc(reason: string, explicit?: number): number | undefined {
  if (explicit != null && Number.isFinite(explicit)) return explicit
  const match = reason.match(/\b(?:DC|dc)\s*(\d{1,2})\b/)
  return match ? Number(match[1]) : undefined
}

export function detectSkill(text: string): string | undefined {
  const lower = text.toLowerCase()
  for (const [alias, id] of Object.entries(SKILL_ALIASES)) {
    if (lower.includes(alias)) return id
  }
  return undefined
}

export function sheetModifierForCheck(sheet: FiveESheet | undefined, advice: { skill?: string; check?: string; reason: string }): number {
  if (!sheet) return 0
  const skill = advice.skill || detectSkill(`${advice.check ?? ''} ${advice.reason}`)
  if (skill) return skillModifier(sheet, skill)
  const save = `${advice.check ?? ''} ${advice.reason}`.toLowerCase()
  if (/\b(str|strength)\b/.test(save) && /\bsave|saving/.test(save)) return saveModifier(sheet, 'str')
  if (/\b(dex|dexterity)\b/.test(save) && /\bsave|saving/.test(save)) return saveModifier(sheet, 'dex')
  if (/\b(con|constitution)\b/.test(save) && /\bsave|saving/.test(save)) return saveModifier(sheet, 'con')
  if (/\b(int|intelligence)\b/.test(save) && /\bsave|saving/.test(save)) return saveModifier(sheet, 'int')
  if (/\b(wis|wisdom)\b/.test(save) && /\bsave|saving/.test(save)) return saveModifier(sheet, 'wis')
  if (/\b(cha|charisma)\b/.test(save) && /\bsave|saving/.test(save)) return saveModifier(sheet, 'cha')
  if (/\battack\b/.test(save) && sheet.attacks[0]) return sheet.attacks[0].bonus
  return abilityModifier(sheet.abilities.wis)
}

export function expressionWithModifier(expression: string, modifier: number): string {
  const trimmed = expression.trim() || '1d20'
  if (/[+-]\s*\d+/.test(trimmed) || modifier === 0) return trimmed
  return `${trimmed}${modifier >= 0 ? `+${modifier}` : modifier}`
}

export function buildPendingDiceCheck(advice: DiceRefereeAdvice, sheet?: FiveESheet): PendingDiceCheck {
  const modifier = advice.modifier || sheetModifierForCheck(sheet, advice)
  const dc = parseDc(advice.reason, advice.dc)
  return {
    id: crypto.randomUUID(),
    expression: expressionWithModifier(advice.expression || '1d20', modifier),
    reason: advice.reason || advice.check || 'The referee asked for a roll.',
    check: advice.check || advice.skill || 'Check',
    dc,
    modifier,
    skill: advice.skill || detectSkill(`${advice.check} ${advice.reason}`),
  }
}

export function sheetSummaryForReferee(sheet?: FiveESheet): string {
  if (!sheet) return ''
  const skills = SKILLS.slice(0, 8).map((skill) => `${skill.name} ${skillModifier(sheet, skill.id)}`).join(', ')
  return `${sheet.name} · AC ${sheet.ac} · HP ${sheet.hp}/${sheet.maxHp} · ${skills}`
}

export function refereeRollMessage(check: PendingDiceCheck, total: number, detail: string): string {
  const dc = check.dc != null ? ` against DC ${check.dc}` : ''
  return `The table rolled ${check.expression} for ${check.check}${dc}. Result: ${detail} (total ${total}). Resolve success or failure from this honest total. Do not invent a different roll.`
}
