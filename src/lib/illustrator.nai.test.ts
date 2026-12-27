import { afterEach, describe, expect, it, vi } from 'vitest'
import { generateImage } from './imageGen'
import { defaultImageSettings } from './imageSettings'
import type { ConnectorConfig } from '../types'

const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4])

function storedZip(name: string, data: Uint8Array): Uint8Array {
  const nameBytes = new TextEncoder().encode(name)
  const local = new Uint8Array(30 + nameBytes.length + data.length)
  local[0] = 0x50; local[1] = 0x4b; local[2] = 0x03; local[3] = 0x04
  local[18] = data.length & 255
  local[19] = (data.length >> 8) & 255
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

describe('NovelAI illustrator image integration', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('posts a NovelAI payload with native negatives, mapped size, and intact tag weights', async () => {
    const zip = storedZip('image_0.png', PNG)
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.includes('/api/library/status')) return new Response('no', { status: 404 })
      const body = JSON.parse(String(init?.body ?? '{}')) as { input?: string; parameters?: Record<string, unknown> }
      expect(url).toContain('/ai/generate-image')
      expect(body.input).toContain('{navy hoodie}')
      expect(body.input).toContain('1.2::blue eyes::')
      expect(body.parameters?.negative_prompt).toBe('lowres, [bad hands], 1.1::text::')
      expect(body.parameters?.width).toBe(832)
      expect(body.parameters?.height).toBe(1216)
      const copy = new Uint8Array(zip.byteLength)
      copy.set(zip)
      return new Response(copy, { status: 200, headers: { 'content-type': 'application/zip' } })
    })
    vi.stubGlobal('fetch', fetchMock)
    vi.stubGlobal('FileReader', FileReaderPolyfill)

    const connector: ConnectorConfig = {
      id: 'image-primary',
      kind: 'image',
      provider: 'novelai-image',
      label: 'NovelAI',
      baseUrl: 'https://image.novelai.net',
      apiKey: 'nai-test-key',
      model: 'nai-diffusion-4.5-full',
      enabled: true,
      image: defaultImageSettings('novelai-image'),
    }
    const result = await generateImage({
      prompt: '1girl, {navy hoodie}, 1.2::blue eyes::, rain',
      negative: 'lowres, [bad hands], 1.1::text::',
      connector,
      width: 832,
      height: 1216,
    })
    expect(result.mocked).toBe(false)
    expect(fetchMock.mock.calls.some((call) => String(call[0]).includes('/ai/generate-image'))).toBe(true)
  })
})
