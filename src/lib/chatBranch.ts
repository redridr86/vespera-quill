import type { ChatMessage, ChatSession } from '../types'
import { migrateChatMessages } from './swipeImages'

export function branchChatFromMessage(chat: ChatSession, messageId: string, title?: string): ChatSession {
  const messages = migrateChatMessages(chat.messages)
  const index = messages.findIndex((message) => message.id === messageId)
  const cut = index >= 0 ? messages.slice(0, index + 1) : messages
  const now = Date.now()
  return {
    ...chat,
    id: crypto.randomUUID(),
    title: title?.trim() || `${chat.title} · branch`,
    messages: cut.map((message) => ({ ...message, id: crypto.randomUUID() })),
    parentChatId: chat.id,
    branchFromMessageId: messageId,
    createdAt: now,
    updatedAt: now,
  }
}

export function cloneMessages(messages: ChatMessage[]): ChatMessage[] {
  return messages.map((message) => ({ ...message, id: crypto.randomUUID() }))
}
