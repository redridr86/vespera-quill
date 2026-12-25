import { describe, expect, it } from 'vitest'
import { IMAGE_SIZE_PRESETS, MAX_IMAGE_EDGE, normalizeImageSize, presetIdFor, snapImageEdge } from './imageSize'
import { snapDimension } from './novelai'

describe('image size selector bounds', () => {
  it('includes portrait, square, and landscape presets up to 1440×1440', () => {
    expect(IMAGE_SIZE_PRESETS.map((preset) => preset.id)).toEqual([
      '512x512', '768x512', '512x768', '832x1216', '1216x832', '1024x1024', '960x1440', '1440x960', '1440x1440',
    ])
    expect(MAX_IMAGE_EDGE).toBe(1440)
  })

  it('snaps custom sizes to multiples of 64 and clamps at 1440', () => {
    expect(snapImageEdge(1000)).toBe(1024)
    expect(normalizeImageSize(1500, 20)).toEqual({ width: 1440, height: 64 })
    expect(normalizeImageSize(1440, 1440)).toEqual({ width: 1440, height: 1440 })
    expect(presetIdFor(1440, 960)).toBe('1440x960')
    expect(presetIdFor(900, 900)).toBe('custom')
    expect(snapDimension(2000, 832)).toBe(1440)
  })
})
