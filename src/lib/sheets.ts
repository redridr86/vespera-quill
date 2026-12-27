import type {
  AbilityScores,
  AttackAction,
  Character,
  FiveESheet,
  InventoryItem,
  Persona,
  SheetRulesetId,
  SheetSpell,
  TrackerField,
} from '../types'
import { abilityModifier } from './dice'
import { copyTrackerFields, ensureGameStats } from './gameStats'

export const ABILITIES: Array<keyof AbilityScores> = ['str', 'dex', 'con', 'int', 'wis', 'cha']

export const SKILLS: Array<{ id: string; name: string; ability: keyof AbilityScores }> = [
  { id: 'acrobatics', name: 'Acrobatics', ability: 'dex' },
  { id: 'animal-handling', name: 'Animal Handling', ability: 'wis' },
  { id: 'arcana', name: 'Arcana', ability: 'int' },
  { id: 'athletics', name: 'Athletics', ability: 'str' },
  { id: 'deception', name: 'Deception', ability: 'cha' },
  { id: 'history', name: 'History', ability: 'int' },
  { id: 'insight', name: 'Insight', ability: 'wis' },
  { id: 'intimidation', name: 'Intimidation', ability: 'cha' },
  { id: 'investigation', name: 'Investigation', ability: 'int' },
  { id: 'medicine', name: 'Medicine', ability: 'wis' },
  { id: 'nature', name: 'Nature', ability: 'int' },
  { id: 'perception', name: 'Perception', ability: 'wis' },
  { id: 'performance', name: 'Performance', ability: 'cha' },
  { id: 'persuasion', name: 'Persuasion', ability: 'cha' },
  { id: 'religion', name: 'Religion', ability: 'int' },
  { id: 'sleight-of-hand', name: 'Sleight of Hand', ability: 'dex' },
  { id: 'stealth', name: 'Stealth', ability: 'dex' },
  { id: 'survival', name: 'Survival', ability: 'wis' },
]

export const ALIGNMENTS = [
  'Lawful Good', 'Neutral Good', 'Chaotic Good',
  'Lawful Neutral', 'True Neutral', 'Chaotic Neutral',
  'Lawful Evil', 'Neutral Evil', 'Chaotic Evil',
  'Unaligned',
]

export function proficiencyForLevel(level: number): number {
  return Math.max(2, Math.min(6, 2 + Math.floor((Math.max(1, level) - 1) / 4)))
}

export function defaultAbilities(): AbilityScores {
  return { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }
}

export function cloneSheet(sheet: FiveESheet): FiveESheet {
  return {
    ...sheet,
    abilities: { ...sheet.abilities },
    saveProficiencies: [...sheet.saveProficiencies],
    skillProficiencies: [...sheet.skillProficiencies],
    attacks: sheet.attacks.map((attack) => ({ ...attack })),
    spells: sheet.spells.map((spell) => ({ ...spell })),
    spellSlots: sheet.spellSlots.map((slot) => ({ ...slot })),
    features: [...sheet.features],
    inventory: sheet.inventory.map((item) => ({ ...item })),
    conditions: [...sheet.conditions],
    trackerFields: copyTrackerFields(sheet.trackerFields),
    senses: sheet.senses ? { ...sheet.senses } : undefined,
    deathSaves: sheet.deathSaves ? { ...sheet.deathSaves } : undefined,
    languages: sheet.languages ? [...sheet.languages] : undefined,
    currency: sheet.currency ? { ...sheet.currency } : undefined,
    attunement: sheet.attunement ? [...sheet.attunement] as FiveESheet['attunement'] : undefined,
  }
}

export function createBlankSheet(options: {
  ownerId: string
  ownerKind: 'character' | 'persona'
  name: string
  ruleset: SheetRulesetId
  trackerFields?: TrackerField[]
}): FiveESheet {
  return {
    id: crypto.randomUUID(),
    ownerId: options.ownerId,
    ownerKind: options.ownerKind,
    ruleset: options.ruleset,
    name: options.name,
    species: '',
    className: '',
    subclass: '',
    background: '',
    alignment: 'Unaligned',
    level: 1,
    abilities: defaultAbilities(),
    proficiency: 2,
    saveProficiencies: [],
    skillProficiencies: [],
    ac: 10,
    hp: 8,
    maxHp: 8,
    tempHp: 0,
    initiative: 0,
    speed: 30,
    attacks: [],
    spells: [],
    spellSlots: [],
    features: [],
    inventory: [],
    gold: 0,
    conditions: [],
    trackerFields: copyTrackerFields(options.trackerFields ?? []),
    notes: '',
    senses: { darkvision: 0, blindsight: 0, tremorsense: 0, truesight: 0 },
    deathSaves: { successes: 0, failures: 0 },
    languages: [],
    currency: { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 },
    attunement: ['', '', ''],
    inspiration: false,
    exhaustion: 0,
    hitDice: '1d8',
    parchment: false,
    rollMode: 'auto-chat',
  }
}

export function sheetFromCharacter(character: Character, ruleset: SheetRulesetId = 'dnd-5.2.1'): FiveESheet {
  const stats = ensureGameStats(character.gameStats)
  const existing = stats.startingSheets[ruleset]
  if (existing) {
    return {
      ...cloneSheet(existing),
      ownerId: character.id,
      ownerKind: 'character',
      ruleset,
      trackerFields: copyTrackerFields(stats.trackerFields),
    }
  }
  return {
    ...createBlankSheet({
      ownerId: character.id,
      ownerKind: 'character',
      name: character.name,
      ruleset,
      trackerFields: stats.trackerFields,
    }),
    species: character.species,
    className: character.className,
    subclass: character.subclass ?? '',
    background: character.background ?? '',
    level: character.level,
    abilities: { ...character.abilities },
    proficiency: character.proficiency,
    ac: character.ac,
    hp: character.hp,
    maxHp: character.maxHp,
    tempHp: character.tempHp,
    initiative: character.initiativeBonus,
    speed: character.speed,
    spellSlots: character.spellSlots.map((slot) => ({ ...slot })),
    features: [...character.abilitiesNotes],
    inventory: character.inventory.map((item) => ({ ...item })),
    conditions: [...character.conditions],
    attacks: defaultAttack(character),
  }
}

export function sheetFromPersona(persona: Persona, ruleset: SheetRulesetId = 'dnd-5.2.1'): FiveESheet {
  const stats = ensureGameStats(persona.gameStats)
  const existing = stats.startingSheets[ruleset]
  if (existing) {
    return {
      ...cloneSheet(existing),
      ownerId: persona.id,
      ownerKind: 'persona',
      ruleset,
      name: persona.name,
      trackerFields: copyTrackerFields(stats.trackerFields),
    }
  }
  return createBlankSheet({
    ownerId: persona.id,
    ownerKind: 'persona',
    name: persona.name,
    ruleset,
    trackerFields: stats.trackerFields,
  })
}

function defaultAttack(character: Character): AttackAction[] {
  const weapon = character.inventory.find((item) => item.equipped && /sword|dagger|axe|bow|staff|mace/i.test(item.name))
  if (!weapon) return []
  const ability = /bow/i.test(weapon.name) ? character.abilities.dex : character.abilities.str
  const bonus = character.proficiency + abilityModifier(ability)
  return [{
    id: crypto.randomUUID(),
    name: weapon.name,
    bonus,
    damage: /bow/i.test(weapon.name) ? '1d8' : '1d8',
    damageType: /bow/i.test(weapon.name) ? 'piercing' : 'slashing',
  }]
}

export function skillModifier(sheet: FiveESheet, skillId: string): number {
  const skill = SKILLS.find((item) => item.id === skillId)
  if (!skill) return 0
  const proficient = sheet.skillProficiencies.includes(skillId)
  return abilityModifier(sheet.abilities[skill.ability]) + (proficient ? sheet.proficiency : 0)
}

export function saveModifier(sheet: FiveESheet, ability: keyof AbilityScores): number {
  return abilityModifier(sheet.abilities[ability]) + (sheet.saveProficiencies.includes(ability) ? sheet.proficiency : 0)
}

export function applySpeciesToSheet(sheet: FiveESheet, name: string): FiveESheet {
  return { ...sheet, species: name }
}

export function applyClassToSheet(sheet: FiveESheet, name: string): FiveESheet {
  return { ...sheet, className: name }
}

export function applySubclassToSheet(sheet: FiveESheet, name: string): FiveESheet {
  return { ...sheet, subclass: name }
}

export function applyBackgroundToSheet(sheet: FiveESheet, name: string): FiveESheet {
  return { ...sheet, background: name }
}

export function addSpellToSheet(sheet: FiveESheet, spell: { name: string; level: number }): FiveESheet {
  if (sheet.spells.some((item) => item.name === spell.name)) return sheet
  const next: SheetSpell = { id: crypto.randomUUID(), name: spell.name, level: spell.level, prepared: true }
  return { ...sheet, spells: [...sheet.spells, next] }
}

export function addInventoryToSheet(sheet: FiveESheet, name: string, notes?: string): FiveESheet {
  const existing = sheet.inventory.find((item) => item.name === name)
  if (existing) {
    return {
      ...sheet,
      inventory: sheet.inventory.map((item) => item.id === existing.id ? { ...item, qty: item.qty + 1 } : item),
    }
  }
  const item: InventoryItem = { id: crypto.randomUUID(), name, qty: 1, notes }
  return { ...sheet, inventory: [...sheet.inventory, item] }
}

export function addFeatureToSheet(sheet: FiveESheet, feature: string): FiveESheet {
  if (sheet.features.includes(feature)) return sheet
  return { ...sheet, features: [...sheet.features, feature] }
}

export function addConditionToSheet(sheet: FiveESheet, condition: string): FiveESheet {
  if (sheet.conditions.includes(condition)) return sheet
  return { ...sheet, conditions: [...sheet.conditions, condition] }
}

export function syncCharacterFromSheet(character: Character, sheet: FiveESheet): Character {
  return {
    ...character,
    name: sheet.name || character.name,
    species: sheet.species || character.species,
    className: sheet.className || character.className,
    subclass: sheet.subclass || character.subclass,
    background: sheet.background || character.background,
    level: sheet.level,
    abilities: { ...sheet.abilities },
    proficiency: sheet.proficiency,
    ac: sheet.ac,
    hp: sheet.hp,
    maxHp: sheet.maxHp,
    tempHp: sheet.tempHp,
    initiativeBonus: sheet.initiative,
    speed: sheet.speed,
    spellSlots: sheet.spellSlots.map((slot) => ({ ...slot })),
    inventory: sheet.inventory.map((item) => ({ ...item })),
    conditions: [...sheet.conditions],
    abilitiesNotes: [...sheet.features],
  }
}
