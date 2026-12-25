import { describe, expect, it } from 'vitest'
import { composePrompt, defaultPromptFor, loadCompendiumPromptPack, promptEntryFor } from './compendiumPrompts'
import { resolveCompendiumArt } from './compendiumArt'

const STAT_DUMP = /\b(?:AC|HP|CR)\s*[:.]?\s*\d+|\b\d+d\d+\b|\b(?:saving throw|hit points?|armor class)\b.{0,12}\d|\bDC\s*\d+/i

describe('compendium visual prompt pack', () => {
  it('covers all 1,400 SRD entries with visual-only prompts and style keys', () => {
    const pack = loadCompendiumPromptPack()
    const entries = Object.values(pack.collections).flat()
    expect(pack.styles.dark_fantasy_anime.prompt).toContain('dark fantasy anime')
    expect(pack.styles.fantasy_anime.prompt).toContain('high-fantasy anime')
    expect(entries).toHaveLength(1400)
    expect(pack.entryCount).toBe(1400)
    const visuals = new Set(entries.map((entry) => entry.visualPrompt))
    expect(visuals.size).toBe(1400)
    for (const entry of entries) {
      expect(entry.visualPrompt.length).toBeGreaterThanOrEqual(80)
      expect(entry.prompt).toContain(entry.visualPrompt)
      expect(entry.negativePrompt.length).toBeGreaterThan(20)
      expect(['dark_fantasy_anime', 'fantasy_anime']).toContain(entry.styleKey)
      expect(STAT_DUMP.test(entry.visualPrompt)).toBe(false)
      if (entry.collection === 'monsters') expect(entry.styleKey).toBe('dark_fantasy_anime')
    }
  })

  it('classifies iconic entries and supplies Generate Art defaults', () => {
    expect(promptEntryFor('monsters', 'aboleth')?.styleKey).toBe('dark_fantasy_anime')
    expect(promptEntryFor('classes', 'wizard')?.styleKey).toBe('fantasy_anime')
    expect(promptEntryFor('spells', 'fireball')?.styleKey).toBe('fantasy_anime')
    expect(promptEntryFor('spells', 'eldritch-blast')?.styleKey).toBe('dark_fantasy_anime')
    expect(promptEntryFor('spells', 'cure-wounds')?.styleKey).toBe('fantasy_anime')
    expect(promptEntryFor('magicItems', 'demon-armor')?.styleKey).toBe('dark_fantasy_anime')
    expect(promptEntryFor('magicItems', 'bag-of-holding')?.styleKey).toBe('fantasy_anime')
    const aboleth = defaultPromptFor('monsters', 'aboleth', 'Aboleth')
    expect(aboleth.prompt).toContain('aboleth')
    expect(aboleth.prompt).toContain('dark fantasy anime')
    const wizard = defaultPromptFor('classes', 'wizard', 'Wizard')
    expect(wizard.prompt).toContain('high-fantasy anime')
    const switched = composePrompt(promptEntryFor('classes', 'wizard')!, 'dark_fantasy_anime')
    expect(switched).toContain('dark fantasy anime')
  })
})

describe('preinstalled art precedence', () => {
  const manifest = { version: 1, count: 1, files: { 'monsters:aboleth': 'monsters__aboleth.webp' } }

  it('prefers user art over preinstalled webp and falls back cleanly', () => {
    const user = resolveCompendiumArt('monsters', 'aboleth', {
      key: 'monsters:aboleth',
      coverId: 'img-1',
      images: [{ id: 'img-1', url: 'data:image/png,user', prompt: 'custom', createdAt: 1 }],
    }, manifest)
    expect(user.source).toBe('user')
    expect(user.url).toBe('data:image/png,user')

    const preinstalled = resolveCompendiumArt('monsters', 'aboleth', {
      key: 'monsters:aboleth',
      preferPreinstalled: true,
      images: [{ id: 'img-1', url: 'data:image/png,user', prompt: 'custom', createdAt: 1 }],
    }, manifest)
    expect(preinstalled.source).toBe('preinstalled')
    expect(preinstalled.url).toBe('/api/compendium-art/monsters__aboleth.webp')

    const missing = resolveCompendiumArt('monsters', 'tarrasque', undefined, manifest)
    expect(missing.source).toBe('fallback')
  })
})
