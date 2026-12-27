import type { ConnectorConfig, ImageGenSettings } from '../types'

export const NAI_MODELS = [
  { id: 'nai-diffusion-5-full', name: 'NAI Diffusion 5 Full' },
  { id: 'nai-diffusion-4.5-full', name: 'NAI Diffusion 4.5 Full' },
  { id: 'nai-diffusion-4.5-curated', name: 'NAI Diffusion 4.5 Curated' },
  { id: 'nai-diffusion-4-full', name: 'NAI Diffusion 4 Full' },
  { id: 'nai-diffusion-4-curated-preview', name: 'NAI Diffusion 4 Curated' },
  { id: 'nai-diffusion-3', name: 'NAI Diffusion 3 (Anime V3)' },
  { id: 'nai-diffusion-furry-3', name: 'NAI Diffusion Furry 3' },
]

export const STYLE_PROFILES = ['Anime', 'Photorealistic', 'Painterly', 'Fantasy Illustration', 'Cinematic', 'Ink Wash'] as const

export const SAMPLERS = ['k_euler_ancestral', 'k_euler', 'k_dpmpp_2m', 'k_dpmpp_sde', 'k_dpmpp_2s_ancestral', 'ddim'] as const
export const NOISE_SCHEDULES = ['karras', 'native', 'exponential', 'polyexponential'] as const
export const UC_PRESETS = [
  { id: '0', label: 'Heavy' },
  { id: '1', label: 'Light' },
  { id: '2', label: 'Furry' },
  { id: '3', label: 'Human Focus' },
  { id: '4', label: 'None' },
]

export const DANBOORU_PREFIX = 'masterpiece, best quality, amazing quality, very aesthetic, absurdres'
export const DANBOORU_NEGATIVE = 'lowres, bad anatomy, bad hands, text, error, missing fingers, extra digit, fewer digits, cropped, worst quality, low quality, jpeg artifacts, signature, watermark, username, blurry'

export function defaultImageSettings(provider = 'novelai-image'): ImageGenSettings {
  const novel = provider === 'novelai-image'
  return {
    usedFor: ['images'],
    seed: -1,
    styleProfile: novel ? 'Anime' : 'Fantasy Illustration',
    useDanbooru: novel,
    steps: novel ? 28 : 24,
    promptGuidance: novel ? 5 : 7,
    guidanceRescale: 0,
    ucPreset: '3',
    promptPrefix: novel
      ? 'masterpiece, best quality, amazing quality, very aesthetic, absurdres'
      : 'cinematic lighting, highly detailed, atmospheric',
    negativePrefix: novel
      ? 'lowres, bad anatomy, bad hands, text, error, missing fingers, extra digit, fewer digits, cropped, worst quality, jpeg artifacts, signature, watermark, username, blurry'
      : 'blurry, low quality, watermark, text, extra limbs',
    sampler: novel ? 'k_euler_ancestral' : 'k_dpmpp_2m',
    noiseSchedule: 'karras',
    transparentBackgrounds: 'automatic',
    promptingInstructions: '',
    customParameters: '{\n  \n}',
    chooseResolutionFromCharacterCount: false,
    backgroundDataset: false,
    characterReferencesWithoutArtStyle: provider === 'novelai-image',
    styleStrength: 0.6,
    styleFidelity: 0.6,
    referencePicturesPerImage: null,
    favoriteModels: novel ? ['nai-diffusion-5-full'] : [],
    width: 832,
    height: 1216,
  }
}

export function ensureImageSettings(connector: ConnectorConfig): ImageGenSettings {
  return { ...defaultImageSettings(connector.provider), ...(connector.image ?? {}) }
}

export function modelsForProvider(provider: string): Array<{ id: string; name: string }> {
  if (provider === 'novelai-image') return NAI_MODELS
  if (provider === 'flux') return [{ id: 'flux-pro', name: 'Flux Pro' }, { id: 'flux-dev', name: 'Flux Dev' }, { id: 'flux-schnell', name: 'Flux Schnell' }]
  if (provider === 'replicate') return [{ id: 'black-forest-labs/flux-schnell', name: 'Flux Schnell' }, { id: 'stability-ai/sdxl', name: 'SDXL' }]
  if (provider === 'fal') return [{ id: 'fal-ai/flux/dev', name: 'Fal Flux Dev' }, { id: 'fal-ai/fast-sdxl', name: 'Fal Fast SDXL' }]
  if (provider === 'xai-image') return [{ id: 'grok-imagine-image', name: 'Grok Imagine Image' }, { id: 'grok-2-image', name: 'Grok 2 Image' }, { id: 'flux', name: 'Flux' }]
  if (provider === 'a1111') return [{ id: 'sdxl', name: 'SDXL checkpoint' }, { id: 'sd15', name: 'SD 1.5 checkpoint' }]
  if (provider === 'invokeai') return [{ id: 'sdxl', name: 'Invoke SDXL' }, { id: 'flux', name: 'Invoke Flux' }]
  return [{ id: 'flux', name: 'ComfyUI Flux' }, { id: 'sdxl', name: 'ComfyUI SDXL' }, { id: 'sd15', name: 'ComfyUI SD 1.5' }]
}

export function defaultModelForProvider(provider: string): string {
  return modelsForProvider(provider)[0]?.id ?? 'flux'
}

export function parseCustomParameters(raw: string): Record<string, unknown> {
  const trimmed = raw.trim()
  if (!trimmed) return {}
  const parsed = JSON.parse(trimmed) as unknown
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Custom parameters must be a JSON object.')
  return parsed as Record<string, unknown>
}

export function resolutionForCharacterCount(count: number, fallback: { width: number; height: number }): { width: number; height: number } {
  if (count <= 1) return { width: 832, height: 1216 }
  if (count === 2) return { width: 1216, height: 832 }
  return fallback.width >= fallback.height ? fallback : { width: 1216, height: 832 }
}
