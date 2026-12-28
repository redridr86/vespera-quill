import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { readFileSync } from 'node:fs'
import { handleLibraryRequest } from './scripts/library-fs.mjs'
import { handleProxyRequest } from './scripts/proxy.mjs'
import { handleLogErrorRequest } from './scripts/log-error.mjs'
import { handleWebSearchRequest } from './scripts/web-search.mjs'
import { handleChatSearchRequest } from './scripts/chat-search.mjs'
import { handleFetchImageRequest } from './scripts/fetch-image.mjs'
import { handleCompendiumPromptRequest } from './scripts/compendium-prompt.mjs'
import { handleCompendiumArtRequest } from './scripts/compendium-art-fs.mjs'
import { seedDemoLibrary } from './scripts/seed-library.mjs'
import { handleSettingsRequest } from './scripts/settings-fs.mjs'
import { handleUserDataRequest } from './scripts/userdata-fs.mjs'
import { handleEmbedRequest } from './scripts/embed-server.mjs'
import { handleEnvConnectionRequest } from './scripts/env-connection.mjs'

const root = path.dirname(fileURLToPath(import.meta.url))
const appVersion = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')).version

function libraryBridgePlugin(): Plugin {
  const attach = (server: { middlewares: { use: (fn: (req: unknown, res: unknown, next: () => void) => void) => void } }) => {
    server.middlewares.use((req, res, next) => {
      const request = req as { url?: string }
      const url = request.url ?? ''
      if (url.startsWith('/api/log-error')) {
        void handleLogErrorRequest(req, res)
        return
      }
      if (url.startsWith('/api/web-search')) {
        void handleWebSearchRequest(req, res)
        return
      }
      if (url.startsWith('/api/chat-search')) {
        void handleChatSearchRequest(req, res)
        return
      }
      if (url.startsWith('/api/library/fetch-image')) {
        void handleFetchImageRequest(req, res, root)
        return
      }
      if (url.startsWith('/api/compendium/incoming-prompt')) {
        void handleCompendiumPromptRequest(req, res)
        return
      }
      if (url.startsWith('/api/compendium-art')) {
        void handleCompendiumArtRequest(req, res, root)
        return
      }
      if (url.startsWith('/api/proxy')) {
        void handleProxyRequest(req, res)
        return
      }
      if (url.startsWith('/api/settings')) {
        void handleSettingsRequest(req, res, root)
        return
      }
      if (url.startsWith('/api/userdata')) {
        void handleUserDataRequest(req, res, root)
        return
      }
      if (url.startsWith('/api/env-connection')) {
        void handleEnvConnectionRequest(req, res)
        return
      }
      if (url.startsWith('/api/embed')) {
        void handleEmbedRequest(req, res, root)
        return
      }
      if (!url.startsWith('/api/library')) {
        next()
        return
      }
      void handleLibraryRequest(req, res, root)
    })
  }
  return {
    name: 'vespera-library-bridge',
    configureServer: (server) => {
      void seedDemoLibrary(root)
      attach(server)
    },
    configurePreviewServer: (server) => {
      void seedDemoLibrary(root)
      attach(server)
    },
  }
}

export default defineConfig({
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
  },
  plugins: [react(), tailwindcss(), libraryBridgePlugin()],
  clearScreen: false,
  server: {
    port: 5173,
    strictPort: true,
  },
  envPrefix: ['VITE_', 'TAURI_'],
  build: {
    target: 'es2022',
    sourcemap: false,
  },
})
