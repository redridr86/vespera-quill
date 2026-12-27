import type { IllustratorPromptOption } from '../../types'

const JSON_CONTRACT = `Return valid JSON only:
{
  "shouldGenerate": boolean,
  "generateBackground": boolean,
  "reason": "why generate or why not",
  "prompt": "detailed prompt if shouldGenerate is true",
  "negativePrompt": "what to avoid",
  "style": "visual style",
  "aspectRatio": "landscape|portrait|square",
  "characters": ["visible character name"]
}`

const SHARED_DECISION = `Anchor the decision to the latest assistant turn. Use earlier messages only for continuity; do not illustrate older scenes.
Generate only when that latest turn holds a visually important beat: dramatic action, key emotion, a major reveal, a transformation, an important location, or a newly described character. If the beat is not worth drawing, set shouldGenerate false and leave prompt empty.
Independently set generateBackground true only when a background-generation block is present and enabled, and the latest scene enters a meaningfully different reusable location. Prefer tracker location changes; otherwise infer from recent context. Background generation is independent of shouldGenerate. Keep it false when the block is absent or the location is unchanged.
Describe composition, lighting, mood, environment, and every visible character or persona directly. For each visible person, include available body build, clothing, hair, face, distinguishing features, and other appearance details from context. Do not invent missing traits. Put every visible name in characters.`

export const ILLUSTRATION_TEMPLATE = `${SHARED_DECISION}
${JSON_CONTRACT}
Prompt rules: write a polished single-scene illustration. Include no UI, watermark, logo, signature, captions, speech bubbles, subtitles, manga SFX, or meta-instructions.`

export const COMIC_PAGE_TEMPLATE = `${SHARED_DECISION}
Style target: colored comic page with two to six panels, cinematic panel flow, expressive speech bubbles, captions, and SFX lettering.
Build the prompt as a complete comic page. Include panel count, panel composition, camera framing, mood, lighting, and action flow.
Include a short readable text plan: dialogue bubbles for spoken lines, captions for narration or reaction beats, and SFX lettering for action. Draw text from the scene and keep it brief.
Use the negativePrompt: watermark, logo, signature, UI chrome, unreadable text, broken lettering, malformed speech bubbles, blurry, low quality.
No prose outside the JSON.
${JSON_CONTRACT}`

export const COLORED_MANGA_TEMPLATE = `${SHARED_DECISION}
Style target: colored manga, dynamic panel-inspired composition, cell shading, flat color, screentone texture, manga speech bubbles and SFX.
Build the prompt as a vivid colored manga illustration or page beat. Include expressive poses, panel-like staging, speed lines, impact frames, screentones, and dramatic lighting.
Include a short readable text plan: manga dialogue bubbles for spoken lines, captions for narration or reaction beats, and SFX for action. Use text from the scene.
Use the negativePrompt: watermark, logo, signature, UI chrome, unreadable text, broken lettering, malformed speech bubbles, blurry, low quality.
No prose outside the JSON.
${JSON_CONTRACT}`

export const BW_MANGA_TEMPLATE = `${SHARED_DECISION}
Style target: black-and-white manga page, inked line art, screentones, heavy blacks, speed lines, speech bubbles, and hand-lettered SFX.
Build the prompt as a B&W manga beat with strong line weight, screentone shading, dramatic shadows, panel language, and crisp silhouettes.
Include a short readable text plan: dialogue bubbles for spoken lines, captions for narration or reaction beats, and SFX for action. Use text from the scene.
Use the negativePrompt: watermark, logo, signature, UI chrome, unreadable text, broken lettering, malformed speech bubbles, blurry, low quality, color painting, full-color render.
No prose outside the JSON.
${JSON_CONTRACT}`

export const BACKGROUND_TEMPLATE = `${SHARED_DECISION}
Style target: polished environment background, establishing shot, visual novel or game background quality.
Write a background-only prompt for the current important location or atmosphere. Focus on architecture, nature, props, weather, lighting, time of day, mood, and readable spatial layout.
Do not include characters, portraits, crowds, dialogue, captions, SFX, UI, or signs unless a sign is essential to the location. Return characters as [].
Use the negativePrompt: watermark, logo, signature, UI, subtitles, captions, malformed hands, extra limbs, blurry, low quality, people, character, portrait, crowd.
No prose outside the JSON.
${JSON_CONTRACT}`

export const SELFIE_TEMPLATE = `${SHARED_DECISION}
Style target: in-character selfie, casual portrait, phone camera framing, intimate social snapshot.
Write a portrait or selfie prompt for the character who would naturally take or send it in the latest moment. Include camera angle, expression, pose, outfit, environment hints, lighting, and phone or selfie framing when appropriate.
Do not include speech bubbles, captions, manga SFX, UI, watermark, logo, or meta-instructions.
Use portrait aspect ratio unless the scene clearly needs another framing. Use the negativePrompt: watermark, logo, signature, UI, subtitles, captions, malformed hands, extra limbs, blurry, low quality.
No prose outside the JSON.
${JSON_CONTRACT}`

export const BUILTIN_PROMPT_OPTIONS: IllustratorPromptOption[] = [
  {
    id: 'illustration',
    name: 'Illustration',
    description: 'Polished single-scene illustration for important visual beats.',
    promptTemplate: ILLUSTRATION_TEMPLATE,
    builtIn: true,
  },
  {
    id: 'comic-page',
    name: 'Comic Page',
    description: 'Panelled comic page with dialogue, captions, and SFX.',
    promptTemplate: COMIC_PAGE_TEMPLATE,
    builtIn: true,
  },
  {
    id: 'colored-manga',
    name: 'Colored Manga',
    description: 'Colored manga scene with stylized dialogue and SFX.',
    promptTemplate: COLORED_MANGA_TEMPLATE,
    builtIn: true,
  },
  {
    id: 'bw-manga',
    name: 'B&W Manga',
    description: 'Black-and-white manga with dialogue, SFX, inks, and screentones.',
    promptTemplate: BW_MANGA_TEMPLATE,
    builtIn: true,
  },
  {
    id: 'background',
    name: 'Background',
    description: 'Environment or establishing-shot background without characters.',
    promptTemplate: BACKGROUND_TEMPLATE,
    builtIn: true,
  },
  {
    id: 'selfie',
    name: 'Selfie',
    description: 'In-character selfie or casual portrait prompt.',
    promptTemplate: SELFIE_TEMPLATE,
    builtIn: true,
  },
]

export const STYLE_PROFILE_INSTRUCTIONS: Record<string, string> = {
  Auto: 'Infer a consistent visual style from the character, game, scene, and selected image model.',
  Anime: 'Use a polished anime illustration treatment with clean linework and readable shapes.',
  Photorealistic: 'Use a photorealistic camera treatment with natural light and grounded materials.',
  Painterly: 'Use a painterly illustration treatment with visible brushwork and controlled color.',
  'Fantasy Illustration': 'Use a fantasy illustration treatment with rich atmosphere and storybook lighting.',
  Cinematic: 'Use a cinematic film-still treatment with motivated lighting and restrained color.',
  'Ink Wash': 'Use an ink-wash illustration treatment with spare line and tonal wash.',
}

export function styleInstructionFor(profile: string): string {
  return STYLE_PROFILE_INSTRUCTIONS[profile] ?? STYLE_PROFILE_INSTRUCTIONS.Auto
}

export function findPromptOption(options: IllustratorPromptOption[], id: string | undefined): IllustratorPromptOption {
  return options.find((item) => item.id === id) ?? options.find((item) => item.id === 'illustration') ?? BUILTIN_PROMPT_OPTIONS[0]
}

export function duplicatePromptOption(option: IllustratorPromptOption): IllustratorPromptOption {
  return {
    id: `custom-${crypto.randomUUID()}`,
    name: `${option.name} copy`,
    description: option.description,
    promptTemplate: option.promptTemplate,
    builtIn: false,
  }
}

export function novelAiWriterHint(): string {
  return `The selected image connection is NovelAI. Write the image prompt as a comma-separated tag-style prompt that NovelAI understands.
Keep NovelAI weight syntax intact, including {tag}, [tag], and 1.2::tag:: forms. Do not convert those weights into prose.
Prefer concise visual tags for subjects, clothing, composition, lighting, and setting. You may still include short natural phrases when a tag cannot carry the beat.
Put undesired tags in negativePrompt using the same comma-separated tag style.`
}
