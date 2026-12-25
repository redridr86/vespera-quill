export const IMAGE_SIZE_PRESETS = [
  { id: '512x512', label: '512×512', width: 512, height: 512 },
  { id: '768x512', label: '768×512', width: 768, height: 512 },
  { id: '512x768', label: '512×768', width: 512, height: 768 },
  { id: '832x1216', label: '832×1216', width: 832, height: 1216 },
  { id: '1216x832', label: '1216×832', width: 1216, height: 832 },
  { id: '1024x1024', label: '1024×1024', width: 1024, height: 1024 },
  { id: '960x1440', label: '960×1440', width: 960, height: 1440 },
  { id: '1440x960', label: '1440×960', width: 1440, height: 960 },
  { id: '1440x1440', label: '1440×1440', width: 1440, height: 1440 },
] as const

export const MAX_IMAGE_EDGE = 1440
export const MIN_IMAGE_EDGE = 64

export function snapImageEdge(value: number, snapTo64 = true): number {
  const raw = Number.isFinite(value) ? value : MIN_IMAGE_EDGE
  const clamped = Math.min(MAX_IMAGE_EDGE, Math.max(MIN_IMAGE_EDGE, Math.round(raw)))
  if (!snapTo64) return clamped
  return Math.min(MAX_IMAGE_EDGE, Math.max(MIN_IMAGE_EDGE, Math.round(clamped / 64) * 64))
}

export function normalizeImageSize(width: number, height: number, snapTo64 = true): { width: number; height: number } {
  return {
    width: snapImageEdge(width, snapTo64),
    height: snapImageEdge(height, snapTo64),
  }
}

export function presetIdFor(width: number, height: number): string {
  return IMAGE_SIZE_PRESETS.find((preset) => preset.width === width && preset.height === height)?.id ?? 'custom'
}
