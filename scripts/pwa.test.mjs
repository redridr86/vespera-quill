import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

describe('PWA manifest and service worker', () => {
  it('ships an installable manifest and service worker', () => {
    const manifest = JSON.parse(readFileSync(resolve('public/manifest.webmanifest'), 'utf8'))
    expect(manifest.name).toBe('Vespera Quill')
    expect(manifest.short_name).toBe('Vespera Quill')
    expect(manifest.display).toBe('standalone')
    expect(manifest.background_color).toBe('#0b0d14')
    expect(manifest.theme_color).toBe('#0b0d14')
    expect(manifest.icons.some((icon) => icon.sizes === '192x192')).toBe(true)
    expect(manifest.icons.some((icon) => icon.sizes === '512x512')).toBe(true)
    expect(manifest.icons.some((icon) => icon.purpose === 'maskable')).toBe(true)
    const sw = readFileSync(resolve('public/sw.js'), 'utf8')
    expect(sw).toContain('vespera-quill-v0.0.4')
    expect(manifest.version).toBe('0.0.4')
    expect(sw).toContain('/api/')
  })
})
