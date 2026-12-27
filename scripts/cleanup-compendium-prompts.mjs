#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const packPath = path.join(root, 'src/data/compendium-prompts.json')
const glossaryPath = path.join(root, 'src/data/srd-5.2.1/glossary.json')

const NAME_FIXES = {
  'Equipping and Unequipping Weapons. You can': 'Equipping and Unequipping Weapons',
  'First, you decide what perceivable circumstance': 'Perceivable Circumstances',
  'Grappled Condition. Successfully grappling a': 'Grappled Condition',
  'Immunities. This section lists the monster’s': 'Immunities',
  'Incapacitated or Dead. Your Concentration ends': 'Incapacitated or Dead',
  'Removing Exhaustion Levels. Finishing a Long': 'Removing Exhaustion Levels',
  'Resistances and Vulnerabilities. These entries': 'Resistances and Vulnerabilities',
  'Saving Throws Affected. You automatically fail': 'Saving Throws Affected: Automatic Failure',
  'Saving Throws Affected. You have Disadvantage': 'Saving Throws Affected: Disadvantage',
  'Special Speeds. Some creatures have special': 'Special Speeds',
  'Terrain, flora, weather, and certain': 'Terrain, Flora, and Weather',
  'The glossary uses the following conventions:': 'Glossary Conventions',
  'Weapon Equivalents. If an improvised weapon': 'Weapon Equivalents',
}

const HOLY_SPELLS = new Set([
  'animal-friendship', 'calm-emotions', 'commune-with-nature', 'druidcraft', 'find-steed',
  'hallow', 'heroes-feast', 'holy-aura', 'prestidigitation', 'purify-food-and-drink',
  'remove-curse', 'spirit-guardians', 'water-walk',
])

function concreteVisual(collection, entry, srd) {
  const desc = String(srd?.description ?? srd?.rulesText ?? '').replace(/\s+/g, ' ').trim().slice(0, 140)
  if (collection === 'glossary') {
    return `A distinct illustrated emblem for the rules concept ${entry.name}: one readable subject, tactile materials, atmospheric fantasy lighting, no letters or labels. ${desc ? `Mood drawn from the rule: ${desc}` : 'Clear silhouette and setting unique to this term.'}`
  }
  if (collection === 'rules') {
    return `A cinematic rules tableau for ${entry.name}: adventurers mid-decision, maps, lanterns, and props that belong only to this procedure, no readable text. ${desc ? `Scene cue: ${desc}` : 'Unique composition for this rules section.'}`
  }
  return `A concrete still life of ${entry.name} as real adventuring gear: specific shape, wear, fasteners, and materials unique to this item, packed or laid out for use, no labels. ${desc ? `Visible details: ${desc}` : 'Readable craftsmanship and travel wear.'}`
}

const pack = JSON.parse(readFileSync(packPath, 'utf8'))
const glossary = JSON.parse(readFileSync(glossaryPath, 'utf8'))
const srdByCollection = {
  glossary,
  rules: JSON.parse(readFileSync(path.join(root, 'src/data/srd-5.2.1/rules.json'), 'utf8')),
  equipment: JSON.parse(readFileSync(path.join(root, 'src/data/srd-5.2.1/equipment.json'), 'utf8')),
}

for (const item of glossary) {
  if (NAME_FIXES[item.name]) item.name = NAME_FIXES[item.name]
}

for (const [collection, entries] of Object.entries(pack.collections)) {
  const srd = srdByCollection[collection] ?? []
  for (const entry of entries) {
    if (NAME_FIXES[entry.name]) entry.name = NAME_FIXES[entry.name]
    if (entry.visualPrompt.includes('Visual cues drawn from its nature:')) {
      entry.visualPrompt = entry.visualPrompt.split('Visual cues drawn from its nature:')[0].trim()
    }
    if (collection === 'glossary' || collection === 'rules' || collection === 'equipment') {
      const source = srd.find((item) => item.id === entry.id)
      entry.visualPrompt = concreteVisual(collection, entry, source)
    }
    if (collection === 'spells' && HOLY_SPELLS.has(entry.id)) entry.styleKey = 'fantasy_anime'
    const style = pack.styles[entry.styleKey]
    entry.prompt = `${style.prompt}, ${entry.visualPrompt}`
    entry.negativePrompt = style.negativePrompt
  }
}

pack.version = '0.0.4'
writeFileSync(packPath, `${JSON.stringify(pack, null, 2)}\n`)
writeFileSync(glossaryPath, `${JSON.stringify(glossary, null, 2)}\n`)
console.log('Cleaned compendium prompts and glossary names.')
