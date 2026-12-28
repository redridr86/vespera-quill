import type {
  Character,
  ChatMessage,
  ChatSession,
  ConnectorConfig,
  IllustratorReviewDraft,
  Lorebook,
  LorebookBinding,
  LorebookSet,
  Persona,
  World,
} from '../../types'
import { completeChat } from '../ai'
import { shouldUseDemoResponder } from '../demoMode'
import { ensureImageSettings } from '../imageSettings'
import { assembleWriterRequest, appearanceLinesFor, latestAssistantTurn } from './assemble'
import { resolveIllustratorSettings, type ResolvedIllustratorSettings } from './defaults'
import { demoWriterPlan } from './demoWriter'
import { parseWriterPlan, type IllustratorWriterPlan } from './parse'
import { resolveImageConnector, resolveWriterConnector } from './resolve'
import { attachAppearanceLines, sanitizeIllustrationPrompts } from './sanitize'
import { resolveIllustrationSize } from './size'
import { displayMessage } from '../swipeImages'
import type { IllustratorSettings } from '../../types'

export interface IllustratorPipelineInput {
  trigger: 'auto' | 'manual'
  demoMode: boolean
  global: IllustratorSettings
  chat: ChatSession
  messages: ChatMessage[]
  characters: Character[]
  persona?: Persona | null
  world: World
  connectors: ConnectorConfig[]
  lorebooks: Lorebook[]
  lorebookBindings: LorebookBinding[]
  lorebookSets?: LorebookSet[]
  messageId?: string
}

export interface IllustratorSkip {
  kind: 'skip'
  reason: string
}

export interface IllustratorReady {
  kind: 'ready'
  plan: IllustratorWriterPlan
  draft: IllustratorReviewDraft
  writer: ConnectorConfig
  image: ConnectorConfig
  settings: ResolvedIllustratorSettings
}

export async function runIllustratorWriter(input: IllustratorPipelineInput): Promise<IllustratorSkip | IllustratorReady> {
  const settings = resolveIllustratorSettings(input.global, input.chat.illustrator)
  if (!settings.enabled && input.trigger === 'auto') {
    return { kind: 'skip', reason: 'Illustrator is disabled for this chat.' }
  }
  const latest = latestAssistantTurn(input.messages, input.messageId)
  if (!latest) return { kind: 'skip', reason: 'There is no assistant scene to illustrate yet.' }

  const writer = resolveWriterConnector({ connectors: input.connectors, settings })
  const image = resolveImageConnector({ connectors: input.connectors, settings })
  if (!writer) return { kind: 'skip', reason: 'Add a text connector for the Illustrator prompt writer.' }
  if (!image) return { kind: 'skip', reason: 'Add an image connector before illustrating.' }

  const request = assembleWriterRequest({
    trigger: input.trigger,
    settings,
    chat: input.chat,
    messages: input.messages,
    characters: input.characters,
    persona: input.persona,
    world: input.world,
    lorebooks: input.lorebooks,
    lorebookBindings: input.lorebookBindings,
    lorebookSets: input.lorebookSets,
    imageProvider: image.provider,
    messageId: input.messageId ?? latest.id,
  })

  let raw = ''
  if (shouldUseDemoResponder({ demoMode: input.demoMode, connector: writer })) {
    raw = JSON.stringify(demoWriterPlan(displayMessage(latest).content, input.trigger))
  } else {
    raw = await completeChat({
      connector: writer,
      system: request.system,
      messages: [
        { role: 'system', content: request.system },
        { role: 'user', content: request.user },
      ],
      temperature: 0.4,
      topP: 0.9,
      maxTokens: settings.maxOutputTokens,
    })
  }

  const plan = parseWriterPlan(raw, input.trigger)
  if (input.trigger === 'auto' && !plan.shouldGenerate) {
    return { kind: 'skip', reason: plan.reason || 'The writer decided this beat was not worth illustrating.' }
  }
  if (!plan.prompt.trim()) {
    if (input.trigger === 'manual') plan.prompt = displayMessage(latest).content
    else return { kind: 'skip', reason: plan.reason || 'The writer returned an empty prompt.' }
  }

  const imageSettings = ensureImageSettings(image)
  const sanitized = sanitizeIllustrationPrompts({
    prompt: plan.prompt,
    negativePrompt: plan.negativePrompt,
    style: plan.style,
    positiveTags: settings.positiveTags,
    agentNegativeTags: settings.negativeTags,
    connectionNegative: imageSettings.negativePrefix,
    modeId: settings.promptTemplateId,
    novelAi: image.provider === 'novelai-image',
  })
  let prompt = sanitized.prompt
  if (settings.attachAppearance) {
    prompt = attachAppearanceLines(prompt, appearanceLinesFor({
      names: plan.characters,
      characters: input.characters,
      persona: input.persona,
    }))
  }
  // Follow the image connection's Settings size unless the Illustrator override is on.
  const size = resolveIllustrationSize({
    aspectRatio: plan.aspectRatio,
    settings,
    connectionSize: { width: imageSettings.width, height: imageSettings.height },
  })

  return {
    kind: 'ready',
    plan: { ...plan, prompt, negativePrompt: sanitized.negativePrompt },
    writer,
    image,
    settings,
    draft: {
      messageId: latest.id,
      prompt,
      negativePrompt: sanitized.negativePrompt,
      style: plan.style,
      aspectRatio: plan.aspectRatio,
      width: size.width,
      height: size.height,
      reason: plan.reason,
      characters: plan.characters,
      trigger: input.trigger,
      generateBackground: Boolean(settings.generateBackgrounds && plan.generateBackground),
    },
  }
}
