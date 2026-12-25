import { describe, expect, it, beforeEach } from 'vitest'
import { readIncomingPrompt, resetIncomingPrompts, saveIncomingPrompt } from './compendium-prompt.mjs'

describe('compendium incoming prompt bridge', () => {
  beforeEach(() => resetIncomingPrompts())

  it('stores and returns a prompt for an entry id', () => {
    saveIncomingPrompt('monsters:aboleth', 'eel-like aberration, mucus sheen, underwater gloom')
    expect(readIncomingPrompt('monsters:aboleth')?.prompt).toContain('eel-like aberration')
    expect(readIncomingPrompt('monsters:aboleth', true)?.prompt).toContain('underwater gloom')
    expect(readIncomingPrompt('monsters:aboleth')).toBeNull()
  })
})
