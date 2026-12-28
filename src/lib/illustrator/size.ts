import type { IllustratorAspectRatio } from '../../types'
import { normalizeImageSize } from '../imageSize'

export interface ImageSize {
  width: number
  height: number
}

/** Shown next to image sizes when the image connection is xAI. */
export const XAI_SIZE_HINT = 'xAI picks the closest aspect ratio; sizes of 1400px or more use 2K.'

/**
 * Turns a base size (the image connection's Settings size, or the Illustrator
 * override) into the size for the aspect the writer chose:
 * portrait = short x long, landscape = long x short, square = long x long.
 * A square base stays square for every aspect, so changing the base size
 * always changes the result. Edges are clamped to 64..1440 and snapped to 64.
 */
export function orientImageSize(width: number, height: number, aspectRatio: IllustratorAspectRatio): ImageSize {
  const base = normalizeImageSize(width, height, true)
  const short = Math.min(base.width, base.height)
  const long = Math.max(base.width, base.height)
  if (aspectRatio === 'landscape') return { width: long, height: short }
  if (aspectRatio === 'square') return { width: long, height: long }
  return { width: short, height: long }
}

export function illustrationSizeFor(options: {
  aspectRatio: IllustratorAspectRatio
  provider?: string
  defaultWidth?: number
  defaultHeight?: number
}): ImageSize {
  const width = options.defaultWidth && options.defaultWidth > 0 ? options.defaultWidth : 896
  const height = options.defaultHeight && options.defaultHeight > 0 ? options.defaultHeight : 1280
  return orientImageSize(width, height, options.aspectRatio)
}

export interface IllustratorSizeSource {
  illustrationWidth: number
  illustrationHeight: number
  /** When true (the default), the image connection's Settings size is used. */
  useConnectionImageSize?: boolean
}

/**
 * Picks the base size for an illustration. By default this is the image
 * connection's Settings size; the Illustrator Width/Height fields are only an
 * optional override (useConnectionImageSize === false).
 */
export function illustratorBaseSize(
  settings: IllustratorSizeSource,
  connectionSize: { width?: number; height?: number } | null | undefined,
): ImageSize & { source: 'connection' | 'override' } {
  if (settings.useConnectionImageSize === false) {
    return {
      width: settings.illustrationWidth > 0 ? settings.illustrationWidth : 896,
      height: settings.illustrationHeight > 0 ? settings.illustrationHeight : 1280,
      source: 'override',
    }
  }
  const width = connectionSize?.width && connectionSize.width > 0 ? connectionSize.width : 832
  const height = connectionSize?.height && connectionSize.height > 0 ? connectionSize.height : 1216
  return { width, height, source: 'connection' }
}

/** Full resolution: choose the base size, then orient it for the chosen aspect. */
export function resolveIllustrationSize(options: {
  aspectRatio: IllustratorAspectRatio
  settings: IllustratorSizeSource
  connectionSize: { width?: number; height?: number } | null | undefined
}): ImageSize & { source: 'connection' | 'override' } {
  const base = illustratorBaseSize(options.settings, options.connectionSize)
  return { ...orientImageSize(base.width, base.height, options.aspectRatio), source: base.source }
}

export function aspectRatioLabel(aspect: IllustratorAspectRatio, size: ImageSize): string {
  return `${aspect} · ${size.width}x${size.height}`
}
