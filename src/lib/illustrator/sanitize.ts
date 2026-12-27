import { mergePromptTags, splitPromptTags, joinPromptTags } from './tags'

const MAKEUP_PHRASES = [/\bno makeup\b/gi, /\bno glamour\b/gi, /\bwithout makeup\b/gi]
const TEXT_BANS = [
  'dialogue boxes',
  'word balloons',
  'captions',
  'narration boxes',
  'text boxes',
  'manga sound effect text',
  'SFX lettering',
  'readable text',
  'letters',
  'subtitles',
]
const QUALITY_BANS = ['low quality', 'blurry']
const LOOK_BANS = ['makeup', 'glamour']

export interface SanitizeResult {
  prompt: string
  negativePrompt: string
  strippedMakeup: boolean
  strippedGlamour: boolean
}

export function prependStyle(style: string, prompt: string): string {
  const cleanStyle = style.trim().replace(/[.,;:\s]+$/, '')
  const cleanPrompt = prompt.trim()
  if (!cleanStyle) return cleanPrompt
  if (!cleanPrompt) return cleanStyle
  if (cleanPrompt.toLowerCase().startsWith(cleanStyle.toLowerCase())) return cleanPrompt
  return `${cleanStyle}, ${cleanPrompt}`
}

function stripLookPhrases(prompt: string): { prompt: string; strippedMakeup: boolean; strippedGlamour: boolean } {
  let next = prompt
  const strippedMakeup = /\bno makeup\b|\bwithout makeup\b/i.test(prompt)
  const strippedGlamour = /\bno glamour\b/i.test(prompt)
  for (const pattern of MAKEUP_PHRASES) next = next.replace(pattern, '')
  next = next.replace(/\s*;\s*/g, ', ')
  next = next.replace(/\s+,/g, ',').replace(/,\s*,+/g, ', ').replace(/\s{2,}/g, ' ').replace(/^,\s*|,\s*$/g, '').trim()
  return { prompt: next, strippedMakeup, strippedGlamour }
}

function stripTrailingStyleEcho(prompt: string, style: string): string {
  if (!style.trim()) return prompt
  const parts = splitPromptTags(prompt)
  const styleParts = new Set(splitPromptTags(style).map((item) => item.toLowerCase()))
  while (parts.length > 1 && styleParts.has(parts[parts.length - 1].toLowerCase())) parts.pop()
  return joinPromptTags(parts)
}

export function sanitizeIllustrationPrompts(options: {
  prompt: string
  negativePrompt: string
  style: string
  positiveTags?: string
  agentNegativeTags?: string
  connectionNegative?: string
  modeId?: string
  novelAi?: boolean
}): SanitizeResult {
  const look = stripLookPhrases(options.prompt)
  let prompt = stripTrailingStyleEcho(look.prompt, options.style)
  prompt = prependStyle(options.style, prompt)
  if (options.positiveTags?.trim()) {
    prompt = options.novelAi
      ? mergePromptTags(prompt, options.positiveTags)
      : [prompt, options.positiveTags.trim()].filter(Boolean).join(', ')
  }

  const illustrationMode = !options.modeId || options.modeId === 'illustration' || options.modeId === 'selfie' || options.modeId === 'background'
  const extraNegatives = [
    look.strippedMakeup || look.strippedGlamour || illustrationMode ? LOOK_BANS.join(', ') : '',
    QUALITY_BANS.join(', '),
    illustrationMode ? TEXT_BANS.join(', ') : '',
  ]
  const negativePrompt = mergePromptTags(
    extraNegatives[0],
    options.negativePrompt,
    options.agentNegativeTags,
    options.connectionNegative,
    extraNegatives[1],
    extraNegatives[2],
  )
  return {
    prompt,
    negativePrompt,
    strippedMakeup: look.strippedMakeup,
    strippedGlamour: look.strippedGlamour,
  }
}

export function attachAppearanceLines(prompt: string, lines: string[]): string {
  const extra = lines.map((line) => line.trim()).filter(Boolean)
  if (!extra.length) return prompt
  return [prompt.trim(), ...extra].filter(Boolean).join('\n')
}
