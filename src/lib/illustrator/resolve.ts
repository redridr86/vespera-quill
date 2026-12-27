import type { ConnectorConfig } from '../../types'
import type { ResolvedIllustratorSettings } from './defaults'

export function resolveWriterConnector(options: {
  connectors: ConnectorConfig[]
  settings: ResolvedIllustratorSettings
}): ConnectorConfig | undefined {
  const { connectors, settings } = options
  const chat = connectors.find((item) => item.id === 'text-primary')
  const agent = connectors.find((item) => item.id === 'text-agent') ?? connectors.find((item) => item.id === 'text-memory')
  const override = settings.writerConnectorId
    ? connectors.find((item) => item.id === settings.writerConnectorId)
    : undefined
  const liveAgent = agent && agent.provider !== 'demo' ? agent : undefined
  const chosen = override ?? liveAgent ?? chat
  if (!chosen) return undefined
  return {
    ...chosen,
    model: settings.writerModel || chosen.model,
  }
}

export function resolveImageConnector(options: {
  connectors: ConnectorConfig[]
  settings: ResolvedIllustratorSettings
}): ConnectorConfig | undefined {
  const { connectors, settings } = options
  const fallback = connectors.find((item) => item.id === 'image-primary') ?? connectors.find((item) => item.kind === 'image')
  const override = settings.imageConnectorId
    ? connectors.find((item) => item.id === settings.imageConnectorId)
    : undefined
  const chosen = override ?? fallback
  if (!chosen) return undefined
  return {
    ...chosen,
    model: settings.imageModel || chosen.model,
  }
}
