import type { ChatPreset, ChatPresetScope, ChatSession, PowerUserSettings, World } from '../types'
import { createDefaultVesperaPreset, exportMarinaraPreset, isMarinaraPresetJson, parseMarinaraPreset } from './marinaraPreset'

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null
}

function str(value: unknown): string {
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  return ''
}

function num(value: unknown, fallback: number): number {
  const n = Number(value)
  return Number.isFinite(n) ? n : fallback
}

export function createChatPreset(name = 'New Chat Preset', power?: PowerUserSettings): ChatPreset {
  const preset = createDefaultVesperaPreset()
  return {
    ...preset,
    id: crypto.randomUUID(),
    name,
    isDefault: false,
    temperature: power?.temperature ?? preset.temperature,
    topP: power?.topP ?? preset.topP,
    maxTokens: power?.maxTokens ?? preset.maxTokens,
    contextBudget: power?.contextBudget ?? preset.contextBudget,
    systemPrompt: power?.systemOverride ?? '',
    sections: (preset.sections ?? []).map((section) => ({ ...section, id: crypto.randomUUID(), presetId: '' })),
  }
}

function collectToggles(record: Record<string, unknown>, into: Record<string, boolean>, prefix = ''): void {
  for (const [key, value] of Object.entries(record)) {
    const path = prefix ? `${prefix}.${key}` : key
    if (typeof value === 'boolean') into[path] = value
    else if (value && typeof value === 'object' && !Array.isArray(value)) collectToggles(value as Record<string, unknown>, into, path)
  }
}

function collectDropdowns(record: Record<string, unknown>, into: Record<string, string>, prefix = ''): void {
  const skip = new Set(['temperature', 'temp', 'top_p', 'topP', 'max_tokens', 'maxTokens', 'openai_max_tokens'])
  for (const [key, value] of Object.entries(record)) {
    const path = prefix ? `${prefix}.${key}` : key
    if (skip.has(key)) continue
    if (typeof value === 'string' && value && !value.includes('\n') && value.length < 80 && !['name', 'system_prompt', 'systemPrompt'].includes(key)) {
      into[path] = value
    } else if (typeof value === 'number' && !skip.has(key) && !['temperature', 'top_p', 'max_tokens'].includes(key)) {
      into[path] = String(value)
    } else if (value && typeof value === 'object' && !Array.isArray(value)) {
      collectDropdowns(value as Record<string, unknown>, into, path)
    }
  }
}

function parsePrompts(raw: unknown): ChatPreset['prompts'] {
  if (!Array.isArray(raw)) return []
  return raw.map((item, index) => {
    const record = asRecord(item) ?? {}
    return {
      id: str(record.identifier ?? record.id) || `prompt-${index + 1}`,
      name: str(record.name ?? record.identifier) || `Prompt ${index + 1}`,
      enabled: record.enabled === undefined ? record.injection_trigger === undefined || Boolean(record.enabled ?? true) : Boolean(record.enabled),
      role: str(record.role) || 'system',
      content: str(record.content ?? record.prompt),
    }
  })
}

export function detectPresetFormat(raw: unknown): ChatPreset['sourceFormat'] {
  const record = asRecord(raw)
  if (!record) return 'vespera'
  if (record.type === 'marinara_preset' || record.marinara) return 'marinara'
  if (record.prompts || record.prompt_order || record.temp != null || record.top_p != null) return 'sillytavern'
  if (record.model || record.messages) return 'openai'
  return 'vespera'
}

export function parseChatPresetJson(raw: unknown, fallbackName = 'Imported Preset'): ChatPreset {
  if (isMarinaraPresetJson(raw)) return parseMarinaraPreset(raw, fallbackName)
  const record = asRecord(raw) ?? {}
  const nested = asRecord(record.data) ?? record
  const toggles: Record<string, boolean> = {}
  const dropdowns: Record<string, string> = {}
  collectToggles(nested, toggles)
  collectDropdowns(nested, dropdowns)
  const prompts = parsePrompts(nested.prompts ?? nested.prompt_order)
  for (const prompt of prompts) toggles[`prompt.${prompt.id}`] = prompt.enabled
  return {
    id: str(nested.id) || crypto.randomUUID(),
    name: str(nested.name ?? record.name) || fallbackName,
    scope: (str(nested.scope) as ChatPresetScope) || 'global',
    sourceFormat: detectPresetFormat(record),
    temperature: num(nested.temperature ?? nested.temp, 0.8),
    topP: num(nested.top_p ?? nested.topP, 0.9),
    maxTokens: num(nested.max_tokens ?? nested.openai_max_tokens ?? nested.maxTokens, 800),
    contextBudget: num(nested.contextBudget ?? nested.openai_max_context ?? nested.max_context, 8000),
    systemPrompt: str(nested.system_prompt ?? nested.systemPrompt ?? nested.system),
    toggles,
    dropdowns,
    prompts,
    raw: record,
  }
}

function setPath(target: Record<string, unknown>, path: string, value: unknown): void {
  const parts = path.split('.')
  let cursor = target
  for (let i = 0; i < parts.length - 1; i += 1) {
    const key = parts[i]
    const next = asRecord(cursor[key]) ?? {}
    cursor[key] = next
    cursor = next
  }
  cursor[parts[parts.length - 1]] = value
}

export function exportChatPresetJson(preset: ChatPreset): Record<string, unknown> {
  if (preset.sourceFormat === 'marinara' || preset.sections?.length) return exportMarinaraPreset(preset)
  const next: Record<string, unknown> = { ...(preset.raw ?? {}) }
  next.name = preset.name
  next.temperature = preset.temperature
  next.temp = preset.temperature
  next.top_p = preset.topP
  next.max_tokens = preset.maxTokens
  next.openai_max_tokens = preset.maxTokens
  next.system_prompt = preset.systemPrompt
  for (const [key, value] of Object.entries(preset.toggles)) {
    if (key.startsWith('prompt.')) continue
    setPath(next, key, value)
  }
  for (const [key, value] of Object.entries(preset.dropdowns)) setPath(next, key, Number.isFinite(Number(value)) && value.trim() !== '' && /^-?\d+(\.\d+)?$/.test(value) ? Number(value) : value)
  if (preset.prompts.length) {
    next.prompts = preset.prompts.map((prompt) => ({
      identifier: prompt.id,
      name: prompt.name,
      enabled: preset.toggles[`prompt.${prompt.id}`] ?? prompt.enabled,
      role: prompt.role,
      content: prompt.content,
    }))
  }
  return next
}

export function resolveActivePreset(options: {
  presets: ChatPreset[]
  activeChatPresetId?: string
  chat?: ChatSession | null
  world?: World | null
}): ChatPreset | undefined {
  const chatOverride = options.presets.find((preset) => preset.scope === 'chat' && preset.chatId && preset.chatId === options.chat?.id)
  if (chatOverride) return chatOverride
  if (options.chat?.chatPresetId) {
    const linked = options.presets.find((preset) => preset.id === options.chat?.chatPresetId)
    if (linked) return linked
  }
  const worldOverride = options.presets.find((preset) => preset.scope === 'world' && preset.worldId && preset.worldId === options.world?.id)
  if (worldOverride) return worldOverride
  return options.presets.find((preset) => preset.id === options.activeChatPresetId)
    ?? options.presets.find((preset) => preset.scope === 'global')
}

export function applyPresetToPowerUser(preset: ChatPreset, current: PowerUserSettings): PowerUserSettings {
  return {
    ...current,
    temperature: preset.temperature,
    topP: preset.topP,
    maxTokens: preset.maxTokens,
    contextBudget: preset.contextBudget,
    systemOverride: preset.systemPrompt || current.systemOverride,
  }
}
