export interface WebSearchHit {
  title: string
  snippet: string
  url: string
  source: string
}

export interface WebSearchResult {
  query: string
  hits: WebSearchHit[]
  visualNotes: string
  fallbackUrl: string
  engine?: string
  offline?: boolean
}

import { searchEngineUrl, type SearchEngineSettings } from './searchEngines'

export function fallbackSearchUrl(query: string, settings?: Partial<SearchEngineSettings>): string {
  return searchEngineUrl(query, settings)
}

export function stripStatBlock(text: string): string {
  return text
    .replace(/\s+/g, ' ')
    .replace(/\b(AC|HP|CR|DC)\s*[:.]?\s*\d+(\s*\([^)]+\))?/gi, ' ')
    .replace(/\bInitiative\s*[+\-]?\d+(\s*\([^)]+\))?/gi, ' ')
    .replace(/\bSpeed\s+[^.]{0,40}/gi, ' ')
    .replace(/\b(Senses|Languages|Skills|Saving Throws?)\b[^.]{0,80}/gi, ' ')
    .replace(/\bMOD SAVE\b/gi, ' ')
    .replace(/\b(Str|Dex|Con|Int|Wis|Cha)\s*\d+(\s*[+\-−]\d+){0,2}/gi, ' ')
    .replace(/\b\d+d\d+(\s*[+\-−]\s*\d+)?\b/gi, ' ')
    .replace(/\b\d+\s*ft\.?\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function visualNotesFromEntry(entry: {
  name: string
  collection?: string
  description?: string
  size?: unknown
  type?: unknown
  school?: unknown
  rarity?: unknown
  traits?: unknown
}): string {
  const flavor = stripStatBlock(String(entry.description || entry.traits || ''))
  return [
    entry.name,
    entry.size ? String(entry.size).replace(/\s+/g, ' ') : '',
    entry.type ? String(entry.type) : '',
    entry.school ? String(entry.school) : '',
    entry.rarity ? String(entry.rarity) : '',
    flavor.slice(0, 280),
    'appearance, silhouette, colors, gear, atmosphere',
  ].filter(Boolean).join(', ')
}

export function buildVisualPrompt(options: {
  name: string
  collection?: string
  style?: string
  visualNotes: string
}): string {
  const notes = stripStatBlock(options.visualNotes).slice(0, 420)
  return [
    options.style,
    `focused visual reference of ${options.name}`,
    options.collection,
    notes || `${options.name} appearance, silhouette, colors, gear, atmosphere`,
    'no text, no stat block, no UI',
  ].filter(Boolean).join(', ')
}

export function summarizeVisualNotes(hits: WebSearchHit[], fallback: string): string {
  const text = hits.map((hit) => `${hit.title}: ${hit.snippet}`).join(' ')
  return (text || fallback).replace(/\s+/g, ' ').trim().slice(0, 700)
}

export function visualSearchQuery(name: string, collection?: string): string {
  return `${name} Dungeons and Dragons ${collection ?? ''} appearance visual description`.replace(/\s+/g, ' ').trim()
}

export async function fetchVisualSearch(query: string, name = '', settings?: Partial<SearchEngineSettings>): Promise<WebSearchResult> {
  try {
    const engine = settings?.engine ?? 'google'
    const customUrl = settings?.customUrl ?? ''
    const res = await fetch(`/api/web-search?q=${encodeURIComponent(query)}&name=${encodeURIComponent(name)}&engine=${encodeURIComponent(engine)}&customUrl=${encodeURIComponent(customUrl)}`)
    if (!res.ok) throw new Error(`Web search HTTP ${res.status}`)
    return await res.json() as WebSearchResult
  } catch {
    return {
      query,
      hits: [],
      visualNotes: '',
      fallbackUrl: fallbackSearchUrl(`${query} fantasy art reference`, settings),
      engine: settings?.engine ?? 'google',
      offline: true,
    }
  }
}
