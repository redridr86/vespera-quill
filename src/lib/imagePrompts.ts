export interface SavedImagePrompts {
  positive: string
  negative: string
}

export function savedImagePrompts(image?: { imagePrompt?: string; imageNegative?: string } | null): SavedImagePrompts {
  return {
    positive: image?.imagePrompt?.trim() || '',
    negative: image?.imageNegative?.trim() || '',
  }
}

export function hasSavedImagePrompts(image?: { imagePrompt?: string; imageNegative?: string } | null): boolean {
  const saved = savedImagePrompts(image)
  return Boolean(saved.positive || saved.negative)
}
