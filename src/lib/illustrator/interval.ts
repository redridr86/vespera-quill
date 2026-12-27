import type { ChatMessage } from '../../types'

export function countCadenceMessages(messages: ChatMessage[]): number {
  return messages.filter((message) => message.role === 'user' || message.role === 'assistant' || message.role === 'gm').length
}

export function shouldRunAutomaticIllustration(options: {
  enabled: boolean
  runInterval: number
  messagesSinceImage: number
}): boolean {
  if (!options.enabled) return false
  if (options.runInterval <= 0) return false
  return options.messagesSinceImage >= options.runInterval
}

export function nextMessagesSinceImage(options: {
  previous: number
  addedMessages: number
  generated: boolean
}): number {
  if (options.generated) return 0
  return Math.max(0, options.previous) + Math.max(0, options.addedMessages)
}
