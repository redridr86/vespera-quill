import type {
  ChatIllustratorOverrides,
  IllustratorContextSources,
  IllustratorSettings,
} from '../../types'
import { BUILTIN_PROMPT_OPTIONS } from './templates'

export const DEFAULT_CONTEXT_SOURCES: IllustratorContextSources = {
  chatHistory: true,
  characters: 'full',
  persona: 'full',
  lorebook: 'before',
  chatSummary: true,
  authorNotes: true,
  tracker: 'all',
}

export function defaultIllustratorSettings(): IllustratorSettings {
  return {
    enabled: true,
    runInterval: 5,
    videoRunInterval: 5,
    writerConnectorId: '',
    writerModel: '',
    imageConnectorId: '',
    imageModel: '',
    positiveTags: '',
    negativeTags: '',
    sendAvatarReferences: false,
    attachAppearance: false,
    contextSize: 5,
    maxOutputTokens: 4096,
    contextSources: { ...DEFAULT_CONTEXT_SOURCES },
    generateBackgrounds: false,
    styleProfile: 'Auto',
    imagesPerGeneration: 1,
    illustrationWidth: 896,
    illustrationHeight: 1280,
    useConnectionImageSize: true,
    reviewPrompts: true,
    reasonToasts: false,
    defaultTemplateId: 'illustration',
    promptTemplates: BUILTIN_PROMPT_OPTIONS.map((item) => ({ ...item })),
  }
}

export function ensureIllustratorSettings(saved?: Partial<IllustratorSettings> | null): IllustratorSettings {
  const defaults = defaultIllustratorSettings()
  if (!saved) return defaults
  const templates = saved.promptTemplates?.length
    ? mergePromptTemplates(saved.promptTemplates)
    : defaults.promptTemplates
  return {
    ...defaults,
    ...saved,
    contextSources: { ...defaults.contextSources, ...(saved.contextSources ?? {}) },
    promptTemplates: templates,
    defaultTemplateId: saved.defaultTemplateId || defaults.defaultTemplateId,
    runInterval: Number.isFinite(saved.runInterval) ? Number(saved.runInterval) : defaults.runInterval,
    contextSize: Math.max(1, Number(saved.contextSize) || defaults.contextSize),
    maxOutputTokens: Math.max(256, Number(saved.maxOutputTokens) || defaults.maxOutputTokens),
    imagesPerGeneration: Math.max(1, Number(saved.imagesPerGeneration) || 1),
    illustrationWidth: Number(saved.illustrationWidth) || defaults.illustrationWidth,
    illustrationHeight: Number(saved.illustrationHeight) || defaults.illustrationHeight,
    // Saved settings from before v0.1.4 have no flag; migrate them to follow the connection size.
    useConnectionImageSize: saved.useConnectionImageSize !== false,
  }
}

function mergePromptTemplates(saved: IllustratorSettings['promptTemplates']): IllustratorSettings['promptTemplates'] {
  const byId = new Map(saved.map((item) => [item.id, item]))
  const merged = BUILTIN_PROMPT_OPTIONS.map((builtin) => {
    const existing = byId.get(builtin.id)
    if (!existing) return { ...builtin }
    return { ...builtin, ...existing, builtIn: true }
  })
  for (const item of saved) {
    if (!merged.some((entry) => entry.id === item.id)) merged.push({ ...item, builtIn: false })
  }
  return merged
}

export interface ResolvedIllustratorSettings extends IllustratorSettings {
  promptTemplateId: string
}

export function resolveIllustratorSettings(
  global: IllustratorSettings,
  chat?: ChatIllustratorOverrides | null,
): ResolvedIllustratorSettings {
  return {
    ...global,
    enabled: chat?.enabled ?? global.enabled,
    runInterval: chat?.runInterval ?? global.runInterval,
    writerConnectorId: chat?.writerConnectorId || global.writerConnectorId,
    writerModel: chat?.writerModel || global.writerModel,
    imageConnectorId: chat?.imageConnectorId || global.imageConnectorId,
    imageModel: chat?.imageModel || global.imageModel,
    sendAvatarReferences: chat?.sendAvatarReferences ?? global.sendAvatarReferences,
    attachAppearance: chat?.attachAppearance ?? global.attachAppearance,
    generateBackgrounds: chat?.generateBackgrounds ?? global.generateBackgrounds,
    styleProfile: chat?.styleProfile || global.styleProfile,
    imagesPerGeneration: chat?.imagesPerGeneration ?? global.imagesPerGeneration,
    promptTemplateId: chat?.promptTemplateId || global.defaultTemplateId,
  }
}
