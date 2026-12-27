import type { ConnectorConfig } from '../types'
import { completeChat } from './ai'
import { connectorCanLeaveDemo } from './demoMode'

export async function helpFillField(options: {
  connector?: ConnectorConfig
  demoMode: boolean
  fieldLabel: string
  current: string
  cardName: string
  mode: 'fresh' | 'expand' | 'custom'
  context: string
  customInstruction?: string
}): Promise<string> {
  if (options.demoMode || !connectorCanLeaveDemo(options.connector) || !options.connector) {
    throw new Error('Connect a live Text AI in Connectors before using Help fill.')
  }
  const instruction = options.mode === 'custom' && options.customInstruction?.trim()
    ? `${options.customInstruction.trim()}\nApply this to the ${options.fieldLabel} for ${options.cardName}. Keep the author's facts unless the instruction says otherwise.`
    : options.mode === 'expand'
    ? `Expand and polish the existing ${options.fieldLabel} for ${options.cardName}. Keep the author's facts and voice.`
    : `Write a fresh ${options.fieldLabel} for ${options.cardName}.`
  return completeChat({
    connector: options.connector,
    system: 'You help fill roleplay character-card fields. Reply with the field text only, no preamble.',
    messages: [
      { role: 'system', content: options.context },
      { role: 'user', content: `${instruction}\n\nCurrent text:\n${options.current || '(empty)'}` },
    ],
    temperature: 0.8,
    topP: 0.9,
    maxTokens: 500,
  })
}
