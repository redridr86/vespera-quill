import type { Character, ChatFolder, ChatSession } from '../types'

export function createChatFolder(name: string, parentId: string | null = null, characterId?: string): ChatFolder {
  return {
    id: crypto.randomUUID(),
    name: name.trim() || 'New folder',
    parentId,
    characterId,
    order: Date.now(),
  }
}

export function ensureCharacterFolders(folders: ChatFolder[], characters: Character[]): ChatFolder[] {
  const next = [...folders]
  for (const character of characters) {
    if (next.some((folder) => folder.characterId === character.id)) continue
    next.push(createChatFolder(character.name, null, character.id))
  }
  return next
}

export function folderForCharacter(folders: ChatFolder[], characterId: string): ChatFolder | undefined {
  return folders.find((folder) => folder.characterId === characterId)
}

export function nestChats(chats: ChatSession[]): Array<{ chat: ChatSession; depth: number }> {
  const byParent = new Map<string | null, ChatSession[]>()
  for (const chat of chats) {
    const parent = chat.parentChatId ?? null
    const list = byParent.get(parent) ?? []
    list.push(chat)
    byParent.set(parent, list)
  }
  const walk = (parentId: string | null, depth: number): Array<{ chat: ChatSession; depth: number }> => {
    const rows: Array<{ chat: ChatSession; depth: number }> = []
    for (const chat of byParent.get(parentId) ?? []) {
      rows.push({ chat, depth })
      rows.push(...walk(chat.id, depth + 1))
    }
    return rows
  }
  const nested = walk(null, 0)
  const seen = new Set(nested.map((row) => row.chat.id))
  for (const chat of chats) {
    if (!seen.has(chat.id)) nested.push({ chat, depth: 0 })
  }
  return nested
}

export function chatsInFolder(chats: ChatSession[], folderId: string | null): ChatSession[] {
  return chats.filter((chat) => (chat.folderId ?? null) === folderId && !chat.parentChatId)
}

export function moveChatToFolder(chats: ChatSession[], chatId: string, folderId: string | null): ChatSession[] {
  return chats.map((chat) => (chat.id === chatId ? { ...chat, folderId, updatedAt: Date.now() } : chat))
}
