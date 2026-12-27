import { filenameFromImageUrl, localLibraryImageUrl, rewriteCardGreetings, scanCardGreetingImages } from './greetingImages'
import { saveLibraryItem } from './libraryApi'

export async function downloadGreetingImage(options: {
  url: string
  name: string
  characterId?: string
  characterName?: string
}): Promise<{ id: string; url: string }> {
  try {
    const res = await fetch('./api/library/fetch-image', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(options),
    })
    if (res.ok) {
      const json = await res.json() as { id: string; url: string }
      return { id: json.id, url: json.url || localLibraryImageUrl(json.id) }
    }
  } catch {
    // Fall through to a direct browser fetch when the local bridge is unavailable.
  }
  const blob = await (await fetch(options.url)).blob()
  const saved = await saveLibraryItem('images', {
    name: options.name,
    meta: {
      name: options.name,
      imageKind: 'greeting',
      mime: blob.type,
      sourceUrl: options.url,
      characterId: options.characterId ?? '',
      characterName: options.characterName ?? '',
      tags: options.characterName ? [options.characterName, 'greeting'] : ['greeting'],
    },
    blob,
    imageName: filenameFromImageUrl(options.url, 'greeting.gif'),
  })
  return { id: saved.id, url: saved.imageUrl || localLibraryImageUrl(saved.id) }
}

export async function downloadAllGreetingImages(options: {
  greeting: string
  alternateGreetings: string[]
  characterId?: string
  characterName?: string
}): Promise<{ greeting: string; alternateGreetings: string[]; downloaded: number }> {
  const hits = scanCardGreetingImages(options.greeting, options.alternateGreetings)
  const replacements: Array<{ from: string; to: string }> = []
  for (const hit of hits) {
    if (hit.url.startsWith('/api/library/') || hit.url.startsWith('./api/library/') || hit.url.startsWith('data:')) continue
    const saved = await downloadGreetingImage({
      url: hit.url,
      name: `${options.characterName || 'Card'} greeting`,
      characterId: options.characterId,
      characterName: options.characterName,
    })
    replacements.push({ from: hit.url, to: saved.url })
  }
  const rewritten = rewriteCardGreetings(options.greeting, options.alternateGreetings, replacements)
  return { ...rewritten, downloaded: replacements.length }
}
