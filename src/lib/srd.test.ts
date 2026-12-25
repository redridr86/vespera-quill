import { describe, expect, it } from 'vitest'
import { findMonster, loadSrdCompendium, searchSrd } from './srd'

describe('SRD 5.2.1 loader', () => {
  it('loads the bundled compendium collections', () => {
    const srd = loadSrdCompendium()
    expect(srd.species.map((s) => s.name)).toEqual(expect.arrayContaining(['Human', 'Elf', 'Dwarf', 'Tiefling']))
    expect(srd.classes.map((c) => c.name)).toEqual(expect.arrayContaining(['Fighter', 'Wizard', 'Rogue']))
    expect(srd.subclasses.length).toBeGreaterThanOrEqual(12)
    expect(srd.backgrounds.length).toBe(4)
    expect(srd.spells.length).toBeGreaterThan(100)
    expect(srd.equipment.length).toBeGreaterThan(50)
    expect(srd.feats.length).toBeGreaterThan(10)
    expect(srd.monsters.length).toBeGreaterThan(50)
    expect(srd.index.license.srd).toBe('5.2.1')
  })

  it('finds sample monsters and search hits', () => {
    expect(findMonster('Owlbear')?.name).toBe('Owlbear')
    expect(searchSrd('fireball').some((h) => h.name === 'Fireball')).toBe(true)
  })
})
