import meta from '../data/srd-5.2.1/meta.json'
import species from '../data/srd-5.2.1/species.json'
import classes from '../data/srd-5.2.1/classes.json'
import subclasses from '../data/srd-5.2.1/subclasses.json'
import backgrounds from '../data/srd-5.2.1/backgrounds.json'
import feats from '../data/srd-5.2.1/feats.json'
import spells from '../data/srd-5.2.1/spells.json'
import equipment from '../data/srd-5.2.1/equipment.json'
import monsters from '../data/srd-5.2.1/monsters.json'
import conditions from '../data/srd-5.2.1/conditions.json'
import magicItems from '../data/srd-5.2.1/magic-items.json'
import glossary from '../data/srd-5.2.1/glossary.json'
import rules from '../data/srd-5.2.1/rules.json'
import type { RulesetId } from '../types'

export interface SrdMeta {
  id: string
  name: string
  license: string
  attribution: string
  source: string
  counts: Record<string, number>
}

export interface SrdNamed {
  id: string
  name: string
  description?: string
}

export interface SrdCompendium {
  meta: SrdMeta
  species: SrdNamed[]
  classes: SrdNamed[]
  subclasses: Array<SrdNamed & { parentClass: string }>
  backgrounds: SrdNamed[]
  feats: SrdNamed[]
  spells: Array<SrdNamed & { level: number; school: string }>
  equipment: SrdNamed[]
  monsters: Array<SrdNamed & { cr: string; hp: number; ac: number }>
  conditions: SrdNamed[]
  magicItems: Array<SrdNamed & { rarity?: string; category?: string }>
  glossary: SrdNamed[]
  rules: SrdNamed[]
}

let cache: SrdCompendium | null = null

export function loadSrdCompendium(): SrdCompendium {
  if (cache) return cache
  cache = {
    meta: meta as SrdMeta,
    species: species as SrdNamed[],
    classes: classes as SrdNamed[],
    subclasses: subclasses as Array<SrdNamed & { parentClass: string }>,
    backgrounds: backgrounds as SrdNamed[],
    feats: feats as SrdNamed[],
    spells: spells as Array<SrdNamed & { level: number; school: string }>,
    equipment: equipment as SrdNamed[],
    monsters: monsters as Array<SrdNamed & { cr: string; hp: number; ac: number }>,
    conditions: conditions as SrdNamed[],
    magicItems: magicItems as Array<SrdNamed & { rarity?: string; category?: string }>,
    glossary: glossary as SrdNamed[],
    rules: rules as SrdNamed[],
  }
  return cache
}

export function searchSrd(query: string, limit = 20): Array<SrdNamed & { collection: string }> {
  const q = query.trim().toLowerCase()
  if (!q) return []
  const data = loadSrdCompendium()
  const collections: Array<[string, SrdNamed[]]> = [
    ['species', data.species],
    ['classes', data.classes],
    ['subclasses', data.subclasses],
    ['backgrounds', data.backgrounds],
    ['feats', data.feats],
    ['spells', data.spells],
    ['equipment', data.equipment],
    ['monsters', data.monsters],
    ['conditions', data.conditions],
    ['magicItems', data.magicItems],
    ['glossary', data.glossary],
    ['rules', data.rules],
  ]
  const hits: Array<SrdNamed & { collection: string }> = []
  for (const [collection, items] of collections) {
    for (const item of items) {
      if (item.name.toLowerCase().includes(q) || item.id.includes(q) || (item.description ?? '').toLowerCase().includes(q)) {
        hits.push({ ...item, collection })
        if (hits.length >= limit) return hits
      }
    }
  }
  return hits
}

export const RULESET_PRESETS: { id: RulesetId; name: string; blurb: string }[] = [
  { id: 'story-light', name: 'Story-Light', blurb: 'Narrative first. Dice appear when the table wants them.' },
  { id: 'dnd-5.2.1', name: 'D&D 5e (SRD 5.2.1)', blurb: 'SRD 5.2.1 species, classes, spells, and honest d20 math.' },
  { id: 'dnd-5.1', name: 'D&D 5e (SRD 5.1)', blurb: 'Classic 5e sheets using SRD 5.1 starting builds.' },
  { id: 'custom', name: 'Custom', blurb: 'Homebrew races, classes, and table rules for this world.' },
]
