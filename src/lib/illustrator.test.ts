import { describe, expect, it } from 'vitest'
import type { Character, ChatMessage, ChatSession, Lorebook, Persona, World } from '../types'
import { defaultIllustratorSettings, resolveIllustratorSettings } from './illustrator/defaults'
import { assembleWriterRequest } from './illustrator/assemble'
import { parseWriterPlan } from './illustrator/parse'
import { prependStyle, sanitizeIllustrationPrompts } from './illustrator/sanitize'
import { mergePromptTags, splitPromptTags } from './illustrator/tags'
import { nextMessagesSinceImage, shouldRunAutomaticIllustration } from './illustrator/interval'
import { illustrationSizeFor } from './illustrator/size'
import { foldNegativeIntoPrompt, prepareProviderPrompts, providerAcceptsNegativePrompt } from './illustrator/negative'
import { reviewDialogModel, applyReviewEdits, buildReviewDraft } from './illustrator/review'
import { findPromptOption } from './illustrator/templates'
import { buildNovelAiPayload } from './novelai'
import { defaultImageSettings } from './imageSettings'
import { emptyLorebookEntry } from './lorebooks'
import { APP_VERSION } from '../version'

const world: World = {
  id: 'world-1',
  name: 'Hollowmere',
  tagline: '',
  ruleset: 'story-light',
  gmStyle: 'cinematic',
  contentBoundary: 'standard',
}

const character: Character = {
  id: 'char-mizuki',
  name: 'Mizuki',
  title: '',
  role: 'npc',
  species: 'Human',
  className: '',
  level: 1,
  hp: 10,
  maxHp: 10,
  tempHp: 0,
  ac: 10,
  initiativeBonus: 0,
  speed: 30,
  proficiency: 2,
  abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
  spellSlots: [],
  conditions: [],
  inventory: [],
  abilitiesNotes: [],
  personality: 'Quiet and watchful.',
  description: 'A university student.',
  backstory: '',
  appearance: 'Petite, jet-black hair in a high ponytail, oversized navy hoodie.',
  scenario: '',
  greeting: '',
  exampleDialogue: '',
  systemPrompt: '',
  tags: [],
  avatarHue: 200,
  inScene: true,
}

const persona: Persona = {
  id: 'persona-1',
  name: 'Wanderer',
  title: '',
  tags: [],
  description: 'A new student.',
  personality: '',
  appearance: 'Travel coat.',
  greeting: '',
  alternateGreetings: [],
  exampleDialogue: '',
  systemPrompt: '',
  loreIds: [],
  outfits: [],
  avatarHue: 40,
  gameStats: { enabled: false, iconMode: 'avatar', trackerFields: [], tree: 'auto', strongIn: [], weakIn: [], startingSheets: {} },
}

const messages: ChatMessage[] = [
  { id: 'm1', role: 'user', speakerName: 'Wanderer', content: 'I step into the corridor.', createdAt: 1 },
  { id: 'm2', role: 'assistant', speakerName: 'Mizuki', content: 'Mizuki kneels in spilled rice while Akari opens the sketchbook.', createdAt: 2 },
]

const chat: ChatSession = {
  id: 'chat-1',
  title: 'Corridor',
  mode: 'novel',
  premise: '',
  personaId: persona.id,
  characterIds: [character.id],
  ruleset: 'story-light',
  messages,
  sheets: {},
  trackerByOwner: { [character.id]: [{ id: 't1', key: 'location', value: 'Humanities corridor' }] },
  sceneTitle: 'Corridor',
  sceneBackdrop: '',
  chatSummary: 'Mizuki was shoved in the corridor.',
  authorNotes: 'Keep the cruelty casual.',
  lorebookIds: ['book-1'],
  createdAt: 1,
  updatedAt: 1,
}

function lorebook(): Lorebook {
  return {
    id: 'book-1',
    name: 'Hollowmere',
    description: '',
    enabled: true,
    scanDepth: 4,
    tokenBudget: 400,
    recursiveScanning: false,
    isGlobal: true,
    sourceFormat: 'vespera',
    entries: [{
      ...emptyLorebookEntry(),
      id: 'e1',
      keys: ['sketchbook'],
      content: 'Akari Morrow leads the crew that targets Mizuki.',
      enabled: true,
    }],
  }
}

const RUN2_WRITER_PROMPT = 'Cinematic naturalistic film still in a long, overheated university Humanities corridor during the crush between lectures: wet umbrellas, damp coats, coffee cups, crowded noticeboards, warm radiators, and a scuffed lino floor under mixed warm fluorescent light and cold grey October daylight from distant doors. Adult students stream both ways and part around a frozen knot of people, most looking away. In the foreground, Mizuki, a petite short young woman with a slim waist and fuller figure entirely concealed by an oversized navy hoodie two sizes too large, kneels in spilled white rice and folded yellow tamagoyaki. Her messy jet-black hair is in a collapsing high ponytail with sidelocks and a fringe over her downturned face; bright blue eyes lowered, no makeup, small braced ashamed expression, sleeves pulled over her hands, one hand pressed to her ribs beside the radiator she was slammed into. She does not reach for her book. Crouching easily beside her, Akari Morrow, a thin young woman with cropped bleached hair and a black bomber jacket, wears a slow pleased smile while holding open Mizuki’s battered sketchbook and pinching a pencil-drawn page that is just beginning to tear; the drawings are vague and unreadable. Behind her, Theo Lasko, a skinny young man, walks backward filming with his phone raised. Rube Callaghan, a big broad-shouldered young man in a rugby hoodie, laughs without apology as he moves on from the shove. Overturned lunchbox, scattered rice, and loose sketchbook pages sit in the immediate foreground. Cruel, casual, claustrophobic mood; shallow focus on the four central adults; grounded contemporary drama, muted filmic color, intimate dramatic lighting, no glamour.'

const RUN2_STYLE = 'Cinematic naturalistic realism, muted filmic color, intimate dramatic lighting, grounded contemporary drama'
const RUN2_NEGATIVE = 'text, captions, speech bubbles, subtitles, readable signs or writing, watermark, logo, signature, manga sound effects, UI, blood, gore, sexualization, nudity, childlike features, anime, chibi, extra limbs, distorted hands, deformed faces'

describe('v0.0.8 illustrator templates and context', () => {
  it('assembles the writer request with template, style, cards, and lorebook entries', () => {
    const settings = resolveIllustratorSettings(defaultIllustratorSettings())
    const request = assembleWriterRequest({
      trigger: 'manual',
      settings,
      chat,
      messages,
      characters: [character],
      persona,
      world,
      lorebooks: [lorebook()],
      lorebookBindings: [],
      imageProvider: 'xai-image',
    })
    expect(request.system).toContain('manual illustration request')
    expect(request.system).toContain(findPromptOption(settings.promptTemplates, 'illustration').promptTemplate.slice(0, 40))
    expect(request.system).toContain('Infer a consistent visual style')
    expect(request.system).toContain('Mizuki')
    expect(request.system).toContain('Akari Morrow leads the crew that targets Mizuki.')
    expect(request.system).toContain('Keep the cruelty casual.')
    expect(request.system).toContain('Humanities corridor')
    expect(request.user).toContain('Mizuki kneels in spilled rice')
    expect(request.user).toContain('manual_illustration_request')
  })

  it('uses a NovelAI-aware writer hint when the image connection is NovelAI', () => {
    const settings = resolveIllustratorSettings(defaultIllustratorSettings())
    const request = assembleWriterRequest({
      trigger: 'manual',
      settings,
      chat,
      messages,
      characters: [character],
      persona,
      world,
      lorebooks: [lorebook()],
      lorebookBindings: [],
      imageProvider: 'novelai-image',
    })
    expect(request.system).toContain('comma-separated tag-style prompt')
    expect(request.system).toContain('1.2::tag::')
  })
})

describe('v0.0.8 JSON parsing and fallback', () => {
  it('parses writer JSON and falls back for manual unstructured text', () => {
    const parsed = parseWriterPlan('{"prompt":"a corridor","negativePrompt":"text","style":"cinematic","characters":["Mizuki"],"aspectRatio":"landscape","reason":"the sketchbook"}', 'manual')
    expect(parsed.prompt).toBe('a corridor')
    expect(parsed.aspectRatio).toBe('landscape')
    expect(parsed.shouldGenerate).toBe(true)
    const fallback = parseWriterPlan('just a rainy corridor scene', 'manual')
    expect(fallback.prompt).toContain('rainy corridor')
    expect(() => parseWriterPlan('not json', 'auto')).toThrow()
  })
})

describe('v0.0.8 style, tags, and sanitizing', () => {
  it('prepends style, strips no makeup, and merges negative bans', () => {
    expect(prependStyle(RUN2_STYLE, 'a corridor')).toBe(`${RUN2_STYLE}, a corridor`)
    const sanitized = sanitizeIllustrationPrompts({
      prompt: RUN2_WRITER_PROMPT,
      negativePrompt: RUN2_NEGATIVE,
      style: RUN2_STYLE,
      modeId: 'illustration',
    })
    expect(sanitized.prompt.startsWith(RUN2_STYLE)).toBe(true)
    expect(sanitized.prompt.toLowerCase()).not.toContain('no makeup')
    expect(sanitized.prompt.toLowerCase()).not.toContain('no glamour')
    expect(sanitized.negativePrompt.startsWith('makeup, glamour')).toBe(true)
    expect(sanitized.negativePrompt).toContain('low quality')
    expect(sanitized.negativePrompt).toContain('dialogue boxes')
    expect(sanitized.negativePrompt).toContain('readable text')
  })

  it('preserves NovelAI tag syntax while merging tags', () => {
    const merged = mergePromptTags('1girl, {navy hoodie}, [sketchbook]', '1.2::blue eyes::, masterpiece')
    expect(merged).toContain('{navy hoodie}')
    expect(merged).toContain('[sketchbook]')
    expect(merged).toContain('1.2::blue eyes::')
    expect(splitPromptTags('1.2::blue eyes, looking down::, rain')).toEqual(['1.2::blue eyes, looking down::', 'rain'])
  })
})

describe('v0.0.8 interval, size, negative folding, and review dialog', () => {
  it('runs automatic illustration only after the interval and does not reset on skip', () => {
    expect(shouldRunAutomaticIllustration({ enabled: true, runInterval: 5, messagesSinceImage: 4 })).toBe(false)
    expect(shouldRunAutomaticIllustration({ enabled: true, runInterval: 5, messagesSinceImage: 5 })).toBe(true)
    expect(shouldRunAutomaticIllustration({ enabled: true, runInterval: 0, messagesSinceImage: 20 })).toBe(false)
    expect(nextMessagesSinceImage({ previous: 4, addedMessages: 2, generated: false })).toBe(6)
    expect(nextMessagesSinceImage({ previous: 6, addedMessages: 2, generated: true })).toBe(0)
  })

  it('maps aspect ratios to illustration and NovelAI sizes', () => {
    expect(illustrationSizeFor({ aspectRatio: 'portrait' })).toEqual({ width: 896, height: 1280 })
    expect(illustrationSizeFor({ aspectRatio: 'landscape' })).toEqual({ width: 1280, height: 896 })
    // v0.1.4: NovelAI no longer uses a hardcoded table; it orients the given base size.
    expect(illustrationSizeFor({ aspectRatio: 'portrait', provider: 'novelai-image', defaultWidth: 832, defaultHeight: 1216 })).toEqual({ width: 832, height: 1216 })
    expect(illustrationSizeFor({ aspectRatio: 'landscape', provider: 'novelai-image', defaultWidth: 832, defaultHeight: 1216 })).toEqual({ width: 1216, height: 832 })
    expect(illustrationSizeFor({ aspectRatio: 'square', provider: 'novelai-image', defaultWidth: 832, defaultHeight: 1216 })).toEqual({ width: 1216, height: 1216 })
  })

  it('folds negative prompts for providers without a native negative field', () => {
    expect(providerAcceptsNegativePrompt('novelai-image')).toBe(true)
    expect(providerAcceptsNegativePrompt('xai-image')).toBe(false)
    expect(foldNegativeIntoPrompt('a corridor', 'makeup, text')).toBe('a corridor Avoid: makeup, text')
    const xai = prepareProviderPrompts({ provider: 'xai-image', prompt: 'a corridor', negative: 'makeup, text' })
    expect(xai.folded).toBe(true)
    expect(xai.prompt).toContain('Avoid: makeup, text')
    const nai = prepareProviderPrompts({ provider: 'novelai-image', prompt: '1girl, rain', negative: 'lowres, {bad anatomy}' })
    expect(nai.folded).toBe(false)
    expect(nai.negative).toBe('lowres, {bad anatomy}')
  })

  it('builds NovelAI payloads with native negatives, mapped sizes, and intact tag weights', () => {
    const payload = buildNovelAiPayload({
      prompt: '1girl, {navy hoodie}, 1.2::blue eyes::, rain',
      negative: 'lowres, [bad hands], 1.1::text::',
      model: 'nai-diffusion-4.5-full',
      settings: defaultImageSettings('novelai-image'),
      seed: 11,
      width: 832,
      height: 1216,
    })
    expect(payload.parameters.width).toBe(832)
    expect(payload.parameters.height).toBe(1216)
    expect(payload.parameters.negative_prompt).toBe('lowres, [bad hands], 1.1::text::')
    expect(payload.input).toContain('{navy hoodie}')
    expect(payload.input).toContain('1.2::blue eyes::')
    const v4neg = payload.parameters.v4_negative_prompt as { caption: { base_caption: string } }
    expect(v4neg.caption.base_caption).toContain('[bad hands]')
  })

  it('builds the review dialog model and applies edits', () => {
    const draft = buildReviewDraft({
      messageId: 'm2',
      prompt: 'a corridor scene',
      negativePrompt: 'text',
      style: 'cinematic',
      aspectRatio: 'landscape',
      width: 1280,
      height: 896,
      reason: 'the sketchbook',
      characters: ['Mizuki'],
      trigger: 'manual',
      generateBackground: false,
    })
    const model = reviewDialogModel(draft)
    expect(model.title).toBe('Review Image Prompt')
    expect(model.sizeLabel).toContain('1280x896')
    expect(model.promptChars).toBe(draft.prompt.length)
    expect(applyReviewEdits(draft, 'edited', 'blurry').prompt).toBe('edited')
  })

  it('keeps version 0.1.4', () => {
    expect(APP_VERSION).toBe('0.1.4')
  })
})
