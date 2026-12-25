import { describe, expect, it } from 'vitest'
import { closedLightbox, openLightbox, panLightbox, resetLightbox, zoomLightbox } from './lightbox'

describe('lightbox state', () => {
  it('opens, zooms, pans, and resets an image', () => {
    const opened = openLightbox({ src: 'data:image/png;base64,abc', title: 'Lantern' })
    expect(opened.open).toBe(true)
    expect(opened.fit).toBe(true)
    const zoomed = zoomLightbox(opened, 2)
    expect(zoomed.zoom).toBe(2)
    expect(zoomed.fit).toBe(false)
    const panned = panLightbox(zoomed, 12, -8)
    expect(panned.panX).toBe(12)
    expect(panned.panY).toBe(-8)
    expect(resetLightbox(panned, '100%')).toMatchObject({ zoom: 1, panX: 0, panY: 0, fit: false })
    expect(resetLightbox(panned, 'fit')).toMatchObject({ zoom: 1, fit: true })
    expect(closedLightbox().open).toBe(false)
  })

  it('clamps zoom to the supported range', () => {
    const opened = openLightbox({ src: 'x' })
    expect(zoomLightbox(opened, 99).zoom).toBe(8)
    expect(zoomLightbox(opened, 0).zoom).toBe(0.25)
  })
})
