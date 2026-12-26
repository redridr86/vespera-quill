import pack from '../data/compendium-prompts.json'

export type CompendiumStyleKey = 'dark_fantasy_anime' | 'fantasy_anime'

export interface CompendiumStylePreset {
  label: string
  prompt: string
  negativePrompt: string
}

export interface CompendiumPromptEntry {
  id: string
  name: string
  collection: string
  styleKey: CompendiumStyleKey
  visualPrompt: string
  prompt: string
  negativePrompt: string
}

export interface CompendiumPromptPack {
  version: string
  title: string
  notes: string
  styles: Record<CompendiumStyleKey, CompendiumStylePreset>
  entryCount: number
  collections: Record<string, CompendiumPromptEntry[]>
}

const typedPack = pack as CompendiumPromptPack

const index = new Map<string, CompendiumPromptEntry>()
for (const entries of Object.values(typedPack.collections)) {
  for (const entry of entries) index.set(`${entry.collection}:${entry.id}`, entry)
}

export function loadCompendiumPromptPack(): CompendiumPromptPack {
  return typedPack
}

export function promptEntryFor(collection: string, id: string): CompendiumPromptEntry | undefined {
  return index.get(`${collection}:${id}`)
}

export function stylePreset(styleKey: CompendiumStyleKey): CompendiumStylePreset {
  return typedPack.styles[styleKey]
}

export function composePrompt(entry: CompendiumPromptEntry, styleKey: CompendiumStyleKey = entry.styleKey): string {
  const style = typedPack.styles[styleKey] ?? typedPack.styles.fantasy_anime
  return `${style.prompt}, ${entry.visualPrompt}`
}

export function defaultPromptFor(collection: string, id: string, fallbackName: string): { prompt: string; negative: string; styleKey: CompendiumStyleKey; visualPrompt: string } {
  const entry = promptEntryFor(collection, id)
  if (entry) {
    return {
      prompt: entry.prompt || composePrompt(entry),
      negative: entry.negativePrompt,
      styleKey: entry.styleKey,
      visualPrompt: entry.visualPrompt,
    }
  }
  const styleKey: CompendiumStyleKey = collection === 'monsters' ? 'dark_fantasy_anime' : 'fantasy_anime'
  const visualPrompt = `illustrated fantasy key visual of ${fallbackName}, distinctive appearance, readable silhouette, atmospheric setting, no text, no watermark`
  return {
    prompt: composePrompt({ id, name: fallbackName, collection, styleKey, visualPrompt, prompt: '', negativePrompt: typedPack.styles[styleKey].negativePrompt }, styleKey),
    negative: typedPack.styles[styleKey].negativePrompt,
    styleKey,
    visualPrompt,
  }
}
