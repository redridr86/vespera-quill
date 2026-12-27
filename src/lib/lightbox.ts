export interface LightboxImage {
  src: string
  title?: string
  caption?: string
  prompt?: string
  negative?: string
}

export interface LightboxViewState {
  open: boolean
  image: LightboxImage | null
  zoom: number
  panX: number
  panY: number
  fit: boolean
}

export const LIGHTBOX_MIN_ZOOM = 0.25
export const LIGHTBOX_MAX_ZOOM = 8

export function closedLightbox(): LightboxViewState {
  return { open: false, image: null, zoom: 1, panX: 0, panY: 0, fit: true }
}

export function openLightbox(image: LightboxImage): LightboxViewState {
  return { open: true, image, zoom: 1, panX: 0, panY: 0, fit: true }
}

export function zoomLightbox(state: LightboxViewState, nextZoom: number): LightboxViewState {
  const zoom = Math.min(LIGHTBOX_MAX_ZOOM, Math.max(LIGHTBOX_MIN_ZOOM, nextZoom))
  return { ...state, zoom, fit: false }
}

export function resetLightbox(state: LightboxViewState, mode: 'fit' | '100%' | 'reset' = 'reset'): LightboxViewState {
  if (mode === '100%') return { ...state, zoom: 1, panX: 0, panY: 0, fit: false }
  return { ...state, zoom: 1, panX: 0, panY: 0, fit: true }
}

export function panLightbox(state: LightboxViewState, dx: number, dy: number): LightboxViewState {
  if (state.zoom <= 1 && state.fit) return state
  return { ...state, panX: state.panX + dx, panY: state.panY + dy }
}
