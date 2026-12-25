import { describe, expect, it } from 'vitest'
import { createSampleSnapshot } from '../data/sample'
import { loadSrdCompendium } from './srd'

describe('compendium dataset and art records', () => {
  it('loads the expanded SRD 5.2.1 collections', () => {
    const data = loadSrdCompendium()
    expect(data.magicItems.length).toBeGreaterThan(200)
    expect(data.glossary.some((entry) => entry.name === 'Blinded')).toBe(true)
    expect(data.rules.some((entry) => entry.name === 'D20 Tests')).toBe(true)
  })

  it('keeps generated art keyed to a compendium entry', () => {
    const snap = createSampleSnapshot()
    snap.compendiumArt['monsters:aboleth'] = {
      key: 'monsters:aboleth',
      coverId: 'img-1',
      images: [{ id: 'img-1', url: 'data:image/svg+xml,aboleth', prompt: 'Aboleth portrait', createdAt: 1 }],
    }
    expect(snap.compendiumArt['monsters:aboleth'].images).toHaveLength(1)
    expect(snap.compendiumDockWidth).toBe(560)
  })
})
