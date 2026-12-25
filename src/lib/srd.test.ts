import { describe, expect, it } from 'vitest'
import { loadSrdCompendium, searchSrd } from './srd'

describe('SRD 5.2.1 loader', () => {
  it('loads the bundled compendium collections', () => {
    const data = loadSrdCompendium()
    expect(data.meta.id).toBe('srd-5.2.1')
    expect(data.species.length).toBe(9)
    expect(data.classes.length).toBe(12)
    expect(data.subclasses.length).toBe(12)
    expect(data.backgrounds.length).toBe(4)
    expect(data.feats.length).toBeGreaterThanOrEqual(17)
    expect(data.spells.length).toBe(339)
    expect(data.equipment.length).toBeGreaterThan(100)
    expect(data.monsters.length).toBeGreaterThan(200)
    expect(data.magicItems.length).toBeGreaterThan(200)
    expect(data.glossary.length).toBeGreaterThan(80)
    expect(data.rules.length).toBeGreaterThan(20)
    expect(data.monsters.some((monster) => monster.name === 'Aboleth')).toBe(true)
    expect(data.magicItems.some((item) => item.name === 'Bag of Holding' || item.name.includes('Bag of Holding'))).toBe(true)
    expect(data.species.some((s) => s.name === 'Human')).toBe(true)
    expect(data.classes.some((c) => c.name === 'Fighter')).toBe(true)
  })

  it('searches across collections', () => {
    const hits = searchSrd('fireball')
    expect(hits.some((hit) => hit.name.toLowerCase().includes('fireball'))).toBe(true)
  })
})
