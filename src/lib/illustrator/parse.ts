import type { IllustratorAspectRatio } from '../../types'

export interface IllustratorWriterPlan {
  shouldGenerate: boolean
  generateBackground: boolean
  reason: string
  prompt: string
  negativePrompt: string
  style: string
  aspectRatio: IllustratorAspectRatio
  characters: string[]
}

function asAspect(value: unknown): IllustratorAspectRatio {
  const raw = String(value ?? '').toLowerCase()
  if (raw === 'landscape' || raw === 'portrait' || raw === 'square') return raw
  return 'portrait'
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.map((item) => String(item ?? '').trim()).filter(Boolean)
}

export function extractJsonObject(raw: string): unknown {
  const trimmed = raw.trim()
  if (!trimmed) throw new Error('Illustrator writer returned an empty response.')
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const candidate = fenced?.[1]?.trim() || trimmed
  const start = candidate.indexOf('{')
  const end = candidate.lastIndexOf('}')
  if (start < 0 || end <= start) throw new Error('Illustrator writer did not return JSON.')
  return JSON.parse(candidate.slice(start, end + 1)) as unknown
}

export function parseWriterPlan(raw: string, trigger: 'auto' | 'manual'): IllustratorWriterPlan {
  try {
    const parsed = extractJsonObject(raw) as Record<string, unknown>
    const prompt = String(parsed.prompt ?? '').trim()
    const shouldGenerate = trigger === 'manual' ? Boolean(prompt) || parsed.shouldGenerate !== false : Boolean(parsed.shouldGenerate)
    return {
      shouldGenerate: trigger === 'manual' ? true : shouldGenerate,
      generateBackground: Boolean(parsed.generateBackground),
      reason: String(parsed.reason ?? (trigger === 'manual' ? 'Manual illustration request.' : '')).trim(),
      prompt,
      negativePrompt: String(parsed.negativePrompt ?? parsed.negative_prompt ?? '').trim(),
      style: String(parsed.style ?? '').trim(),
      aspectRatio: asAspect(parsed.aspectRatio ?? parsed.aspect_ratio),
      characters: asStringArray(parsed.characters),
    }
  } catch (error) {
    if (trigger === 'manual' && raw.trim()) {
      return {
        shouldGenerate: true,
        generateBackground: false,
        reason: 'Writer returned unstructured text; using it as the image prompt.',
        prompt: raw.trim(),
        negativePrompt: '',
        style: '',
        aspectRatio: 'portrait',
        characters: [],
      }
    }
    throw error instanceof Error ? error : new Error('Illustrator writer JSON could not be parsed.')
  }
}
