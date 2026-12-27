import type { ConnectorConfig } from '../types'
import { TEXT_PROVIDERS } from './ai'

const LOCAL_PROVIDERS = new Set(['koboldcpp', 'ollama', 'lmstudio', 'llamacpp'])

export function isLocalTextProvider(provider: string): boolean {
  if (LOCAL_PROVIDERS.has(provider)) return true
  return TEXT_PROVIDERS.some((item) => item.id === provider && item.local && item.id !== 'demo')
}

export function isLocalBaseUrl(baseUrl: string): boolean {
  return /(?:^|\/\/)(localhost|127\.0\.0\.1)(?::|\/|$)/i.test(baseUrl.trim())
}

export function connectorCanLeaveDemo(connector: ConnectorConfig | undefined): boolean {
  if (!connector || connector.provider === 'demo') return false
  if (isLocalTextProvider(connector.provider) || isLocalBaseUrl(connector.baseUrl)) return true
  return Boolean(connector.apiKey.trim())
}

export function resolveDemoMode(options: {
  explicitDemoMode: boolean
  connector?: ConnectorConfig
}): boolean {
  if (options.explicitDemoMode) return true
  return !connectorCanLeaveDemo(options.connector)
}

export function shouldUseDemoResponder(options: {
  demoMode: boolean
  connector?: ConnectorConfig
}): boolean {
  return Boolean(options.demoMode)
}

export function liveTextError(connector?: ConnectorConfig): string | null {
  if (connectorCanLeaveDemo(connector)) return null
  if (!connector || connector.provider === 'demo') {
    return 'Demo Mode is off, but the primary Text AI is still the demo responder. Connect a live or local model, or turn Demo Mode back on.'
  }
  return 'Demo Mode is off, but the live Text AI is missing a usable URL or API key.'
}
