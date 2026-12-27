/// <reference types="vite/client" />

declare const __APP_VERSION__: string

interface Window {
  __VESPERA_STORE__?: typeof import('./store').useAppStore
}
