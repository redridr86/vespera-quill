import type { ChatExportFormat, ChatMessage, ChatSession } from '../types'
import { displayMessage } from './swipeImages'
import { chatMessageImageSrcs } from './messageImages'
import { downloadBlob, zipStore } from './zipStore'

function visible(message: ChatMessage): ChatMessage {
  return displayMessage(message)
}

export function exportChatJsonl(chat: ChatSession): string {
  return chat.messages.map((message) => JSON.stringify({
    id: message.id,
    role: message.role,
    speaker: message.speakerName,
    content: visible(message).content,
    imageUrl: visible(message).imageUrl,
    imagePrompt: visible(message).imagePrompt,
    imageNegative: visible(message).imageNegative,
    createdAt: message.createdAt,
  })).join('\n')
}

export function exportChatText(chat: ChatSession): string {
  return [
    chat.title,
    '',
    ...chat.messages.map((message) => `${visible(message).speakerName}: ${visible(message).content}`),
  ].join('\n')
}

export function exportChatMarkdown(chat: ChatSession): string {
  return [
    `# ${chat.title}`,
    '',
    ...chat.messages.flatMap((message) => {
      const item = visible(message)
      const lines = [`**${item.speakerName}**`, '', item.content, '']
      if (item.imageUrl) lines.push(`![illustration](${item.imageUrl})`, '')
      return lines
    }),
  ].join('\n')
}

export function exportChatHtml(chat: ChatSession, embedImages = false): string {
  const body = chat.messages.map((message) => {
    const item = visible(message)
    const image = item.imageUrl
      ? `<figure><img src="${embedImages ? item.imageUrl : item.imageUrl}" alt="illustration"><figcaption>${escapeHtml(item.imagePrompt || '')}</figcaption></figure>`
      : ''
    return `<article class="${item.role}"><h2>${escapeHtml(item.speakerName)}</h2><p>${escapeHtml(item.content).replace(/\n/g, '<br>')}</p>${image}</article>`
  }).join('\n')
  return `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(chat.title)}</title>
<style>body{font-family:Georgia,serif;background:#0d0d14;color:#f3eadc;max-width:760px;margin:40px auto;padding:0 20px}article{margin:0 0 24px}h2{color:#d4b06a;font-size:16px}img{max-width:100%;border-radius:12px}</style>
</head><body><h1>${escapeHtml(chat.title)}</h1>${body}</body></html>`
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char] ?? char))
}

export function chatExportFilename(chat: ChatSession, format: ChatExportFormat): string {
  const slug = chat.title.replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-|-$/g, '') || 'chat'
  const ext = format === 'jsonl' ? 'jsonl' : format === 'markdown' ? 'md' : format === 'html' ? 'html' : 'txt'
  return `${slug}.${ext}`
}

export function exportChatPayload(chat: ChatSession, format: ChatExportFormat): string {
  if (format === 'jsonl') return exportChatJsonl(chat)
  if (format === 'markdown') return exportChatMarkdown(chat)
  if (format === 'html') return exportChatHtml(chat)
  return exportChatText(chat)
}

export async function exportChatWithImages(chat: ChatSession): Promise<Blob> {
  const files: Array<{ name: string; data: Uint8Array | string }> = [
    { name: 'chat.html', data: exportChatHtml(chat, true) },
    { name: 'chat.md', data: exportChatMarkdown(chat) },
    { name: 'chat.jsonl', data: exportChatJsonl(chat) },
  ]
  let index = 1
  for (const message of chat.messages) {
    const urls = [
      visible(message).imageUrl,
      ...chatMessageImageSrcs(visible(message).content),
    ].filter((url): url is string => Boolean(url))
    for (const url of urls) {
      try {
        const res = await fetch(url)
        const buf = new Uint8Array(await res.arrayBuffer())
        const ext = url.includes('.gif') ? 'gif' : url.includes('.webp') ? 'webp' : 'png'
        files.push({ name: `images/${index}.${ext}`, data: buf })
        index += 1
      } catch {
        // Skip images that cannot be fetched.
      }
    }
  }
  return zipStore(files)
}

export async function exportChatsZip(chats: ChatSession[]): Promise<Blob> {
  const files = chats.flatMap((chat) => {
    const slug = chatExportFilename(chat, 'markdown').replace(/\.md$/, '')
    return [
      { name: `${slug}.md`, data: exportChatMarkdown(chat) },
      { name: `${slug}.jsonl`, data: exportChatJsonl(chat) },
      { name: `${slug}.html`, data: exportChatHtml(chat) },
    ]
  })
  return zipStore(files)
}

export function downloadChatExport(chat: ChatSession, format: ChatExportFormat): void {
  const payload = exportChatPayload(chat, format)
  const type = format === 'html' ? 'text/html' : 'text/plain'
  downloadBlob(chatExportFilename(chat, format), new Blob([payload], { type }))
}
