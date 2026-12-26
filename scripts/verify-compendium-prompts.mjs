#!/usr/bin/env node
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..')
const packPath = path.join(root, 'src/data/compendium-prompts.json')
const srdDir = path.join(root, 'src/data/srd-5.2.1')

const FILES = {
  backgrounds: 'backgrounds.json',
  classes: 'classes.json',
  subclasses: 'subclasses.json',
  species: 'species.json',
  monsters: 'monsters.json',
  spells: 'spells.json',
  magicItems: 'magic-items.json',
  equipment: 'equipment.json',
  feats: 'feats.json',
  conditions: 'conditions.json',
  rules: 'rules.json',
  glossary: 'glossary.json',
}

const STAT_DUMP = /\b(?:AC|HP|CR)\s*[:.]?\s*\d+|\b\d+d\d+\b|\b(?:saving throw|hit points?|armor class)\b.{0,12}\d|\bDC\s*\d+/i

export function loadPromptPack(file = packPath) {
  return JSON.parse(readFileSync(file, 'utf8'))
}

export function flattenPromptPack(pack) {
  return Object.values(pack.collections || {}).flat()
}

export function verifyCompendiumPrompts(pack = loadPromptPack()) {
  const errors = []
  if (!pack.styles?.dark_fantasy_anime?.prompt || !pack.styles?.fantasy_anime?.prompt) {
    errors.push('Missing shared style presets')
  }
  const entries = flattenPromptPack(pack)
  if (entries.length !== 1400) errors.push(`Expected 1400 entries, found ${entries.length}`)
  const seen = new Set()
  const visuals = new Set()
  for (const [collection, file] of Object.entries(FILES)) {
    const srd = JSON.parse(readFileSync(path.join(srdDir, file), 'utf8'))
    const packed = pack.collections?.[collection] || []
    if (packed.length !== srd.length) errors.push(`${collection} count ${packed.length} != SRD ${srd.length}`)
    const ids = new Set(packed.map((item) => item.id))
    for (const item of srd) {
      if (!ids.has(item.id)) errors.push(`Missing ${collection}:${item.id}`)
    }
  }
  for (const entry of entries) {
    const key = `${entry.collection}:${entry.id}`
    if (seen.has(key)) errors.push(`Duplicate ${key}`)
    seen.add(key)
    if (!entry.visualPrompt || entry.visualPrompt.length < 80) errors.push(`Short visual prompt for ${key}`)
    if (!entry.prompt || !entry.negativePrompt) errors.push(`Missing prompt fields for ${key}`)
    if (!['dark_fantasy_anime', 'fantasy_anime'].includes(entry.styleKey)) errors.push(`Bad styleKey for ${key}`)
    if (entry.collection === 'monsters' && entry.styleKey !== 'dark_fantasy_anime') errors.push(`Monster ${key} must use dark_fantasy_anime`)
    if (['classes', 'subclasses', 'species', 'backgrounds', 'feats', 'rules', 'glossary'].includes(entry.collection) && entry.styleKey !== 'fantasy_anime') {
      errors.push(`${key} should use fantasy_anime`)
    }
    if (STAT_DUMP.test(entry.visualPrompt) || STAT_DUMP.test(entry.prompt)) errors.push(`Stat-block dump in ${key}`)
    if (visuals.has(entry.visualPrompt)) errors.push(`Duplicate visual prompt for ${key}`)
    visuals.add(entry.visualPrompt)
  }
  const fireball = entries.find((item) => item.collection === 'spells' && item.id === 'fireball')
  const eldritch = entries.find((item) => item.collection === 'spells' && item.id === 'eldritch-blast')
  const cure = entries.find((item) => item.collection === 'spells' && item.id === 'cure-wounds')
  const demon = entries.find((item) => item.collection === 'magicItems' && item.id === 'demon-armor')
  const bag = entries.find((item) => item.collection === 'magicItems' && item.id === 'bag-of-holding')
  if (fireball?.styleKey !== 'fantasy_anime') errors.push('Fireball should be fantasy_anime')
  if (cure?.styleKey !== 'fantasy_anime') errors.push('Cure Wounds should be fantasy_anime')
  if (eldritch?.styleKey !== 'dark_fantasy_anime') errors.push('Eldritch Blast should be dark_fantasy_anime')
  if (demon?.styleKey !== 'dark_fantasy_anime') errors.push('Demon Armor should be dark_fantasy_anime')
  if (bag?.styleKey !== 'fantasy_anime') errors.push('Bag of Holding should be fantasy_anime')
  return { ok: errors.length === 0, errors, count: entries.length }
}

const isDirect = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isDirect) {
  const result = verifyCompendiumPrompts()
  if (!result.ok) {
    console.error(result.errors.slice(0, 40).join('\n'))
    console.error(`Verification failed with ${result.errors.length} issue(s).`)
    process.exit(1)
  }
  console.log(`Verified ${result.count} compendium visual prompts.`)
}
