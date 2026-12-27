import type {
  ChatPlayMode,
  ChatPreset,
  PresetChoiceBlock,
  PresetChoiceOption,
  PresetGroup,
  PresetSection,
  WrapFormat,
} from '../types'
import { tokenCount } from './cardEditor'

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null
}

function str(value: unknown): string {
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  return ''
}

function boolish(value: unknown, fallback = false): boolean {
  if (typeof value === 'boolean') return value
  if (typeof value === 'number') return value !== 0
  const text = str(value).trim().toLowerCase()
  if (text === 'true' || text === '1' || text === 'yes') return true
  if (text === 'false' || text === '0' || text === 'no') return false
  return fallback
}

function parseMaybeJson<T>(value: unknown, fallback: T): T {
  if (value == null || value === '') return fallback
  if (typeof value === 'string') {
    try {
      return JSON.parse(value) as T
    } catch {
      return fallback
    }
  }
  return value as T
}

function num(value: unknown, fallback: number): number {
  const n = Number(value)
  return Number.isFinite(n) ? n : fallback
}

function wrapFormatOf(value: unknown): WrapFormat {
  const text = str(value).toLowerCase()
  if (text === 'markdown' || text === 'md') return 'markdown'
  if (text === 'none' || text === 'off') return 'none'
  return 'xml'
}

function xmlTag(name: string): string {
  return name.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'section'
}

export function parseChoiceOptions(value: unknown): PresetChoiceOption[] {
  const list = parseMaybeJson<unknown[]>(value, Array.isArray(value) ? value : [])
  if (!Array.isArray(list)) return []
  return list.map((item, index) => {
    const record = asRecord(item) ?? {}
    return {
      id: str(record.id) || `opt-${index + 1}`,
      label: str(record.label ?? record.name ?? record.value) || `Option ${index + 1}`,
      value: str(record.value ?? record.label),
    }
  })
}

function parseSection(raw: unknown, presetId: string, index: number): PresetSection {
  const record = asRecord(raw) ?? {}
  const extra = { ...record }
  for (const key of ['id', 'presetId', 'identifier', 'name', 'content', 'role', 'enabled', 'isMarker', 'groupId', 'markerConfig', 'injectionPosition', 'injectionDepth', 'injectionOrder', 'wrapInXml', 'xmlTagName', 'forbidOverrides', 'skipWrap']) {
    delete extra[key]
  }
  return {
    id: str(record.id) || crypto.randomUUID(),
    presetId: str(record.presetId) || presetId,
    identifier: str(record.identifier) || `section_${index + 1}`,
    name: str(record.name) || `Section ${index + 1}`,
    content: str(record.content),
    role: str(record.role) || 'system',
    enabled: boolish(record.enabled, true),
    isMarker: boolish(record.isMarker, false),
    groupId: record.groupId == null || record.groupId === '' ? null : str(record.groupId),
    markerConfig: record.markerConfig ?? null,
    injectionPosition: str(record.injectionPosition) || 'ordered',
    injectionDepth: num(record.injectionDepth, 0),
    injectionOrder: num(record.injectionOrder, index),
    wrapInXml: boolish(record.wrapInXml, false),
    xmlTagName: str(record.xmlTagName),
    forbidOverrides: boolish(record.forbidOverrides, false),
    skipWrap: boolish(record.skipWrap, false),
    extra,
  }
}

function parseGroup(raw: unknown, presetId: string, index: number): PresetGroup {
  const record = asRecord(raw) ?? {}
  const extra = { ...record }
  for (const key of ['id', 'presetId', 'name', 'parentGroupId', 'order', 'enabled']) delete extra[key]
  return {
    id: str(record.id) || crypto.randomUUID(),
    presetId: str(record.presetId) || presetId,
    name: str(record.name) || `Group ${index + 1}`,
    parentGroupId: record.parentGroupId == null || record.parentGroupId === '' ? null : str(record.parentGroupId),
    order: num(record.order, (index + 1) * 100),
    enabled: boolish(record.enabled, true),
    extra,
  }
}

function parseChoiceBlock(raw: unknown, presetId: string, index: number): PresetChoiceBlock {
  const record = asRecord(raw) ?? {}
  const extra = { ...record }
  for (const key of ['id', 'presetId', 'variableName', 'question', 'options', 'multiSelect', 'separator', 'randomPick', 'displayMode', 'optionSort', 'sortOrder']) delete extra[key]
  const display = str(record.displayMode).toLowerCase() === 'dropdown' ? 'dropdown' : 'buttons'
  return {
    id: str(record.id) || crypto.randomUUID(),
    presetId: str(record.presetId) || presetId,
    variableName: str(record.variableName) || `variable_${index + 1}`,
    question: str(record.question),
    options: parseChoiceOptions(record.options),
    multiSelect: boolish(record.multiSelect, false),
    separator: str(record.separator) || ', ',
    randomPick: boolish(record.randomPick, false),
    displayMode: display,
    optionSort: str(record.optionSort) || 'manual',
    sortOrder: num(record.sortOrder, (index + 1) * 100),
    extra,
  }
}

export function isMarinaraPresetJson(raw: unknown): boolean {
  const record = asRecord(raw)
  if (!record) return false
  if (record.type === 'marinara_preset') return true
  const data = asRecord(record.data)
  return Boolean(data?.preset && (data.sections || data.choiceBlocks))
}

export function parseMarinaraPreset(raw: unknown, fallbackName = 'Imported Marinara Preset'): ChatPreset {
  const root = asRecord(raw) ?? {}
  const data = asRecord(root.data) ?? root
  const preset = asRecord(data.preset) ?? data
  const id = str(preset.id) || crypto.randomUUID()
  const sections = (Array.isArray(data.sections) ? data.sections : []).map((item, index) => parseSection(item, id, index))
  const groups = (Array.isArray(data.groups) ? data.groups : []).map((item, index) => parseGroup(item, id, index))
  const choiceBlocks = (Array.isArray(data.choiceBlocks) ? data.choiceBlocks : []).map((item, index) => parseChoiceBlock(item, id, index))
  const sectionOrder = parseMaybeJson<string[]>(preset.sectionOrder, sections.map((section) => section.id))
  const groupOrder = parseMaybeJson<string[]>(preset.groupOrder, groups.map((group) => group.id))
  const defaultChoices = parseMaybeJson<Record<string, string>>(preset.defaultChoices, {})
  const variableValues = parseMaybeJson<Record<string, string>>(preset.variableValues, {})
  return {
    id,
    name: str(preset.name) || fallbackName,
    scope: 'global',
    sourceFormat: 'marinara',
    temperature: num(preset.temperature ?? preset.temp, 0.8),
    topP: num(preset.top_p ?? preset.topP, 0.9),
    maxTokens: num(preset.max_tokens ?? preset.maxTokens, 800),
    contextBudget: num(preset.contextBudget, 8000),
    systemPrompt: str(preset.systemPrompt ?? preset.conversationPrompt),
    toggles: {},
    dropdowns: {},
    prompts: sections.map((section) => ({
      id: section.identifier,
      name: section.name,
      enabled: section.enabled,
      role: section.role,
      content: section.content,
    })),
    raw: root,
    author: str(preset.author),
    description: str(preset.description),
    imagePath: preset.imagePath == null ? null : str(preset.imagePath),
    conversationPrompt: str(preset.conversationPrompt),
    gamePrompt: str(preset.gamePrompt),
    gameStorySettings: str(preset.gameStorySettings),
    wrapFormat: wrapFormatOf(preset.wrapFormat),
    scopedRegexMode: str(preset.scopedRegexMode) || 'disabled',
    defaultChoices: defaultChoices && typeof defaultChoices === 'object' ? defaultChoices : {},
    isDefault: boolish(preset.isDefault, false),
    sections,
    groups,
    choiceBlocks,
    sectionOrder: Array.isArray(sectionOrder) ? sectionOrder.map(str) : sections.map((section) => section.id),
    groupOrder: Array.isArray(groupOrder) ? groupOrder.map(str) : groups.map((group) => group.id),
    variableGroups: parseMaybeJson(preset.variableGroups, []),
    variableValues: variableValues && typeof variableValues === 'object' ? variableValues : {},
    overrideGeneration: preset.temperature != null || preset.temp != null,
  }
}

function stringifyBool(value: boolean): string {
  return value ? 'true' : 'false'
}

export function exportMarinaraPreset(preset: ChatPreset): Record<string, unknown> {
  const previous = asRecord(preset.raw) ?? {}
  const previousData = asRecord(previous.data) ?? {}
  const previousPreset = asRecord(previousData.preset) ?? {}
  const sections = preset.sections ?? []
  const groups = preset.groups ?? []
  const choiceBlocks = preset.choiceBlocks ?? []
  return {
    ...previous,
    type: 'marinara_preset',
    version: 1,
    exportedAt: new Date().toISOString(),
    data: {
      ...previousData,
      preset: {
        ...previousPreset,
        id: preset.id,
        name: preset.name,
        description: preset.description ?? '',
        imagePath: preset.imagePath ?? null,
        conversationPrompt: preset.conversationPrompt ?? '',
        gamePrompt: preset.gamePrompt ?? '',
        gameStorySettings: preset.gameStorySettings ?? '',
        sectionOrder: JSON.stringify(preset.sectionOrder ?? sections.map((section) => section.id)),
        groupOrder: JSON.stringify(preset.groupOrder ?? groups.map((group) => group.id)),
        variableGroups: typeof preset.variableGroups === 'string' ? preset.variableGroups : JSON.stringify(preset.variableGroups ?? []),
        variableValues: JSON.stringify(preset.variableValues ?? {}),
        wrapFormat: preset.wrapFormat ?? 'xml',
        scopedRegexMode: preset.scopedRegexMode ?? 'disabled',
        defaultChoices: JSON.stringify(preset.defaultChoices ?? {}),
        isDefault: stringifyBool(Boolean(preset.isDefault)),
        author: preset.author ?? '',
      },
      sections: sections.map((section) => ({
        ...(section.extra ?? {}),
        id: section.id,
        presetId: preset.id,
        identifier: section.identifier,
        name: section.name,
        content: section.content,
        role: section.role,
        enabled: stringifyBool(section.enabled),
        isMarker: stringifyBool(section.isMarker),
        groupId: section.groupId,
        markerConfig: section.markerConfig,
        injectionPosition: section.injectionPosition,
        injectionDepth: section.injectionDepth,
        injectionOrder: section.injectionOrder,
        wrapInXml: stringifyBool(section.wrapInXml),
        xmlTagName: section.xmlTagName,
        forbidOverrides: stringifyBool(section.forbidOverrides),
        skipWrap: stringifyBool(section.skipWrap),
      })),
      groups: groups.map((group) => ({
        ...(group.extra ?? {}),
        id: group.id,
        presetId: preset.id,
        name: group.name,
        parentGroupId: group.parentGroupId,
        order: group.order,
        enabled: stringifyBool(group.enabled),
      })),
      choiceBlocks: choiceBlocks.map((block) => ({
        ...(block.extra ?? {}),
        id: block.id,
        presetId: preset.id,
        variableName: block.variableName,
        question: block.question,
        options: JSON.stringify(block.options),
        multiSelect: stringifyBool(block.multiSelect),
        separator: block.separator,
        randomPick: stringifyBool(block.randomPick),
        displayMode: block.displayMode,
        optionSort: block.optionSort,
        sortOrder: block.sortOrder,
      })),
    },
  }
}

export function substitutePresetVariables(text: string, values: Record<string, string>): string {
  return text.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, name: string) => values[name] ?? '')
}

export function resolvePresetChoices(preset: ChatPreset, selected: Record<string, string> = {}): Record<string, string> {
  const values: Record<string, string> = { ...(preset.defaultChoices ?? {}), ...(preset.variableValues ?? {}), ...selected }
  for (const block of preset.choiceBlocks ?? []) {
    if (values[block.variableName]) continue
    if (block.randomPick && block.options.length) {
      values[block.variableName] = block.options[Math.floor(Math.random() * block.options.length)].value
    } else if (block.options[0]) {
      values[block.variableName] = block.options[0].value
    }
  }
  return values
}

function wrapSection(section: PresetSection, body: string, format: WrapFormat, groupName?: string): string {
  if (section.skipWrap || format === 'none') return body
  const tag = xmlTag(section.xmlTagName || section.name)
  if (format === 'markdown') {
    const heading = groupName ? `## ${groupName} · ${section.name}` : `## ${section.name}`
    return `${heading}\n${body}`
  }
  const inner = `<${tag}>\n${body}\n</${tag}>`
  if (groupName) {
    const groupTag = xmlTag(groupName)
    return `<${groupTag}>\n${inner}\n</${groupTag}>`
  }
  return inner
}

export function orderedSections(preset: ChatPreset): PresetSection[] {
  const sections = preset.sections ?? []
  const order = preset.sectionOrder?.length ? preset.sectionOrder : sections.map((section) => section.id)
  const byId = new Map(sections.map((section) => [section.id, section]))
  const listed = order.map((id) => byId.get(id)).filter((section): section is PresetSection => Boolean(section))
  const missing = sections.filter((section) => !order.includes(section.id))
  return [...listed, ...missing]
}

export function assembleRoleplayPrompt(preset: ChatPreset, choices: Record<string, string> = {}): string {
  const values = resolvePresetChoices(preset, choices)
  const groups = new Map((preset.groups ?? []).map((group) => [group.id, group]))
  const format = preset.wrapFormat ?? 'xml'
  return orderedSections(preset)
    .filter((section) => section.enabled && !section.isMarker)
    .map((section) => {
      const group = section.groupId ? groups.get(section.groupId) : undefined
      if (group && !group.enabled) return ''
      const body = substitutePresetVariables(section.content, values)
      return wrapSection(section, body, format, group?.name)
    })
    .filter(Boolean)
    .join('\n\n')
}

export function assemblePresetPrompt(options: {
  preset: ChatPreset
  playMode?: ChatPlayMode
  choices?: Record<string, string>
  storySettings?: string
}): string {
  const playMode = options.playMode ?? 'roleplay'
  const values = resolvePresetChoices(options.preset, options.choices)
  if (playMode === 'conversation') {
    return substitutePresetVariables(options.preset.conversationPrompt || options.preset.systemPrompt || assembleRoleplayPrompt(options.preset, values), values)
  }
  if (playMode === 'game') {
    const game = substitutePresetVariables(options.preset.gamePrompt || assembleRoleplayPrompt(options.preset, values), values)
    if (options.preset.gameStorySettings && options.storySettings) {
      return `${game}\n\n${options.storySettings}`
    }
    return game
  }
  return assembleRoleplayPrompt(options.preset, values)
}

export function enabledStaticTokenCount(preset: ChatPreset): number {
  return tokenCount(assembleRoleplayPrompt(preset, preset.defaultChoices ?? {}))
}

export function createDefaultVesperaPreset(): ChatPreset {
  const id = 'vespera-default-preset'
  const groupId = 'vespera-group-lore'
  const sections: PresetSection[] = [
    { id: 'sec-role', presetId: id, identifier: 'section_role', name: 'Role', content: 'You are {{role}}.', role: 'system', enabled: true, isMarker: false, groupId: null, markerConfig: null, injectionPosition: 'ordered', injectionDepth: 0, injectionOrder: 0, wrapInXml: true, xmlTagName: 'role', forbidOverrides: false, skipWrap: false },
    { id: 'sec-guidelines', presetId: id, identifier: 'section_guidelines', name: 'Guidelines', content: '{{guidelines}}', role: 'system', enabled: true, isMarker: false, groupId: null, markerConfig: null, injectionPosition: 'ordered', injectionDepth: 0, injectionOrder: 1, wrapInXml: true, xmlTagName: 'guidelines', forbidOverrides: false, skipWrap: false },
    { id: 'sec-narration', presetId: id, identifier: 'section_narration', name: 'Narration', content: 'Narration style: {{narration}}. Point of view: {{pov}}. Tense: {{tense}}. Length: {{length}}. Language: {{language}}.', role: 'system', enabled: true, isMarker: false, groupId: null, markerConfig: null, injectionPosition: 'ordered', injectionDepth: 0, injectionOrder: 2, wrapInXml: true, xmlTagName: 'narration', forbidOverrides: false, skipWrap: false },
    { id: 'sec-lore', presetId: id, identifier: 'section_lore', name: 'World lore', content: 'Honor the active world, Story Bible, and stacked lorebooks. Never invent dice totals.', role: 'system', enabled: true, isMarker: false, groupId, markerConfig: null, injectionPosition: 'ordered', injectionDepth: 0, injectionOrder: 3, wrapInXml: true, xmlTagName: 'lore', forbidOverrides: false, skipWrap: false },
    { id: 'sec-history', presetId: id, identifier: 'section_history', name: 'Chat history', content: '', role: 'system', enabled: true, isMarker: true, groupId: null, markerConfig: { kind: 'history' }, injectionPosition: 'ordered', injectionDepth: 0, injectionOrder: 4, wrapInXml: false, xmlTagName: '', forbidOverrides: false, skipWrap: true },
  ]
  const choice = (variableName: string, question: string, options: Array<[string, string]>, sortOrder: number): PresetChoiceBlock => ({
    id: `choice-${variableName}`,
    presetId: id,
    variableName,
    question,
    options: options.map(([label, value], index) => ({ id: `${variableName}-${index + 1}`, label, value })),
    multiSelect: false,
    separator: ', ',
    randomPick: false,
    displayMode: 'buttons',
    optionSort: 'manual',
    sortOrder,
  })
  return {
    id,
    name: 'Vespera Default Preset',
    scope: 'global',
    sourceFormat: 'marinara',
    temperature: 0.85,
    topP: 0.95,
    maxTokens: 900,
    contextBudget: 8000,
    systemPrompt: '',
    toggles: {},
    dropdowns: {},
    prompts: [],
    raw: {},
    author: 'Vespera Quill',
    description: 'Built-in Vespera Quill preset with sections, groups, variables, and three chat modes.',
    imagePath: null,
    conversationPrompt: 'You are {{role}} in a focused conversation. {{guidelines}} Reply in {{language}} with a {{length}} response.',
    gamePrompt: 'You are {{role}} running a tabletop scene. {{guidelines}} Track honest dice and never fabricate totals.',
    gameStorySettings: 'Bring story settings to games that use this preset',
    wrapFormat: 'xml',
    scopedRegexMode: 'disabled',
    defaultChoices: {
      role: 'the Vespera Quill story engine',
      guidelines: 'Stay in the active scene, keep prose immersive, and wait for honest dice.',
      narration: 'cinematic',
      pov: 'third person',
      tense: 'past',
      length: 'medium',
      language: 'English',
    },
    isDefault: true,
    sections,
    groups: [{ id: groupId, presetId: id, name: 'Lore', parentGroupId: null, order: 100, enabled: true }],
    choiceBlocks: [
      choice('role', 'Choose what you want the model to be.', [['Story engine', 'the Vespera Quill story engine'], ['Game Master', 'a fair tabletop Game Master'], ['Narrator', 'a cinematic narrator']], 100),
      choice('guidelines', 'Choose the house guidelines.', [['Immersive', 'Stay in the active scene, keep prose immersive, and wait for honest dice.'], ['Rules-aware', 'Be rules-aware, transparent about checks, and never invent totals.']], 200),
      choice('narration', 'Choose narration flavor.', [['Cinematic', 'cinematic'], ['Gritty', 'gritty'], ['Whimsical', 'whimsical']], 300),
      choice('pov', 'Choose point of view.', [['Third person', 'third person'], ['First person', 'first person'], ['Second person', 'second person']], 400),
      choice('tense', 'Choose tense.', [['Past', 'past'], ['Present', 'present']], 500),
      choice('length', 'Choose reply length.', [['Short', 'short'], ['Medium', 'medium'], ['Long', 'long']], 600),
      choice('language', 'Choose language.', [['English', 'English'], ['Spanish', 'Spanish'], ['Japanese', 'Japanese']], 700),
    ],
    sectionOrder: sections.map((section) => section.id),
    groupOrder: [groupId],
    variableGroups: [],
    variableValues: {},
    overrideGeneration: false,
  }
}

export function createBlankSection(presetId: string, index: number): PresetSection {
  return {
    id: crypto.randomUUID(),
    presetId,
    identifier: `section_${index + 1}`,
    name: `Section ${index + 1}`,
    content: '',
    role: 'system',
    enabled: true,
    isMarker: false,
    groupId: null,
    markerConfig: null,
    injectionPosition: 'ordered',
    injectionDepth: 0,
    injectionOrder: index,
    wrapInXml: true,
    xmlTagName: '',
    forbidOverrides: false,
    skipWrap: false,
  }
}

export function createBlankChoice(presetId: string, index: number): PresetChoiceBlock {
  return {
    id: crypto.randomUUID(),
    presetId,
    variableName: `variable_${index + 1}`,
    question: 'Choose a value.',
    options: [{ id: crypto.randomUUID(), label: 'Option 1', value: 'Option 1' }],
    multiSelect: false,
    separator: ', ',
    randomPick: false,
    displayMode: 'buttons',
    optionSort: 'manual',
    sortOrder: (index + 1) * 100,
  }
}

export function createBlankGroup(presetId: string, index: number): PresetGroup {
  return {
    id: crypto.randomUUID(),
    presetId,
    name: `Group ${index + 1}`,
    parentGroupId: null,
    order: (index + 1) * 100,
    enabled: true,
  }
}
