import { useState } from 'react'
import { useAppStore } from '../store'
import { chatModeLabel } from '../lib/chats'
import { nestChats } from '../lib/chatFolders'
import { downloadBlob } from '../lib/zipStore'
import { downloadChatExport, exportChatWithImages, exportChatsZip } from '../lib/chatExport'
import type { ChatExportFormat } from '../types'

export function ChatListPanel() {
  const chats = useAppStore((s) => s.chats)
  const folders = useAppStore((s) => s.chatFolders)
  const activeChatId = useAppStore((s) => s.activeChatId)
  const switchChat = useAppStore((s) => s.switchChat)
  const renameChat = useAppStore((s) => s.renameChat)
  const deleteChat = useAppStore((s) => s.deleteChat)
  const createFolder = useAppStore((s) => s.createFolder)
  const moveChat = useAppStore((s) => s.moveChat)
  const branchFromMessage = useAppStore((s) => s.branchFromMessage)
  const [selected, setSelected] = useState<string[]>([])
  const nested = nestChats(chats)

  return (
    <div data-testid="chat-folders">
      <div className="toolbar">
        <button className="chip" onClick={() => {
          const name = window.prompt('Folder name')
          if (name) createFolder(name)
        }}>New folder</button>
        <button className="chip" onClick={() => void exportChatsZip(chats.filter((chat) => selected.includes(chat.id) || !selected.length)).then((blob) => downloadBlob('vespera-chats.zip', blob))}>Export zip</button>
      </div>
      {folders.map((folder) => (
        <div
          key={folder.id}
          className="folder-drop"
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            const chatId = event.dataTransfer.getData('text/chat-id')
            if (chatId) moveChat(chatId, folder.id)
          }}
        >
          <div className="section-label">{folder.name}</div>
          {nested.filter((row) => (row.chat.folderId ?? null) === folder.id || (!row.chat.folderId && folder.characterId && row.chat.characterIds.includes(folder.characterId))).map((row) => (
            <ChatRow key={row.chat.id} chatId={row.chat.id} depth={row.depth} selected={selected} setSelected={setSelected} />
          ))}
        </div>
      ))}
      <div className="section-label">Unfiled</div>
      {nested.filter((row) => !row.chat.folderId).map((row) => (
        <ChatRow key={row.chat.id} chatId={row.chat.id} depth={row.depth} selected={selected} setSelected={setSelected} />
      ))}
    </div>
  )

  function ChatRow({ chatId, depth, selected, setSelected }: { chatId: string; depth: number; selected: string[]; setSelected: (ids: string[]) => void }) {
    const chat = chats.find((item) => item.id === chatId)
    if (!chat) return null
    return (
      <div
        className={`list-card chat-list-card ${chat.id === activeChatId ? 'active' : ''}`}
        style={{ marginLeft: depth * 14 }}
        draggable
        onDragStart={(event) => event.dataTransfer.setData('text/chat-id', chat.id)}
      >
        <input type="checkbox" checked={selected.includes(chat.id)} onChange={(e) => setSelected(e.target.checked ? [...selected, chat.id] : selected.filter((id) => id !== chat.id))} />
        <button className="ghost" style={{ flex: 1, textAlign: 'left', padding: 0, border: 0, background: 'transparent' }} onClick={() => switchChat(chat.id)}>
          <b>{chat.title}</b>
          <div className="small muted">{chatModeLabel(chat.mode)} · {chat.ruleset}{chat.parentChatId ? ' · branch' : ''}</div>
        </button>
        <div className="toolbar">
          <button className="chip" onClick={() => {
            const title = window.prompt('Rename chat', chat.title)
            if (title) renameChat(chat.id, title)
          }}>Rename</button>
          <button className="chip" onClick={() => branchFromMessage(chat.messages[chat.messages.length - 1]?.id ?? '')}>Branch</button>
          <select className="chip" defaultValue="" onChange={(e) => {
            const format = e.target.value as ChatExportFormat | 'html-zip'
            if (format === 'html-zip') void exportChatWithImages(chat).then((blob) => downloadBlob(`${chat.title}.zip`, blob))
            else if (format) downloadChatExport(chat, format)
            e.target.value = ''
          }}>
            <option value="">Export</option>
            <option value="jsonl">JSONL</option>
            <option value="text">Text</option>
            <option value="markdown">Markdown</option>
            <option value="html">HTML</option>
            <option value="html-zip">HTML + images</option>
          </select>
          <button className="chip" onClick={() => deleteChat(chat.id)}>Delete</button>
        </div>
      </div>
    )
  }
}
