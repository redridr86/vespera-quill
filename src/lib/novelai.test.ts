import { describe, expect, it } from 'vitest'
import { defaultImageSettings } from './imageSettings'
import { buildNovelAiPayload, novelAiModelFamily, paramsVersionFor, snapDimension, unzipFirstImage } from './novelai'

const settings = defaultImageSettings('novelai-image')

describe('NovelAI payload builder', () => {
  it('builds a V3 payload without v4 prompt objects or V4-only fields', () => {
    const payload = buildNovelAiPayload({
      prompt: '1girl, lantern',
      negative: 'lowres',
      model: 'nai-diffusion-3',
      settings,
      seed: 42,
      width: 830,
      height: 1210,
    })
    expect(novelAiModelFamily('nai-diffusion-3')).toBe('v3')
    expect(payload.parameters.params_version).toBe(3)
    expect(payload.parameters.v4_prompt).toBeUndefined()
    expect(payload.parameters.sm).toBe(false)
    expect(payload.parameters.width).toBe(832)
    expect(payload.parameters.height).toBe(1216)
    expect(payload.parameters.noise_schedule).toBe('native')
  })

  it.each([
    ['nai-diffusion-4-curated-preview', 'v4', 3],
    ['nai-diffusion-4.5-full', 'v45', 3],
    ['nai-diffusion-4.5-curated', 'v45', 3],
    ['nai-diffusion-5-full', 'v5', 4],
  ] as const)('builds a structured %s payload', (model, family, version) => {
    const payload = buildNovelAiPayload({
      prompt: 'masterpiece, ashen gate',
      negative: 'lowres, bad anatomy',
      model,
      settings,
      seed: 7,
      width: 832,
      height: 1216,
    })
    expect(novelAiModelFamily(model)).toBe(family)
    expect(paramsVersionFor(model)).toBe(version)
    expect(payload.parameters.params_version).toBe(version)
    expect(payload.parameters.sm).toBeUndefined()
    expect(payload.parameters.sm_dyn).toBeUndefined()
    expect(payload.parameters.v4_prompt).toEqual({
      caption: { base_caption: 'masterpiece, ashen gate', char_captions: [] },
      use_coords: false,
      use_order: true,
    })
    expect(payload.parameters.v4_negative_prompt).toEqual({
      caption: { base_caption: 'lowres, bad anatomy', char_captions: [] },
      legacy_uc: false,
    })
  })

  it('snaps dimensions to multiples of 64', () => {
    expect(snapDimension(1000, 832)).toBe(1024)
    expect(snapDimension(1440, 832)).toBe(1440)
    expect(snapDimension(2000, 832)).toBe(1440)
  })

  it('extracts a PNG from a stored ZIP response', async () => {
    const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4])
    const zip = makeStoredZip('image_0.png', png)
    const copy = new Uint8Array(zip.byteLength)
    copy.set(zip)
    const blob = await unzipFirstImage(copy.buffer)
    expect(blob.type).toBe('image/png')
    expect(new Uint8Array(await blob.arrayBuffer())[0]).toBe(0x89)
  })
})

function makeStoredZip(name: string, data: Uint8Array): Uint8Array {
  const nameBytes = new TextEncoder().encode(name)
  const local = new Uint8Array(30 + nameBytes.length + data.length)
  local[0] = 0x50; local[1] = 0x4b; local[2] = 0x03; local[3] = 0x04
  local[8] = 0
  local[18] = data.length & 255
  local[19] = (data.length >> 8) & 255
  local[26] = nameBytes.length
  local.set(nameBytes, 30)
  local.set(data, 30 + nameBytes.length)

  const central = new Uint8Array(46 + nameBytes.length)
  central[0] = 0x50; central[1] = 0x4b; central[2] = 0x01; central[3] = 0x02
  central[10] = 0
  central[20] = data.length & 255
  central[28] = nameBytes.length
  central.set(nameBytes, 46)

  const eocd = new Uint8Array(22)
  eocd[0] = 0x50; eocd[1] = 0x4b; eocd[2] = 0x05; eocd[3] = 0x06
  eocd[8] = 1
  eocd[10] = 1
  eocd[12] = central.length & 255
  eocd[16] = local.length & 255

  const out = new Uint8Array(local.length + central.length + eocd.length)
  out.set(local, 0)
  out.set(central, local.length)
  out.set(eocd, local.length + central.length)
  return out
}
