import type { ChatMessage, ChatSwipe } from '../types'

export function createSwipe(content: string, extras: Partial<ChatSwipe> = {}): ChatSwipe {
  return {
    id: extras.id ?? crypto.randomUUID(),
    content,
    createdAt: extras.createdAt ?? Date.now(),
    imageUrl: extras.imageUrl,
    imageId: extras.imageId,
    imagePrompt: extras.imagePrompt,
  }
}

export function migrateMessageSwipes(message: ChatMessage): ChatMessage {
  if (message.swipes?.length) {
    const index = Math.min(Math.max(0, message.activeSwipeIndex ?? 0), message.swipes.length - 1)
    const active = message.swipes[index]
    return {
      ...message,
      content: active.content,
      imageUrl: active.imageUrl,
      imageId: active.imageId,
      imagePrompt: active.imagePrompt,
      activeSwipeIndex: index,
    }
  }
  const swipe = createSwipe(message.content, {
    createdAt: message.createdAt,
    imageUrl: message.imageUrl,
    imageId: message.imageId,
    imagePrompt: message.imagePrompt,
  })
  return {
    ...message,
    swipes: [swipe],
    activeSwipeIndex: 0,
  }
}

export function migrateChatMessages(messages: ChatMessage[]): ChatMessage[] {
  return messages.map(migrateMessageSwipes)
}

export function activeSwipe(message: ChatMessage): ChatSwipe {
  const migrated = migrateMessageSwipes(message)
  return migrated.swipes![migrated.activeSwipeIndex ?? 0]
}

export function displayMessage(message: ChatMessage): ChatMessage {
  return migrateMessageSwipes(message)
}

export function setActiveSwipe(message: ChatMessage, index: number): ChatMessage {
  const migrated = migrateMessageSwipes(message)
  const nextIndex = Math.min(Math.max(0, index), (migrated.swipes?.length ?? 1) - 1)
  return migrateMessageSwipes({ ...migrated, activeSwipeIndex: nextIndex })
}

export function addSwipe(message: ChatMessage, content: string): ChatMessage {
  const migrated = migrateMessageSwipes(message)
  const swipe = createSwipe(content)
  const swipes = [...(migrated.swipes ?? []), swipe]
  return migrateMessageSwipes({ ...migrated, swipes, activeSwipeIndex: swipes.length - 1 })
}

export function attachImageToActiveSwipe(
  message: ChatMessage,
  image: { imageUrl: string; imageId?: string; imagePrompt?: string },
): ChatMessage {
  const migrated = migrateMessageSwipes(message)
  const index = migrated.activeSwipeIndex ?? 0
  const swipes = (migrated.swipes ?? []).map((swipe, swipeIndex) => (
    swipeIndex === index
      ? { ...swipe, imageUrl: image.imageUrl, imageId: image.imageId, imagePrompt: image.imagePrompt }
      : swipe
  ))
  return migrateMessageSwipes({ ...migrated, swipes, imageUrl: undefined, imageId: undefined, imagePrompt: undefined })
}

export function copyImageToSwipe(message: ChatMessage, fromIndex: number, toIndex: number): ChatMessage {
  const migrated = migrateMessageSwipes(message)
  const swipes = [...(migrated.swipes ?? [])]
  const source = swipes[fromIndex]
  const target = swipes[toIndex]
  if (!source || !target) return migrated
  swipes[toIndex] = {
    ...target,
    imageUrl: source.imageUrl,
    imageId: source.imageId,
    imagePrompt: source.imagePrompt,
  }
  return migrateMessageSwipes({ ...migrated, swipes })
}

export function swipeImageIsolated(message: ChatMessage, swipeIndex: number): string | undefined {
  const migrated = migrateMessageSwipes(message)
  return migrated.swipes?.[swipeIndex]?.imageUrl
}
