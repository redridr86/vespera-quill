import index from '../data/srd-5.2.1/index.json'
import speciesData from '../data/srd-5.2.1/species.json'
import classesData from '../data/srd-5.2.1/classes.json'
import subclassesData from '../data/srd-5.2.1/subclasses.json'
import backgroundsData from '../data/srd-5.2.1/backgrounds.json'
import spellsData from '../data/srd-5.2.1/spells.json'
import equipmentData from '../data/srd-5.2.1/equipment.json'
import featsData from '../data/srd-5.2.1/feats.json'
import monstersData from '../data/srd-5.2.1/monsters.json'
import conditionsData from '../data/srd-5.2.1/conditions.json'
import type { RulesetId } from '../types'

export interface SrdSpecies {
  id: string
  name: string
  desc: string
  size: string
  speed: string
  traits: { name: string; desc: string }[]
}

export interface SrdClass {
  id: string
  name: string
  desc: string
  hitDie: string
  savingThrows: string[]
  features: { name: string; desc: string; levels: number[] }[]
  parentClass?: string
}

export interface SrdSpell {
  id: string
  name: string
  level: number
  school: string
  castingTime: string
  range: string
  duration: string
  concentration: boolean
  ritual: boolean
  classes: string[]
  desc: string
}

export interface SrdMonster {
  id: string
  name: string
  size: string
  type: string
  ac: number
  hp: number
  cr: number
  actions: { name: string; desc: string }[]
}

export interface SrdItem {
  id: string
  name: string
  category: string
  cost: string
  desc: string
}

export const SRD_INDEX = index
export const SRD_SPECIES = speciesData.species as SrdSpecies[]
export const SRD_CLASSES = classesData.classes as SrdClass[]
export const SRD_SUBCLASSES = subclassesData.subclasses as SrdClass[]
export const SRD_BACKGROUNDS = backgroundsData.backgrounds
export const SRD_SPELLS = spellsData.spells as SrdSpell[]
export const SRD_EQUIPMENT = equipmentData.equipment as SrdItem[]
export const SRD_FEATS = featsData.feats
export const SRD_MONSTERS = monstersData.monsters as SrdMonster[]
export const SRD_CONDITIONS = conditionsData.conditions

export function loadSrdCompendium() {
  return {
    index: SRD_INDEX,
    species: SRD_SPECIES,
    classes: SRD_CLASSES,
    subclasses: SRD_SUBCLASSES,
    backgrounds: SRD_BACKGROUNDS,
    spells: SRD_SPELLS,
    equipment: SRD_EQUIPMENT,
    feats: SRD_FEATS,
    monsters: SRD_MONSTERS,
    conditions: SRD_CONDITIONS,
  }
}

export function findMonster(name: string): SrdMonster | undefined {
  const q = name.toLowerCase()
  return SRD_MONSTERS.find((m) => m.name.toLowerCase() === q) ?? SRD_MONSTERS.find((m) => m.name.toLowerCase().includes(q))
}

export function rulesetLabel(id: RulesetId): string {
  return SRD_INDEX.rulesets.find((r) => r.id === id)?.name ?? id
}

export function searchSrd(query: string, limit = 20) {
  const q = query.trim().toLowerCase()
  if (!q) return []
  const hits: { kind: string; name: string; detail: string }[] = []
  const push = (kind: string, name: string, detail: string) => {
    if (hits.length < limit && name.toLowerCase().includes(q)) hits.push({ kind, name, detail })
  }
  SRD_SPECIES.forEach((s) => push('Species', s.name, s.desc))
  SRD_CLASSES.forEach((s) => push('Class', s.name, s.desc))
  SRD_SPELLS.forEach((s) => push('Spell', s.name, `Level ${s.level} ${s.school}`))
  SRD_MONSTERS.forEach((s) => push('Monster', s.name, `CR ${s.cr} ${s.type}`))
  SRD_EQUIPMENT.forEach((s) => push('Item', s.name, s.category))
  SRD_FEATS.forEach((s) => push('Feat', s.name, s.type ?? ''))
  return hits
}
