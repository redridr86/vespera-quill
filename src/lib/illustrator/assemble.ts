import type {
  Character,
  ChatMessage,
  ChatSession,
  IllustratorSettings,
  Lorebook,
  LorebookBinding,
  LorebookSet,
  Persona,
  World,
} from '../../types'
import { activateLorebooks, formatLoreEntries } from '../lorebookActivate'
import { displayMessage } from '../swipeImages'
import { findPromptOption, novelAiWriterHint, styleInstructionFor } from './templates'
import type { ResolvedIllustratorSettings } from './defaults'

export interface WriterRequest {
  system: string
  user: string
}

function cardBlock(card: Character | Persona, face: 'full' | 'public'): string {
  if (face === 'public') {
    const publicFace = card.publicFace?.trim()
    return publicFace ? `${card.name}\nPublic Face: ${publicFace}` : card.name
  }
  const lines = [
    `Name: ${card.name}`,
    card.description ? `Description: ${card.description}` : '',
    card.personality ? `Personality: ${card.personality}` : '',
    card.appearance ? `Appearance: ${card.appearance}` : '',
    'scenario' in card && card.scenario ? `Scenario: ${card.scenario}` : '',
    'backstory' in card && card.backstory ? `Backstory: ${card.backstory}` : '',
  ]
  return lines.filter(Boolean).join('\n')
}

function formatHistory(messages: ChatMessage[]): string {
  return messages.map((message) => {
    const visible = displayMessage(message)
    const role = message.role === 'user' ? 'user' : message.role === 'assistant' || message.role === 'gm' ? 'assistant' : message.role
    return `[${role}] ${message.speakerName}: ${visible.content}`
  }).join('\n\n')
}

export function latestAssistantTurn(messages: ChatMessage[], messageId?: string): ChatMessage | undefined {
  if (messageId) return messages.find((message) => message.id === messageId)
  return [...messages].reverse().find((message) => message.role === 'assistant' || message.role === 'gm')
}

export function recentContextMessages(messages: ChatMessage[], contextSize: number, anchorId?: string): ChatMessage[] {
  const anchor = latestAssistantTurn(messages, anchorId)
  const end = anchor ? messages.findIndex((message) => message.id === anchor.id) : messages.length - 1
  const sliceEnd = end >= 0 ? end + 1 : messages.length
  return messages.slice(Math.max(0, sliceEnd - Math.max(1, contextSize)), sliceEnd)
}

export function assembleWriterRequest(options: {
  trigger: 'auto' | 'manual'
  settings: ResolvedIllustratorSettings
  chat: ChatSession
  messages: ChatMessage[]
  characters: Character[]
  persona?: Persona | null
  world: World
  lorebooks: Lorebook[]
  lorebookBindings: LorebookBinding[]
  lorebookSets?: LorebookSet[]
  imageProvider?: string
  messageId?: string
}): WriterRequest {
  const settings = options.settings
  const sources = settings.contextSources
  const template = findPromptOption(settings.promptTemplates, settings.promptTemplateId)
  const history = sources.chatHistory
    ? recentContextMessages(options.messages, settings.contextSize, options.messageId)
    : []
  const latest = latestAssistantTurn(options.messages, options.messageId)
  const cast = options.characters.filter((character) => options.chat.characterIds.includes(character.id) || character.inScene)

  const lore = sources.lorebook === 'off'
    ? null
    : activateLorebooks({
      lorebooks: options.lorebooks,
      bindings: options.lorebookBindings,
      worldId: options.world.id,
      characters: cast,
      persona: options.persona,
      messages: options.messages,
      userText: latest?.content ?? '',
      chat: options.chat,
      sets: options.lorebookSets,
    })
  const loreText = lore ? formatLoreEntries(lore.activated) : ''

  const sections: string[] = []
  sections.push(options.trigger === 'manual'
    ? 'You are the Illustrator prompt writer for a manual illustration request.'
    : 'You are the Illustrator prompt writer. You run after the latest assistant reply and decide whether that beat should be drawn.')

  sections.push(`Selected Illustrator instructions for the scene, perspective, style, and visual format:\n${template.promptTemplate}`)

  if (options.trigger === 'manual') {
    sections.push(`For this manual request, ignore automatic-generation conditions, cadence, and the automatic response schema in the selected prompt above. Keep its visual instructions and use the manual response schema below.
The user already asked to illustrate. Do not decide whether to generate, do not discuss that decision, and do not return shouldGenerate or generateBackground fields.
Write one detailed, provider-ready prompt for an image model that depicts the most visually important current scene established by the supplied conversation.
Use the supplied character cards and user persona to keep identities, clothing, physical traits, relationships, and setting details consistent.
Name every character who should be visible in the characters array. Do not add characters who are absent from the chosen moment.
The selected Illustrator prompt mode controls the required visual format, layout, framing, text behavior, and aspect ratio. Preserve comic pages, manga pages, selfies, backgrounds, and other selected formats exactly; never collapse a requested multi-panel page into one ordinary scene.
The prompt should describe subjects, actions, expressions, environment, camera or framing, lighting, atmosphere, and important props without narrating your reasoning.
Return valid JSON only, with no markdown:
{"prompt":"detailed provider-ready image prompt","negativePrompt":"optional exclusions","style":"optional scene-specific art direction","characters":["visible names"],"aspectRatio":"portrait|landscape|square","reason":"brief description of the chosen moment"}`)
  }

  sections.push(`The selected Illustrator prompt template and this visual style instruction are cumulative; follow both.
The selected prompt template controls the requested image format, composition, panel layout, subjects, and text behavior. The style instruction controls only the visual treatment.
If the style instruction contains generic framing or composition defaults that conflict with the selected prompt template, ignore those conflicting defaults and preserve the selected format.
Never replace Comic Page or manga panels and lettering with a single illustration, and never replace Background, Illustration, or Selfie framing with another format.
Visual style instruction for the image prompt you write: ${styleInstructionFor(settings.styleProfile)}
Carry the resulting visual treatment into both the JSON "style" field and the generated "prompt", written as words for the image model. Never copy the style instruction's sentences into either field.`)

  if (options.imageProvider === 'novelai-image') sections.push(novelAiWriterHint())

  if (settings.generateBackgrounds) {
    sections.push('<illustrator_background_generation enabled="true">Generate a reusable scene background only when the latest scene enters a meaningfully different location.</illustrator_background_generation>')
  }

  if (sources.characters !== 'off' && cast.length) {
    sections.push(`<characters>\n${cast.map((character) => cardBlock(character, sources.characters === 'public' ? 'public' : 'full')).join('\n\n')}\n</characters>`)
  }
  if (sources.persona !== 'off' && options.persona) {
    sections.push(`<persona>\n${cardBlock(options.persona, sources.persona === 'public' ? 'public' : 'full')}\n</persona>`)
  }
  if (sources.lorebook !== 'off' && loreText) {
    sections.push(`<lorebook position="${sources.lorebook}">\n${loreText}\n</lorebook>`)
  }
  if (sources.chatSummary && options.chat.chatSummary?.trim()) {
    sections.push(`<chat_summary>\n${options.chat.chatSummary.trim()}\n</chat_summary>`)
  }
  if (sources.authorNotes && options.chat.authorNotes?.trim()) {
    sections.push(`<author_notes>\n${options.chat.authorNotes.trim()}\n</author_notes>`)
  }
  if (sources.tracker !== 'off') {
    const trackerLines = Object.entries(options.chat.trackerByOwner ?? {}).flatMap(([ownerId, fields]) =>
      fields.map((field) => `${ownerId}.${field.key}: ${field.value}`),
    )
    if (trackerLines.length) sections.push(`<tracker>\n${trackerLines.join('\n')}\n</tracker>`)
  }

  const userParts: string[] = []
  if (history.length) userParts.push(formatHistory(history))
  if (latest) {
    userParts.push(`<assistant_response>\n${displayMessage(latest).content}\n</assistant_response>`)
  }
  if (options.trigger === 'manual') {
    userParts.push('<manual_illustration_request>\nWrite the image-model prompt now for the current scene. The Illustrate button has already selected the output type.\n</manual_illustration_request>')
  }

  return {
    system: sections.join('\n\n'),
    user: userParts.join('\n\n'),
  }
}

export function appearanceLinesFor(options: {
  names: string[]
  characters: Character[]
  persona?: Persona | null
}): string[] {
  const pool = [...options.characters, ...(options.persona ? [options.persona] : [])]
  const lines: string[] = []
  for (const name of options.names) {
    const match = pool.find((card) => card.name.toLowerCase() === name.toLowerCase()
      || card.otherNames?.some((alias) => alias.toLowerCase() === name.toLowerCase()))
    if (match?.appearance?.trim()) lines.push(`${match.name}'s Appearance: ${match.appearance.trim()}`)
  }
  return lines
}

export function matchingAvatarUrls(options: {
  names: string[]
  characters: Character[]
  persona?: Persona | null
}): string[] {
  const pool = [...options.characters, ...(options.persona ? [options.persona] : [])]
  const urls: string[] = []
  for (const name of options.names) {
    const match = pool.find((card) => card.name.toLowerCase() === name.toLowerCase())
    if (match?.portrait) urls.push(match.portrait)
  }
  return urls
}

export type { IllustratorSettings }
