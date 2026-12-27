import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { registerPwa } from './lib/pwa'
import { installErrorReporting } from './lib/errorReport'
import { LightboxProvider } from './ui/Lightbox'
import { useAppStore } from './store'
import './index.css'

installErrorReporting()
registerPwa()
if (typeof window !== 'undefined') {
  ;(window as Window & { __VESPERA_STORE__?: typeof useAppStore }).__VESPERA_STORE__ = useAppStore
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LightboxProvider>
      <App />
    </LightboxProvider>
  </StrictMode>,
)
