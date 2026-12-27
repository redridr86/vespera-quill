import type { AbilityScores, FiveESheet, InventoryItem, SheetSpell } from '../types'
import { proxyFetch } from './http'
import { createBlankSheet, proficiencyForLevel } from './sheets'

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null
}

function str(value: unknown): string {
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  return ''
}

function num(value: unknown, fallback: number): number {
  const n = Number(value)
  return Number.isFinite(n) ? n : fallback
}

function abilityFrom(raw: unknown, fallback: AbilityScores): AbilityScores {
  const record = asRecord(raw)
  if (!record) return fallback
  const read = (keys: string[], current: number) => {
    for (const key of keys) {
      if (record[key] != null) return num(record[key], current)
    }
    return current
  }
  return {
    str: read(['str', 'strength', 'STR'], fallback.str),
    dex: read(['dex', 'dexterity', 'DEX'], fallback.dex),
    con: read(['con', 'constitution', 'CON'], fallback.con),
    int: read(['int', 'intelligence', 'INT'], fallback.int),
    wis: read(['wis', 'wisdom', 'WIS'], fallback.wis),
    cha: read(['cha', 'charisma', 'CHA'], fallback.cha),
  }
}

export function parseDndBeyondId(input: string): string | null {
  const trimmed = input.trim()
  if (/^\d+$/.test(trimmed)) return trimmed
  const match = trimmed.match(/dndbeyond\.com\/(?:profile\/[^/]+\/)?characters\/(\d+)/i)
    ?? trimmed.match(/character-service\.dndbeyond\.com\/character\/v\d+\/character\/(\d+)/i)
  return match?.[1] ?? null
}

export function sheetFromUnknown(raw: unknown, fallbackName: string, ownerId = 'imported', ownerKind: 'character' | 'persona' = 'character'): FiveESheet {
  const record = asRecord(raw) ?? {}
  const nested = asRecord(record.sheet) ?? asRecord(record.fiveESheet) ?? asRecord(record.data) ?? record
  const blank = createBlankSheet({ ownerId, ownerKind, name: str(nested.name) || fallbackName, ruleset: 'dnd-5.2.1' })
  const abilities = abilityFrom(nested.abilities ?? nested.stats ?? nested.abilityScores, blank.abilities)
  const level = num(nested.level, blank.level)
  const inventoryRaw = nested.inventory ?? nested.equipment ?? nested.items
  const inventory: InventoryItem[] = Array.isArray(inventoryRaw)
    ? inventoryRaw.map((item, index) => {
        const entry = asRecord(item) ?? { name: str(item) }
        return {
          id: str(entry.id) || `item-${index + 1}`,
          name: str(entry.name ?? entry.definition) || `Item ${index + 1}`,
          qty: num(entry.qty ?? entry.quantity, 1),
          notes: str(entry.notes ?? entry.description) || undefined,
          equipped: Boolean(entry.equipped),
          weight: entry.weight == null ? undefined : num(entry.weight, 0),
          bag: entry.bag === 'backpack' || entry.bag === 'party' ? entry.bag : 'equipment',
          attuned: Boolean(entry.attuned),
        }
      })
    : blank.inventory
  const spellsRaw = nested.spells
  const spells: SheetSpell[] = Array.isArray(spellsRaw)
    ? spellsRaw.map((item, index) => {
        const entry = asRecord(item) ?? { name: str(item) }
        return {
          id: str(entry.id) || `spell-${index + 1}`,
          name: str(entry.name) || `Spell ${index + 1}`,
          level: num(entry.level, 0),
          prepared: entry.prepared == null ? true : Boolean(entry.prepared),
          notes: str(entry.notes) || undefined,
        }
      })
    : blank.spells
  return {
    ...blank,
    name: str(nested.name) || fallbackName,
    species: str(nested.species ?? nested.race ?? nested.raceName) || blank.species,
    className: str(nested.className ?? nested.class ?? nested.class_name) || blank.className,
    subclass: str(nested.subclass ?? nested.subclassName) || blank.subclass,
    background: str(nested.background) || blank.background,
    alignment: str(nested.alignment) || blank.alignment,
    level,
    abilities,
    proficiency: num(nested.proficiency ?? nested.proficiencyBonus, proficiencyForLevel(level)),
    saveProficiencies: Array.isArray(nested.saveProficiencies) ? nested.saveProficiencies as FiveESheet['saveProficiencies'] : blank.saveProficiencies,
    skillProficiencies: Array.isArray(nested.skillProficiencies) ? nested.skillProficiencies.map(str) : blank.skillProficiencies,
    ac: num(nested.ac ?? nested.armorClass, blank.ac),
    hp: num(nested.hp ?? nested.hitPoints ?? nested.currentHp, blank.hp),
    maxHp: num(nested.maxHp ?? nested.maxHitPoints, blank.maxHp),
    tempHp: num(nested.tempHp ?? nested.temporaryHitPoints, 0),
    initiative: num(nested.initiative, blank.initiative),
    speed: num(nested.speed, blank.speed),
    attacks: Array.isArray(nested.attacks) ? nested.attacks as FiveESheet['attacks'] : blank.attacks,
    spells,
    spellSlots: Array.isArray(nested.spellSlots) ? nested.spellSlots as FiveESheet['spellSlots'] : blank.spellSlots,
    features: Array.isArray(nested.features) ? nested.features.map((item) => typeof item === 'string' ? item : str(asRecord(item)?.name)) : blank.features,
    inventory,
    gold: num(nested.gold ?? asRecord(nested.currency)?.gp, blank.gold),
    conditions: Array.isArray(nested.conditions) ? nested.conditions.map(str) : blank.conditions,
    notes: str(nested.notes) || blank.notes,
    languages: Array.isArray(nested.languages) ? nested.languages.map(str) : blank.languages,
    senses: asRecord(nested.senses) ? {
      darkvision: num(asRecord(nested.senses)?.darkvision, 0),
      blindsight: num(asRecord(nested.senses)?.blindsight, 0),
      tremorsense: num(asRecord(nested.senses)?.tremorsense, 0),
      truesight: num(asRecord(nested.senses)?.truesight, 0),
    } : blank.senses,
    deathSaves: asRecord(nested.deathSaves) ? {
      successes: num(asRecord(nested.deathSaves)?.successes, 0),
      failures: num(asRecord(nested.deathSaves)?.failures, 0),
    } : blank.deathSaves,
    currency: asRecord(nested.currency) ? {
      cp: num(asRecord(nested.currency)?.cp, 0),
      sp: num(asRecord(nested.currency)?.sp, 0),
      ep: num(asRecord(nested.currency)?.ep, 0),
      gp: num(asRecord(nested.currency)?.gp, num(nested.gold, 0)),
      pp: num(asRecord(nested.currency)?.pp, 0),
    } : blank.currency,
  }
}

export function sheetFromDndBeyondJson(raw: unknown, fallbackName = 'D&D Beyond Character'): FiveESheet {
  const root = asRecord(raw) ?? {}
  const data = asRecord(root.data) ?? root
  const classes = Array.isArray(data.classes) ? data.classes : []
  const firstClass = asRecord(classes[0]) ?? {}
  const classDef = asRecord(firstClass.definition) ?? firstClass
  const race = asRecord(data.race) ?? {}
  const stats = Array.isArray(data.stats) ? data.stats : []
  const statValue = (id: number) => {
    const hit = stats.map(asRecord).find((item) => num(item?.id, 0) === id)
    return num(hit?.value, 10)
  }
  const inventory = Array.isArray(data.inventory) ? data.inventory : []
  const mapped = {
    name: str(data.name) || fallbackName,
    race: str(race.fullName ?? race.baseName ?? data.race),
    class: str(classDef.name ?? firstClass.name),
    subclass: str(asRecord(firstClass.subclassDefinition)?.name),
    background: str(asRecord(data.background)?.definition ? asRecord(asRecord(data.background)?.definition)?.name : data.background),
    level: num(firstClass.level, 1),
    abilities: {
      str: statValue(1),
      dex: statValue(2),
      con: statValue(3),
      int: statValue(4),
      wis: statValue(5),
      cha: statValue(6),
    },
    hp: num(data.baseHitPoints, 8) + num(data.bonusHitPoints, 0),
    maxHp: num(data.baseHitPoints, 8) + num(data.bonusHitPoints, 0) + num(data.overrideHitPoints, 0),
    tempHp: num(data.temporaryHitPoints, 0),
    ac: num(data.armorClass, 10),
    inventory: inventory.map((item, index) => {
      const entry = asRecord(item) ?? {}
      const def = asRecord(entry.definition) ?? entry
      return { id: str(entry.id) || `ddb-${index + 1}`, name: str(def.name) || `Item ${index + 1}`, qty: num(entry.quantity, 1), equipped: Boolean(entry.equipped) }
    }),
    gold: num(asRecord(data.currencies)?.gp, 0),
    notes: str(data.notes ?? asRecord(data.notes)?.backstory),
  }
  return sheetFromUnknown(mapped, fallbackName)
}

export async function fetchDndBeyondSheet(idOrUrl: string): Promise<FiveESheet> {
  const id = parseDndBeyondId(idOrUrl)
  if (!id) throw new Error('Paste a D&D Beyond character URL or numeric ID.')
  const url = `https://character-service.dndbeyond.com/character/v5/character/${id}`
  const res = await proxyFetch(url, { method: 'GET' })
  if (!res.ok) throw new Error(`D&D Beyond HTTP ${res.status}. Upload the character JSON if the live fetch is blocked.`)
  return sheetFromDndBeyondJson(await res.json())
}
