import type { ChatMessage } from '../types'
import { migrateMessageSwipes, setActiveSwipe } from './swipeImages'

export function visibleSwipes(message: ChatMessage) {
  const migrated = migrateMessageSwipes(message)
  const hidden = new Set(message.hiddenSwipeIds ?? [])
  return (migrated.swipes ?? []).filter((swipe) => !hidden.has(swipe.id))
}

export function hideOrDeleteSwipe(message: ChatMessage, swipeIndex: number): ChatMessage {
  const migrated = migrateMessageSwipes(message)
  const swipes = [...(migrated.swipes ?? [])]
  const target = swipes[swipeIndex]
  if (!target) return migrated
  if (message.greeting) {
    const hiddenSwipeIds = Array.from(new Set([...(message.hiddenSwipeIds ?? []), target.id]))
    const remaining = swipes.filter((swipe) => !hiddenSwipeIds.includes(swipe.id))
    const nextIndex = Math.min(migrated.activeSwipeIndex ?? 0, Math.max(0, remaining.length - 1))
    const visible = remaining[nextIndex] ?? remaining[0]
    return migrateMessageSwipes({
      ...migrated,
      hiddenSwipeIds,
      swipes,
      activeSwipeIndex: visible ? swipes.findIndex((swipe) => swipe.id === visible.id) : 0,
    })
  }
  if (swipes.length <= 1) return migrated
  swipes.splice(swipeIndex, 1)
  const nextIndex = Math.min(swipeIndex, swipes.length - 1)
  return setActiveSwipe({ ...migrated, swipes, activeSwipeIndex: nextIndex }, nextIndex)
}

export function canDeleteSwipe(message: ChatMessage): boolean {
  const migrated = migrateMessageSwipes(message)
  if (message.greeting) return visibleSwipes(message).length > 1
  return (migrated.swipes?.length ?? 1) > 1
}
