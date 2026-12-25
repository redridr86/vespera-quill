import { describe, expect, it } from 'vitest'
import { personalityFilled, sectionStatus, tokenCount } from './cardEditor'
import { SAMPLE_CHARACTERS } from '../data/sample'

describe('Marinara card editor state', () => {
  it('counts tokens and personality completion', () => {
    expect(tokenCount('')).toBe(0)
    expect(tokenCount('A guarded captain')).toBeGreaterThan(2)
    const garrick = SAMPLE_CHARACTERS[0]
    expect(personalityFilled(garrick)).toBeGreaterThanOrEqual(3)
    expect(sectionStatus('basics', garrick)).toBe('Done')
    expect(sectionStatus('game-stats', { gameStats: { enabled: false, iconMode: 'avatar', trackerFields: [], tree: 'auto', strongIn: [], weakIn: [], startingSheets: {} } })).toBe('Off')
  })
})
