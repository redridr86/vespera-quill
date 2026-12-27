import { scanCardGreetingImages } from './greetingImages'

export function cardGalleryImages(card: {
  portrait?: string
  images?: string[]
  outfits?: string[]
  greeting?: string
  alternateGreetings?: string[]
}): string[] {
  const greetingUrls = scanCardGreetingImages(card.greeting ?? '', card.alternateGreetings ?? []).map((hit) => hit.url)
  const seen = new Set<string>()
  const images: string[] = []
  for (const src of [card.portrait, ...(card.images ?? []), ...(card.outfits ?? []), ...greetingUrls]) {
    if (!src || seen.has(src)) continue
    seen.add(src)
    images.push(src)
  }
  return images
}

export function addGalleryImage<T extends { images?: string[] }>(card: T, url: string): T {
  if (!url) return card
  const images = card.images ?? []
  if (images.includes(url)) return card
  return { ...card, images: [...images, url] }
}
