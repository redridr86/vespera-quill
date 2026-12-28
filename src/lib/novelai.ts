import type { ImageGenSettings } from '../types'

export interface NovelAiCaption {
  base_caption: string
  char_captions: Array<{ char_caption: string; centers: Array<{ x: number; y: number }> }>
}

export interface NovelAiRequestBody {
  input: string
  model: string
  action: 'generate'
  parameters: Record<string, unknown>
}

export function novelAiModelFamily(model: string): 'v3' | 'v4' | 'v45' | 'v5' {
  const id = model.toLowerCase()
  if (id.includes('diffusion-5') || id.includes('nai-diffusion-5')) return 'v5'
  if (id.includes('4.5') || id.includes('4-5')) return 'v45'
  if (id.includes('diffusion-4') || id.includes('nai-diffusion-4')) return 'v4'
  return 'v3'
}

export function snapDimension(value: number, fallback: number): number {
  const raw = Number.isFinite(value) && value > 0 ? value : fallback
  return Math.min(1440, Math.max(64, Math.round(raw / 64) * 64))
}

export function paramsVersionFor(model: string): number {
  return novelAiModelFamily(model) === 'v5' ? 4 : 3
}

function caption(text: string): NovelAiCaption {
  return { base_caption: text, char_captions: [] }
}

export function buildNovelAiPayload(options: {
  prompt: string
  negative: string
  model: string
  settings: ImageGenSettings
  seed: number
  width: number
  height: number
  extra?: Record<string, unknown>
}): NovelAiRequestBody {
  const family = novelAiModelFamily(options.model)
  const width = snapDimension(options.width, 832)
  const height = snapDimension(options.height, 1216)
  const ucPreset = Number(options.settings.ucPreset)
  const parameters: Record<string, unknown> = {
    params_version: paramsVersionFor(options.model),
    width,
    height,
    scale: options.settings.promptGuidance,
    sampler: options.settings.sampler || 'k_euler_ancestral',
    steps: options.settings.steps,
    seed: options.seed,
    n_samples: 1,
    ucPreset: Number.isFinite(ucPreset) ? ucPreset : 0,
    qualityToggle: true,
    negative_prompt: options.negative,
    cfg_rescale: options.settings.guidanceRescale,
    noise_schedule: family === 'v3' && options.settings.noiseSchedule === 'karras'
      ? 'native'
      : options.settings.noiseSchedule || (family === 'v3' ? 'native' : 'karras'),
    dynamic_thresholding: false,
    ...(options.extra ?? {}),
  }
  // Custom parameters are merged last; never let them replace the chosen size.
  parameters.width = width
  parameters.height = height

  if (family === 'v3') {
    parameters.sm = false
    parameters.sm_dyn = false
  } else {
    delete parameters.sm
    delete parameters.sm_dyn
    parameters.v4_prompt = {
      caption: caption(options.prompt),
      use_coords: false,
      use_order: true,
    }
    parameters.v4_negative_prompt = {
      caption: caption(options.negative),
      legacy_uc: false,
    }
    parameters.legacy_v3_extend = false
    parameters.prefer_brownian = true
    parameters.deliberate_euler_ancestral_bug = false
    parameters.use_coords = false
    parameters.characterPrompts = []
    if (family === 'v5' && options.settings.characterReferencesWithoutArtStyle) {
      parameters.normalize_reference_strength_multiple = true
    }
  }

  return {
    input: options.prompt,
    model: options.model,
    action: 'generate',
    parameters,
  }
}

export function isNovelAiV4Plus(model: string): boolean {
  return novelAiModelFamily(model) !== 'v3'
}

function readU32(bytes: Uint8Array, offset: number): number {
  return bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16) | (bytes[offset + 3] << 24)
}

function findEocd(bytes: Uint8Array): number {
  for (let i = bytes.length - 22; i >= 0; i -= 1) {
    if (bytes[i] === 0x50 && bytes[i + 1] === 0x4b && bytes[i + 2] === 0x05 && bytes[i + 3] === 0x06) return i
  }
  return -1
}

export async function unzipFirstImage(buffer: ArrayBuffer): Promise<Blob> {
  const bytes = new Uint8Array(buffer)
  if (bytes[0] === 0x89 && bytes[1] === 0x50) return new Blob([bytes], { type: 'image/png' })
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return new Blob([bytes], { type: 'image/jpeg' })

  const eocd = findEocd(bytes)
  const entries: Array<{ name: string; method: number; compressed: number; localOffset: number }> = []
  if (eocd >= 0) {
    const count = bytes[eocd + 10] | (bytes[eocd + 11] << 8)
    let offset = readU32(bytes, eocd + 16)
    for (let i = 0; i < count && offset + 46 <= bytes.length; i += 1) {
      if (!(bytes[offset] === 0x50 && bytes[offset + 1] === 0x4b && bytes[offset + 2] === 0x01 && bytes[offset + 3] === 0x02)) break
      const method = bytes[offset + 10] | (bytes[offset + 11] << 8)
      const compressed = readU32(bytes, offset + 20)
      const nameLen = bytes[offset + 28] | (bytes[offset + 29] << 8)
      const extraLen = bytes[offset + 30] | (bytes[offset + 31] << 8)
      const commentLen = bytes[offset + 32] | (bytes[offset + 33] << 8)
      const localOffset = readU32(bytes, offset + 42)
      const name = new TextDecoder().decode(bytes.slice(offset + 46, offset + 46 + nameLen))
      entries.push({ name, method, compressed, localOffset })
      offset += 46 + nameLen + extraLen + commentLen
    }
  }

  const candidates = entries.length
    ? entries
    : scanLocalHeaders(bytes)

  for (const entry of candidates) {
    if (entry.name && !/\.(png|jpg|jpeg|webp)$/i.test(entry.name) && entry.name.includes('.')) continue
    const local = entry.localOffset
    if (local + 30 > bytes.length) continue
    const nameLen = bytes[local + 26] | (bytes[local + 27] << 8)
    const extraLen = bytes[local + 28] | (bytes[local + 29] << 8)
    const dataStart = local + 30 + nameLen + extraLen
    const data = bytes.slice(dataStart, dataStart + entry.compressed)
    if (entry.method === 0) return new Blob([data], { type: entry.name.endsWith('.webp') ? 'image/webp' : 'image/png' })
    if (entry.method === 8) {
      const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
      const inflated = await new Response(stream).arrayBuffer()
      return new Blob([inflated], { type: 'image/png' })
    }
  }
  throw new Error('NovelAI response did not contain an image.')
}

function scanLocalHeaders(bytes: Uint8Array): Array<{ name: string; method: number; compressed: number; localOffset: number }> {
  const entries: Array<{ name: string; method: number; compressed: number; localOffset: number }> = []
  let offset = 0
  while (offset + 30 < bytes.length) {
    if (!(bytes[offset] === 0x50 && bytes[offset + 1] === 0x4b && bytes[offset + 2] === 0x03 && bytes[offset + 3] === 0x04)) break
    const method = bytes[offset + 8] | (bytes[offset + 9] << 8)
    const compressed = readU32(bytes, offset + 18)
    const nameLen = bytes[offset + 26] | (bytes[offset + 27] << 8)
    const extraLen = bytes[offset + 28] | (bytes[offset + 29] << 8)
    const name = new TextDecoder().decode(bytes.slice(offset + 30, offset + 30 + nameLen))
    entries.push({ name, method, compressed, localOffset: offset })
    offset += 30 + nameLen + extraLen + compressed
    if (!compressed) break
  }
  return entries
}
