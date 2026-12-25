import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { registerPwa } from './lib/pwa'
import { installErrorReporting } from './lib/errorReport'
import { LightboxProvider } from './ui/Lightbox'
import './index.css'

installErrorReporting()
registerPwa()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LightboxProvider>
      <App />
    </LightboxProvider>
  </StrictMode>,
)
