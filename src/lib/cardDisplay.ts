import type { Character, Persona } from '../types'
import { htmlToPlainText, looksLikeHtml } from './htmlSanitize'

type CardOwner = Pick<Character, 'title' | 'className' | 'level' | 'creatorNotes'> | Pick<Persona, 'title' | 'creatorNotes'>

const PLACEHOLDER_TITLES = new Set(['imported', 'persona', 'new character', 'player persona'])

export function realCardTitle(owner: { title?: string; creatorNotes?: string }): string {
  const title = (owner.title ?? '').trim()
  if (!title) return ''
  const notes = (owner.creatorNotes ?? '').trim()
  if (notes && (title === notes || title.includes(notes) || notes.includes(title) && title.length > 80)) return ''
  if (looksLikeHtml(title) && title.length > 120) return ''
  if (PLACEHOLDER_TITLES.has(title.toLowerCase())) return ''
  return title
}

export function classLevelLine(owner: { className?: string; level?: number }): string {
  const className = (owner.className ?? '').trim()
  const level = owner.level
  if (className && level) return `Level ${level} ${className}`
  if (className) return className
  if (level) return `Level ${level}`
  return ''
}

export function castTagline(owner: CardOwner & { className?: string; level?: number }): string {
  const title = realCardTitle(owner)
  const klass = 'className' in owner || 'level' in owner ? classLevelLine(owner) : ''
  return [klass, title].filter(Boolean).join(' · ')
}

export function titleFromCardFields(fields: {
  title?: string
  comment?: string
  creatorNotes?: string
}): string {
  const comment = (fields.comment ?? '').trim()
  const title = (fields.title ?? '').trim()
  const notes = (fields.creatorNotes ?? '').trim()
  const candidate = comment || title
  if (!candidate) return ''
  if (notes && (candidate === notes || candidate.includes(notes))) return ''
  if (looksLikeHtml(candidate) && candidate.length > 120) return ''
  return candidate
}

export function migrateCreatorNotesTitle<T extends { title?: string; creatorNotes?: string }>(owner: T): T {
  const title = owner.title ?? ''
  const notes = owner.creatorNotes ?? ''
  if (!title) return owner
  if (notes && (title === notes || title.includes(notes) || (notes.includes(title) && title.length > 40))) {
    return { ...owner, title: '' }
  }
  if (looksLikeHtml(title) && (title.length > 200 || /mzk-wrap|creator/i.test(title))) {
    return { ...owner, title: '', creatorNotes: notes || title }
  }
  return owner
}

export function clampPlainLine(value: string, max = 96): string {
  const plain = looksLikeHtml(value) ? htmlToPlainText(value) : value.replace(/\s+/g, ' ').trim()
  if (plain.length <= max) return plain
  return `${plain.slice(0, max - 1).trimEnd()}…`
}
