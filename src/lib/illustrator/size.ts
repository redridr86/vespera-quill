import type { IllustratorAspectRatio } from '../../types'

export interface ImageSize {
  width: number
  height: number
}

export const NOVELAI_ILLUSTRATION_SIZES: Record<IllustratorAspectRatio, ImageSize> = {
  portrait: { width: 832, height: 1216 },
  landscape: { width: 1216, height: 832 },
  square: { width: 1024, height: 1024 },
}

export function illustrationSizeFor(options: {
  aspectRatio: IllustratorAspectRatio
  provider?: string
  defaultWidth?: number
  defaultHeight?: number
}): ImageSize {
  if (options.provider === 'novelai-image') return { ...NOVELAI_ILLUSTRATION_SIZES[options.aspectRatio] }
  const portraitWidth = options.defaultWidth && options.defaultWidth > 0 ? options.defaultWidth : 896
  const portraitHeight = options.defaultHeight && options.defaultHeight > 0 ? options.defaultHeight : 1280
  if (options.aspectRatio === 'landscape') {
    return { width: Math.max(portraitWidth, portraitHeight), height: Math.min(portraitWidth, portraitHeight) }
  }
  if (options.aspectRatio === 'square') return { width: 1024, height: 1024 }
  return { width: Math.min(portraitWidth, portraitHeight), height: Math.max(portraitWidth, portraitHeight) }
}

export function aspectRatioLabel(aspect: IllustratorAspectRatio, size: ImageSize): string {
  return `${aspect} · ${size.width}x${size.height}`
}
