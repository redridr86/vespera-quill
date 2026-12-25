import type { Character, ChatMessage, ConnectorConfig, ImageGenSettings, Persona } from '../types'
import { ensureImageSettings, parseCustomParameters, resolutionForCharacterCount } from './imageSettings'
import { saveLibraryItem } from './libraryApi'

export interface ImageGenRequest {
  prompt: string
  negative: string
  connector: ConnectorConfig
  characterCount?: number
  forceMock?: boolean
}

export interface ImageGenResult {
  dataUrl: string
  blob: Blob
  mocked: boolean
  detail: string
}

export function assembleImagePrompt(options: {
  scene: string
  characters: Character[]
  persona?: Persona | null
  settings: ImageGenSettings
  extra?: string
}): { prompt: string; negative: string } {
  const tags = [
    ...options.characters.filter((c) => c.inScene).flatMap((c) => [c.name, c.appearance, ...c.tags]),
    options.persona?.name,
    options.persona?.appearance,
    ...(options.persona?.tags ?? []),
  ].filter(Boolean)
  const style = options.settings.useDanbooru || options.settings.styleProfile === 'Anime'
    ? options.settings.styleProfile
    : options.settings.styleProfile
  const body = [options.scene, options.extra, tags.join(', '), style, options.settings.promptingInstructions]
    .map((part) => String(part ?? '').trim())
    .filter(Boolean)
    .join(', ')
  const prompt = [options.settings.promptPrefix, body].filter(Boolean).join(', ')
  const negative = options.settings.negativePrefix
  return { prompt, negative }
}

export function promptFromMessage(message: ChatMessage, extras: Omit<Parameters<typeof assembleImagePrompt>[0], 'scene'>): { prompt: string; negative: string } {
  return assembleImagePrompt({ ...extras, scene: `${message.speakerName}: ${message.content}` })
}

function hashHue(text: string): number {
  let hash = 0
  for (let i = 0; i < text.length; i += 1) hash = (hash * 31 + text.charCodeAt(i)) >>> 0
  return hash % 360
}

export function mockIllustration(prompt: string, width = 832, height = 1216): ImageGenResult {
  const hue = hashHue(prompt)
  const hue2 = (hue + 48) % 360
  const title = prompt.slice(0, 72).replace(/[<>&]/g, '')
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="hsl(${hue} 42% 18%)"/>
      <stop offset="1" stop-color="hsl(${hue2} 38% 8%)"/>
    </linearGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#sky)"/>
  <circle cx="${Math.round(width * 0.72)}" cy="${Math.round(height * 0.16)}" r="${Math.round(width * 0.08)}" fill="hsl(${hue2} 70% 78%)" opacity="0.9"/>
  <ellipse cx="${Math.round(width * 0.5)}" cy="${Math.round(height * 0.78)}" rx="${Math.round(width * 0.48)}" ry="${Math.round(height * 0.16)}" fill="hsl(${hue} 30% 12%)"/>
  <rect x="${Math.round(width * 0.18)}" y="${Math.round(height * 0.42)}" width="${Math.round(width * 0.22)}" height="${Math.round(height * 0.28)}" fill="hsl(${hue} 24% 16%)"/>
  <polygon points="${Math.round(width * 0.16)},${Math.round(height * 0.42)} ${Math.round(width * 0.29)},${Math.round(height * 0.3)} ${Math.round(width * 0.42)},${Math.round(height * 0.42)}" fill="hsl(${hue} 28% 20%)"/>
  <text x="48" y="${height - 72}" fill="#f3eadc" font-size="28" font-family="Georgia, serif">Vespera Quill</text>
  <text x="48" y="${height - 36}" fill="#d4b06a" font-size="16" font-family="sans-serif">${title}</text>
</svg>`
  const blob = new Blob([svg], { type: 'image/svg+xml' })
  const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  return { dataUrl, blob, mocked: true, detail: 'Demo illustration generated. Add an image API key to call a live provider.' }
}

async function proxyFetch(url: string, init: RequestInit): Promise<Response> {
  try {
    const { invoke } = await import('@tauri-apps/api/core')
    const result = await invoke<{ status: number; body: string; bodyBase64?: string }>('proxy_fetch', {
      url,
      method: init.method ?? 'GET',
      headers: init.headers ?? {},
      body: typeof init.body === 'string' ? init.body : null,
    })
    if (result.bodyBase64) {
      const binary = Uint8Array.from(atob(result.bodyBase64), (c) => c.charCodeAt(0))
      return new Response(binary, { status: result.status })
    }
    return new Response(result.body, { status: result.status })
  } catch {
    return fetch(url, init)
  }
}

async function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result ?? ''))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

async function unzipFirstImage(buffer: ArrayBuffer): Promise<Blob> {
  const bytes = new Uint8Array(buffer)
  if (bytes[0] === 0x89 && bytes[1] === 0x50) return new Blob([bytes], { type: 'image/png' })
  let offset = 0
  while (offset + 30 < bytes.length) {
    if (bytes[offset] !== 0x50 || bytes[offset + 1] !== 0x4b) break
    const method = bytes[offset + 8] | (bytes[offset + 9] << 8)
    const compressed = bytes[offset + 18] | (bytes[offset + 19] << 8) | (bytes[offset + 20] << 16) | (bytes[offset + 21] << 24)
    const nameLen = bytes[offset + 26] | (bytes[offset + 27] << 8)
    const extraLen = bytes[offset + 28] | (bytes[offset + 29] << 8)
    const name = new TextDecoder().decode(bytes.slice(offset + 30, offset + 30 + nameLen))
    const dataStart = offset + 30 + nameLen + extraLen
    const data = bytes.slice(dataStart, dataStart + compressed)
    offset = dataStart + compressed
    if (!/\.(png|jpg|jpeg|webp)$/i.test(name) && name.includes('.')) continue
    if (method === 0) return new Blob([data], { type: name.endsWith('.webp') ? 'image/webp' : 'image/png' })
    if (method === 8) {
      const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
      const inflated = await new Response(stream).arrayBuffer()
      return new Blob([inflated], { type: 'image/png' })
    }
  }
  throw new Error('NovelAI response did not contain an image.')
}

function seedValue(settings: ImageGenSettings): number {
  if (settings.seed >= 0) return settings.seed
  const buf = new Uint32Array(1)
  crypto.getRandomValues(buf)
  return buf[0] % 1_000_000_000
}

function resolvedSize(settings: ImageGenSettings, characterCount = 1): { width: number; height: number } {
  if (settings.chooseResolutionFromCharacterCount) return resolutionForCharacterCount(characterCount, settings)
  return { width: settings.width, height: settings.height }
}

async function generateNovelAi(request: ImageGenRequest, settings: ImageGenSettings): Promise<ImageGenResult> {
  const size = resolvedSize(settings, request.characterCount)
  const extra = parseCustomParameters(settings.customParameters)
  const res = await proxyFetch(`${request.connector.baseUrl.replace(/\/$/, '')}/ai/generate-image`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      Authorization: `Bearer ${request.connector.apiKey}`,
    },
    body: JSON.stringify({
      input: request.prompt,
      model: request.connector.model,
      action: 'generate',
      parameters: {
        params_version: 3,
        width: size.width,
        height: size.height,
        scale: settings.promptGuidance,
        sampler: settings.sampler,
        steps: settings.steps,
        seed: seedValue(settings),
        n_samples: 1,
        ucPreset: Number(settings.ucPreset) || 0,
        qualityToggle: true,
        negative_prompt: request.negative,
        cfg_rescale: settings.guidanceRescale,
        noise_schedule: settings.noiseSchedule,
        ...extra,
      },
    }),
  })
  if (!res.ok) throw new Error(`NovelAI HTTP ${res.status}`)
  const blob = await unzipFirstImage(await res.arrayBuffer())
  return { blob, dataUrl: await blobToDataUrl(blob), mocked: false, detail: 'NovelAI image generated.' }
}

async function generateA1111(request: ImageGenRequest, settings: ImageGenSettings): Promise<ImageGenResult> {
  const size = resolvedSize(settings, request.characterCount)
  const extra = parseCustomParameters(settings.customParameters)
  const res = await proxyFetch(`${request.connector.baseUrl.replace(/\/$/, '')}/sdapi/v1/txt2img`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      prompt: request.prompt,
      negative_prompt: request.negative,
      steps: settings.steps,
      cfg_scale: settings.promptGuidance,
      sampler_name: settings.sampler,
      seed: settings.seed,
      width: size.width,
      height: size.height,
      ...extra,
    }),
  })
  if (!res.ok) throw new Error(`Automatic1111 HTTP ${res.status}`)
  const json = (await res.json()) as { images?: string[] }
  const b64 = json.images?.[0]
  if (!b64) throw new Error('Automatic1111 returned no image.')
  const blob = await (await fetch(`data:image/png;base64,${b64}`)).blob()
  return { blob, dataUrl: `data:image/png;base64,${b64}`, mocked: false, detail: 'Automatic1111 image generated.' }
}

async function generateOpenAiCompat(request: ImageGenRequest, settings: ImageGenSettings, path: string): Promise<ImageGenResult> {
  const size = resolvedSize(settings, request.characterCount)
  const extra = parseCustomParameters(settings.customParameters)
  const res = await proxyFetch(`${request.connector.baseUrl.replace(/\/$/, '')}${path}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(request.connector.apiKey ? { Authorization: `Bearer ${request.connector.apiKey}` } : {}),
    },
    body: JSON.stringify({
      model: request.connector.model,
      prompt: request.prompt,
      n: 1,
      size: `${size.width}x${size.height}`,
      response_format: 'b64_json',
      ...extra,
    }),
  })
  if (!res.ok) throw new Error(`Image provider HTTP ${res.status}`)
  const json = (await res.json()) as { data?: Array<{ b64_json?: string; url?: string }> }
  const first = json.data?.[0]
  if (first?.b64_json) {
    const blob = await (await fetch(`data:image/png;base64,${first.b64_json}`)).blob()
    return { blob, dataUrl: `data:image/png;base64,${first.b64_json}`, mocked: false, detail: 'Image generated.' }
  }
  if (first?.url) {
    const img = await fetch(first.url)
    const blob = await img.blob()
    return { blob, dataUrl: await blobToDataUrl(blob), mocked: false, detail: 'Image generated.' }
  }
  throw new Error('Image provider returned no image.')
}

async function generateComfy(request: ImageGenRequest, settings: ImageGenSettings): Promise<ImageGenResult> {
  const size = resolvedSize(settings, request.characterCount)
  const workflow = {
    prompt: {
      '3': { class_type: 'KSampler', inputs: { seed: seedValue(settings), steps: settings.steps, cfg: settings.promptGuidance, sampler_name: 'euler', scheduler: settings.noiseSchedule === 'karras' ? 'karras' : 'normal', denoise: 1, model: ['4', 0], positive: ['6', 0], negative: ['7', 0], latent_image: ['5', 0] } },
      '4': { class_type: 'CheckpointLoaderSimple', inputs: { ckpt_name: request.connector.model } },
      '5': { class_type: 'EmptyLatentImage', inputs: { width: size.width, height: size.height, batch_size: 1 } },
      '6': { class_type: 'CLIPTextEncode', inputs: { text: request.prompt, clip: ['4', 1] } },
      '7': { class_type: 'CLIPTextEncode', inputs: { text: request.negative, clip: ['4', 1] } },
      '8': { class_type: 'VAEDecode', inputs: { samples: ['3', 0], vae: ['4', 2] } },
      '9': { class_type: 'SaveImage', inputs: { filename_prefix: 'vespera', images: ['8', 0] } },
    },
  }
  const queued = await proxyFetch(`${request.connector.baseUrl.replace(/\/$/, '')}/prompt`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(workflow),
  })
  if (!queued.ok) throw new Error(`ComfyUI HTTP ${queued.status}`)
  throw new Error('ComfyUI accepted the prompt. Live polling is provider-specific; demo fallback will be used if the image is not returned immediately.')
}

export function shouldUseMock(connector: ConnectorConfig, forceMock?: boolean): boolean {
  if (forceMock) return true
  if (!connector.enabled && !connector.apiKey && connector.provider !== 'comfyui' && connector.provider !== 'a1111' && connector.provider !== 'invokeai') return true
  const local = /127\.0\.0\.1|localhost/.test(connector.baseUrl)
  if (!connector.apiKey && !local) return true
  return false
}

export async function generateImage(request: ImageGenRequest): Promise<ImageGenResult> {
  const settings = ensureImageSettings(request.connector)
  const size = resolvedSize(settings, request.characterCount)
  if (shouldUseMock(request.connector, request.forceMock)) {
    return mockIllustration(request.prompt, size.width, size.height)
  }
  try {
    if (request.connector.provider === 'novelai-image') return await generateNovelAi(request, settings)
    if (request.connector.provider === 'a1111') return await generateA1111(request, settings)
    if (request.connector.provider === 'comfyui' || request.connector.provider === 'invokeai') return await generateComfy(request, settings)
    if (request.connector.provider === 'xai-image') return await generateOpenAiCompat(request, settings, '/images/generations')
    if (request.connector.provider === 'flux' || request.connector.provider === 'replicate' || request.connector.provider === 'fal') {
      return await generateOpenAiCompat(request, settings, '/images/generations')
    }
    return await generateOpenAiCompat(request, settings, '/images/generations')
  } catch (error) {
    const fallback = mockIllustration(request.prompt, size.width, size.height)
    fallback.detail = `${error instanceof Error ? error.message : 'Image request failed'} Using a demo illustration so the chat can continue.`
    return fallback
  }
}

export async function saveGeneratedImage(result: ImageGenResult, name: string, prompt: string): Promise<{ id: string; url: string }> {
  const saved = await saveLibraryItem('images', {
    name,
    meta: { name, prompt, imageKind: 'generated', mime: result.blob.type, mocked: result.mocked },
    blob: result.blob,
    imageName: result.blob.type.includes('svg') ? 'image.svg' : 'image.png',
  })
  return { id: saved.id, url: saved.imageUrl ?? result.dataUrl }
}

export async function testImageConnector(connector: ConnectorConfig): Promise<ImageGenResult> {
  const settings = ensureImageSettings(connector)
  const prompt = [settings.promptPrefix, 'a quiet lantern-lit writing desk, ink, parchment, no people'].filter(Boolean).join(', ')
  return generateImage({ prompt, negative: settings.negativePrefix, connector, characterCount: 0 })
}
