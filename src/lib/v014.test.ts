import { afterEach, describe, expect, it, vi } from 'vitest'
import { APP_VERSION } from '../version'
import {
  illustrationSizeFor,
  orientImageSize,
  resolveIllustrationSize,
  XAI_SIZE_HINT,
} from './illustrator/size'
import { defaultIllustratorSettings, ensureIllustratorSettings } from './illustrator/defaults'
import { ensureImageSettings } from './imageSettings'
import { reviewDialogModel } from './illustrator/review'
import { nearestXaiAspectRatio, xaiResolutionForSize } from './imageAspect'
import type { ConnectorConfig, IllustratorSettings } from '../types'
import { buildNovelAiPayload } from './novelai'
import { generateImage } from './imageGen'
import { defaultImageSettings } from './imageSettings'
import { resolveIllustratorSettings } from './illustrator/defaults'
import { sizeForXaiChoice, xaiRequestLabel } from './imageAspect'

const follow = { illustrationWidth: 896, illustrationHeight: 1280, useConnectionImageSize: true }
const override = { illustrationWidth: 896, illustrationHeight: 1280, useConnectionImageSize: false }

describe('v0.1.4 Illustrator follows the Settings image size', () => {
  it('is version 0.1.4', () => {
    expect(APP_VERSION).toBe('0.1.4')
  })

  it('changes the illustration size when the connection Settings size changes', () => {
    const small = resolveIllustrationSize({ aspectRatio: 'portrait', settings: follow, connectionSize: { width: 512, height: 768 } })
    const large = resolveIllustrationSize({ aspectRatio: 'portrait', settings: follow, connectionSize: { width: 960, height: 1440 } })
    expect(small).toMatchObject({ width: 512, height: 768, source: 'connection' })
    expect(large).toMatchObject({ width: 960, height: 1440, source: 'connection' })
    // Square settings sizes also change visibly.
    expect(resolveIllustrationSize({ aspectRatio: 'portrait', settings: follow, connectionSize: { width: 1024, height: 1024 } })).toMatchObject({ width: 1024, height: 1024 })
    expect(resolveIllustrationSize({ aspectRatio: 'portrait', settings: follow, connectionSize: { width: 1440, height: 1440 } })).toMatchObject({ width: 1440, height: 1440 })
    expect(resolveIllustrationSize({ aspectRatio: 'landscape', settings: follow, connectionSize: { width: 512, height: 512 } })).toMatchObject({ width: 512, height: 512 })
  })

  it('orients the Settings size by the aspect the writer chose', () => {
    const conn = { width: 768, height: 512 }
    expect(orientImageSize(conn.width, conn.height, 'portrait')).toEqual({ width: 512, height: 768 })
    expect(orientImageSize(conn.width, conn.height, 'landscape')).toEqual({ width: 768, height: 512 })
    expect(orientImageSize(conn.width, conn.height, 'square')).toEqual({ width: 768, height: 768 })
    expect(orientImageSize(960, 1440, 'square')).toEqual({ width: 1440, height: 1440 })
    // Clamped to 1440 and snapped to multiples of 64.
    expect(orientImageSize(3000, 2000, 'portrait')).toEqual({ width: 1440, height: 1440 })
    expect(orientImageSize(800, 1200, 'landscape')).toEqual({ width: 1216, height: 832 })
  })

  it('makes NovelAI follow the Settings size instead of a hardcoded table', () => {
    const a = resolveIllustrationSize({ aspectRatio: 'portrait', settings: follow, connectionSize: { width: 1024, height: 1024 } })
    const b = resolveIllustrationSize({ aspectRatio: 'landscape', settings: follow, connectionSize: { width: 960, height: 1440 } })
    expect(a).toMatchObject({ width: 1024, height: 1024 })
    expect(b).toMatchObject({ width: 1440, height: 960 })
    expect(illustrationSizeFor({ aspectRatio: 'portrait', provider: 'novelai-image', defaultWidth: 512, defaultHeight: 768 })).toEqual({ width: 512, height: 768 })
    expect(illustrationSizeFor({ aspectRatio: 'square', provider: 'novelai-image', defaultWidth: 512, defaultHeight: 768 })).toEqual({ width: 768, height: 768 })
    const nai = ensureImageSettings({ id: 'image-primary', kind: 'image', provider: 'novelai-image' } as ConnectorConfig)
    expect(resolveIllustrationSize({ aspectRatio: 'portrait', settings: follow, connectionSize: nai })).toMatchObject({ width: 832, height: 1216 })
  })

  it('uses the Illustrator width/height only when the override is on', () => {
    const conn = { width: 512, height: 512 }
    expect(resolveIllustrationSize({ aspectRatio: 'portrait', settings: follow, connectionSize: conn })).toMatchObject({ width: 512, height: 512, source: 'connection' })
    expect(resolveIllustrationSize({ aspectRatio: 'portrait', settings: override, connectionSize: conn })).toMatchObject({ width: 896, height: 1280, source: 'override' })
    expect(resolveIllustrationSize({ aspectRatio: 'landscape', settings: override, connectionSize: conn })).toMatchObject({ width: 1280, height: 896, source: 'override' })
    expect(resolveIllustrationSize({ aspectRatio: 'square', settings: { ...override, illustrationWidth: 640, illustrationHeight: 640 }, connectionSize: conn })).toMatchObject({ width: 640, height: 640 })
  })

  it('defaults and migrates saved settings to use the connection image size', () => {
    expect(defaultIllustratorSettings().useConnectionImageSize).toBe(true)
    expect(ensureIllustratorSettings(null).useConnectionImageSize).toBe(true)
    const legacy = { ...defaultIllustratorSettings(), illustrationWidth: 768, illustrationHeight: 1024 } as Partial<IllustratorSettings>
    delete legacy.useConnectionImageSize
    expect(ensureIllustratorSettings(legacy).useConnectionImageSize).toBe(true)
    expect(ensureIllustratorSettings({ ...defaultIllustratorSettings(), useConnectionImageSize: false }).useConnectionImageSize).toBe(false)
    // A missing flag behaves like ON.
    expect(resolveIllustrationSize({ aspectRatio: 'portrait', settings: { illustrationWidth: 896, illustrationHeight: 1280 }, connectionSize: { width: 512, height: 768 } })).toMatchObject({ width: 512, height: 768 })
  })

  it('shows the size that will be sent in the review dialog, with the xAI hint text', () => {
    const size = resolveIllustrationSize({ aspectRatio: 'landscape', settings: follow, connectionSize: { width: 960, height: 1440 } })
    const model = reviewDialogModel({
      messageId: 'm1', prompt: 'p', negativePrompt: '', style: '', aspectRatio: 'landscape',
      width: size.width, height: size.height, reason: '', characters: [], trigger: 'manual', generateBackground: false,
    })
    expect(model.sizeLabel).toBe('Illustration | 1440x960')
    expect(nearestXaiAspectRatio(size.width, size.height)).toBe('3:2')
    expect(xaiResolutionForSize(size.width, size.height)).toBe('2k')
    expect(xaiResolutionForSize(960, 1216)).toBe('1k')
    expect(XAI_SIZE_HINT).toBe('xAI picks the closest aspect ratio; sizes of 1400px or more use 2K.')
  })

  it('passes the global Illustrator settings (not per-chat overrides) through to size resolution', () => {
    const saved = ensureIllustratorSettings({ ...defaultIllustratorSettings(), useConnectionImageSize: false, illustrationWidth: 640, illustrationHeight: 1024 })
    const resolved = resolveIllustratorSettings(saved, { enabled: true, imageConnectorId: '' })
    expect(resolved.useConnectionImageSize).toBe(false)
    expect(resolveIllustrationSize({ aspectRatio: 'portrait', settings: resolved, connectionSize: { width: 832, height: 1216 } })).toMatchObject({ width: 640, height: 1024, source: 'override' })
    const followResolved = resolveIllustratorSettings(ensureIllustratorSettings({ ...defaultIllustratorSettings() }), null)
    expect(resolveIllustrationSize({ aspectRatio: 'landscape', settings: followResolved, connectionSize: { width: 960, height: 1440 } })).toMatchObject({ width: 1440, height: 960, source: 'connection' })
  })

  it('sends the chosen size to NovelAI and keeps custom parameters from overriding it', () => {
    const settings = defaultImageSettings('novelai-image')
    for (const model of ['nai-diffusion-3', 'nai-diffusion-4.5-full', 'nai-diffusion-5-full']) {
      const payload = buildNovelAiPayload({
        prompt: 'p', negative: 'n', model, settings, seed: 1,
        width: 1024, height: 1024,
        extra: { width: 832, height: 1216, steps: 30 },
      })
      expect(payload.parameters.width).toBe(1024)
      expect(payload.parameters.height).toBe(1024)
      expect(payload.parameters.steps).toBe(30)
    }
    const odd = buildNovelAiPayload({ prompt: 'p', negative: 'n', model: 'nai-diffusion-4.5-full', settings, seed: 1, width: 1000, height: 1400 })
    expect(odd.parameters.width).toBe(1024)
    expect(odd.parameters.height).toBe(1408)
  })

  it('labels what xAI will be asked for and maps xAI-native choices to pixels', () => {
    expect(xaiRequestLabel(896, 1280)).toBe('2:3 at 1K')
    expect(xaiRequestLabel(832, 1216)).toBe('2:3 at 1K')
    expect(xaiRequestLabel(1440, 1440)).toBe('1:1 at 2K')
    expect(sizeForXaiChoice('2:3', '1k')).toEqual({ width: 704, height: 1024 })
    expect(sizeForXaiChoice('3:2', '2k')).toEqual({ width: 1440, height: 960 })
    expect(sizeForXaiChoice('1:1', '2k')).toEqual({ width: 1440, height: 1440 })
  })
})

const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4])

function storedZip(name: string, data: Uint8Array): Uint8Array {
  const nameBytes = new TextEncoder().encode(name)
  const local = new Uint8Array(30 + nameBytes.length + data.length)
  local[0] = 0x50; local[1] = 0x4b; local[2] = 0x03; local[3] = 0x04
  local[18] = data.length & 255
  local[26] = nameBytes.length
  local.set(nameBytes, 30)
  local.set(data, 30 + nameBytes.length)
  const central = new Uint8Array(46 + nameBytes.length)
  central[0] = 0x50; central[1] = 0x4b; central[2] = 0x01; central[3] = 0x02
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

class FileReaderPolyfill {
  result: string | ArrayBuffer | null = null
  onload: ((event: { target: FileReaderPolyfill }) => void) | null = null
  onerror: ((event: unknown) => void) | null = null
  readAsDataURL(blob: Blob) {
    void blob.arrayBuffer().then((buffer) => {
      const bytes = new Uint8Array(buffer)
      let binary = ''
      for (const byte of bytes) binary += String.fromCharCode(byte)
      this.result = `data:${blob.type || 'image/png'};base64,${btoa(binary)}`
      this.onload?.({ target: this })
    }).catch((error) => this.onerror?.(error))
  }
}

describe('v0.1.4 NovelAI request uses the Illustrator-resolved size', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('posts the Settings-derived illustration size to NovelAI', async () => {
    const bodies: Array<{ parameters?: Record<string, unknown> }> = []
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.includes('/api/library/status')) return new Response('no', { status: 404 })
      bodies.push(JSON.parse(String(init?.body ?? '{}')))
      const zip = storedZip('image_0.png', PNG)
      const copy = new Uint8Array(zip.byteLength)
      copy.set(zip)
      return new Response(copy, { status: 200, headers: { 'content-type': 'application/zip' } })
    })
    vi.stubGlobal('fetch', fetchMock)
    vi.stubGlobal('FileReader', FileReaderPolyfill)
    const connector: ConnectorConfig = {
      id: 'image-primary', kind: 'image', provider: 'novelai-image', label: 'NovelAI',
      baseUrl: 'https://image.novelai.net', apiKey: 'nai-test-key', model: 'nai-diffusion-4.5-full', enabled: true,
      image: { ...defaultImageSettings('novelai-image'), width: 1024, height: 1024, customParameters: '{ "width": 832, "height": 1216 }' },
    }
    const settings = ensureIllustratorSettings(null)
    const portrait = resolveIllustrationSize({ aspectRatio: 'portrait', settings, connectionSize: ensureImageSettings(connector) })
    const landscape = resolveIllustrationSize({ aspectRatio: 'landscape', settings, connectionSize: { width: 960, height: 1440 } })
    await generateImage({ prompt: 'a', negative: '', connector, width: portrait.width, height: portrait.height })
    await generateImage({ prompt: 'b', negative: '', connector, width: landscape.width, height: landscape.height })
    expect(bodies[0].parameters?.width).toBe(1024)
    expect(bodies[0].parameters?.height).toBe(1024)
    expect(bodies[1].parameters?.width).toBe(1440)
    expect(bodies[1].parameters?.height).toBe(960)
  })
})
