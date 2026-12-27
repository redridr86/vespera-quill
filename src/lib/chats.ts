import type {
  Character,
  ChatMessage,
  ChatSession,
  CreateChatInput,
  FiveESheet,
  Persona,
  RulesetId,
  SheetRulesetId,
  TrackerField,
} from '../types'
import { copyTrackerFields, ensureGameStats } from './gameStats'
import { sheetFromCharacter, sheetFromPersona } from './sheets'
import { seedCharacterGreeting } from './greetings'

export function sheetRulesetFor(ruleset: RulesetId): SheetRulesetId | null {
  if (ruleset === 'dnd-5.1') return 'dnd-5.1'
  if (ruleset === 'dnd-5.2.1') return 'dnd-5.2.1'
  return null
}

export function createChatSession(options: {
  input: CreateChatInput
  characters: Character[]
  personas: Persona[]
  now?: number
}): ChatSession {
  const now = options.now ?? Date.now()
  const persona = options.personas.find((item) => item.id === options.input.personaId) ?? options.personas[0]
  const cast = options.characters.filter((character) => options.input.characterIds.includes(character.id))
  const sheetRuleset = sheetRulesetFor(options.input.ruleset)
  const sheets: Record<string, FiveESheet> = {}
  const trackerByOwner: Record<string, TrackerField[]> = {}

  if (persona) {
    const stats = ensureGameStats(persona.gameStats)
    trackerByOwner[persona.id] = copyTrackerFields(stats.trackerFields)
    if (sheetRuleset) sheets[persona.id] = sheetFromPersona(persona, sheetRuleset)
  }

  for (const character of cast) {
    const stats = ensureGameStats(character.gameStats)
    trackerByOwner[character.id] = copyTrackerFields(stats.trackerFields)
    if (sheetRuleset) sheets[character.id] = sheetFromCharacter(character, sheetRuleset)
  }

  const messages: ChatMessage[] = []
  const premise = options.input.premise.trim()
  if (premise) {
    messages.push({
      id: crypto.randomUUID(),
      role: 'assistant',
      speakerName: 'Narrator',
      content: premise,
      createdAt: now,
      modeHint: options.input.mode,
    })
  } else {
    const opener = cast[0]
    const greeting = opener
      ? seedCharacterGreeting({
        character: opener,
        persona: persona ?? null,
        greetingIndex: options.input.greetingIndex,
        now,
        modeHint: options.input.mode,
      })
      : null
    if (greeting) messages.push(greeting)
  }

  return {
    id: crypto.randomUUID(),
    title: options.input.title.trim() || defaultTitle(options.input.mode),
    mode: options.input.mode,
    premise,
    personaId: persona?.id ?? options.input.personaId,
    characterIds: cast.map((character) => character.id),
    ruleset: options.input.ruleset,
    messages,
    sheets,
    trackerByOwner,
    sceneTitle: options.input.title.trim() || defaultTitle(options.input.mode),
    sceneBackdrop: options.input.mode === 'visual' ? 'stage' : '',
    playMode: options.input.playMode ?? 'roleplay',
    chatPresetId: options.input.chatPresetId,
    presetChoices: options.input.presetChoices,
    webSearchEnabled: Boolean(options.input.webSearchEnabled),
    lorebookIds: options.input.lorebookIds ?? [],
    lorebookSetIds: options.input.lorebookSetIds ?? [],
    greetingIndex: options.input.greetingIndex ?? 0,
    agents: options.input.agents,
    textConnectorId: options.input.textConnectorId,
    textModel: options.input.textModel,
    partyControl: options.input.partyControl ?? 'all',
    dmStrictness: options.input.dmStrictness ?? 'slider',
    dmSlider: options.input.dmSlider ?? 60,
    quests: [],
    relationships: [],
    cyoaChoices: [],
    diceHistory: [],
    createdAt: now,
    updatedAt: now,
  }
}

export function defaultTitle(mode: CreateChatInput['mode']): string {
  if (mode === 'visual') return 'New Visual Novel'
  if (mode === 'messenger') return 'New Messenger Chat'
  return 'New Novel'
}

export function chatModeLabel(mode: CreateChatInput['mode']): string {
  if (mode === 'visual') return 'Visual Novel'
  if (mode === 'messenger') return 'Messenger'
  return 'Novel'
}

export function ensureChatSheets(chat: ChatSession, characters: Character[], personas: Persona[]): ChatSession {
  const sheetRuleset = sheetRulesetFor(chat.ruleset)
  if (!sheetRuleset) return chat
  const sheets = { ...chat.sheets }
  const trackerByOwner = { ...chat.trackerByOwner }
  const persona = personas.find((item) => item.id === chat.personaId)
  if (persona && !sheets[persona.id]) {
    sheets[persona.id] = sheetFromPersona(persona, sheetRuleset)
    trackerByOwner[persona.id] = trackerByOwner[persona.id] ?? copyTrackerFields(ensureGameStats(persona.gameStats).trackerFields)
  }
  for (const id of chat.characterIds) {
    const character = characters.find((item) => item.id === id)
    if (!character || sheets[id]) continue
    sheets[id] = sheetFromCharacter(character, sheetRuleset)
    trackerByOwner[id] = trackerByOwner[id] ?? copyTrackerFields(ensureGameStats(character.gameStats).trackerFields)
  }
  return { ...chat, sheets, trackerByOwner }
}
