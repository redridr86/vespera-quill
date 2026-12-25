export type ViewMode = 'novel' | 'visual-novel' | 'messenger'
export type ThemeId = 'vespera-midnight' | 'parchment-chronicle' | 'cyber-neon' | 'velvet-dusk'
export type RulesetId = 'story-light' | 'dnd-5.2.1' | 'custom'
export type BibleCardType = 'character' | 'lore' | 'timeline' | 'quest'
export type BibleCardState = 'pinned' | 'smart' | 'archived'
export type ContentBoundary = 'safe' | 'standard' | 'mature' | 'unfiltered'
export type GmStyleId = 'cinematic' | 'gritty' | 'classic' | 'whimsical'
export type LeftTab = 'cast' | 'bible' | 'packs'
export type RightTab = 'sheet' | 'combat' | 'director' | 'dials'
export type ConnectorKind = 'text' | 'image' | 'video'
export type HomebrewKind = 'species' | 'class' | 'spell' | 'item' | 'monster'

export interface AbilityScores {
  str: number
  dex: number
  con: number
  int: number
  wis: number
  cha: number
}

export interface InventoryItem {
  id: string
  name: string
  qty: number
  notes: string
  equipped?: boolean
}

export interface SpellSlots {
  level: number
  max: number
  used: number
}

export interface Character {
  id: string
  name: string
  title: string
  role: 'player' | 'ally' | 'rival' | 'npc' | 'enemy'
  species: string
  className: string
  subclass?: string
  background?: string
  level: number
  hp: number
  maxHp: number
  tempHp: number
  ac: number
  initiativeBonus: number
  proficiency: number
  abilities: AbilityScores
  spellSlots: SpellSlots[]
  conditions: string[]
  inventory: InventoryItem[]
  personality: string
  appearance: string
  backstory: string
  description: string
  scenario: string
  firstMessage: string
  exampleDialogue: string
  systemPrompt: string
  tags: string[]
  avatarHue: number
  portraitUrl?: string
  activeInScene: boolean
  relationship?: number
  source?: string
}

export interface SecretFact {
  id: string
  text: string
  knownBy: string[]
}

export interface BibleCard {
  id: string
  type: BibleCardType
  title: string
  body: string
  keywords: string[]
  state: BibleCardState
  secrets: SecretFact[]
  characterId?: string
}

export interface DiceRollResult {
  id: string
  expression: string
  dice: { sides: number; value: number; kept: boolean }[]
  modifier: number
  total: number
  advantage?: 'advantage' | 'disadvantage'
  critical: boolean
  fumble: boolean
  label?: string
  actor?: string
  vs?: number
  success?: boolean
  timestamp: number
}

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant' | 'system' | 'ooc' | 'narrator'
  speakerId?: string
  speakerName: string
  content: string
  timestamp: number
  roll?: DiceRollResult
  modeHint?: ViewMode
}

export interface Combatant {
  id: string
  characterId?: string
  name: string
  initiative: number
  hp: number
  maxHp: number
  ac: number
  isEnemy: boolean
  conditions: string[]
}

export interface CombatState {
  active: boolean
  round: number
  turnIndex: number
  order: Combatant[]
  oocWhisper: boolean
}

export interface AiDials {
  pacing: number
  proseRichness: number
  gmStrictness: number
  drama: number
  contentBoundary: ContentBoundary
  replyLength: number
  narrationVsDialogue: number
}

export interface PowerUserSettings {
  temperature: number
  topP: number
  maxTokens: number
  contextBudget: number
  systemPromptOverride: string
}

export interface ConnectorConfig {
  id: string
  kind: ConnectorKind
  name: string
  enabled: boolean
  baseUrl: string
  apiKey: string
  model: string
  local: boolean
}

export interface DualModelRouting {
  creativeConnectorId: string
  memoryConnectorId: string
}

export interface LayoutState {
  leftWidth: number
  rightWidth: number
  leftCollapsed: boolean
  rightCollapsed: boolean
  leftTab: LeftTab
  rightTab: RightTab
}

export interface LayoutPreset {
  id: string
  name: string
  viewMode: ViewMode
  theme: ThemeId
  layout: LayoutState
}

export interface HomebrewEntry {
  id: string
  kind: HomebrewKind
  name: string
  summary: string
  body: string
}

export interface WorldPack {
  format: 'vespera-quill-world-pack'
  version: 1
  id: string
  name: string
  description: string
  ruleset: RulesetId
  characters: Character[]
  bible: BibleCard[]
  homebrew: HomebrewEntry[]
}

export interface World {
  id: string
  name: string
  tagline: string
  ruleset: RulesetId
  gmStyle: GmStyleId
  sceneTitle: string
  sceneSubtitle: string
  location: string
  backdrop: string
  characters: Character[]
  bible: BibleCard[]
  messages: ChatMessage[]
  combat: CombatState
  homebrew: HomebrewEntry[]
  dials: AiDials
  personaId?: string
}

export interface Campaign {
  id: string
  worldId: string
  name: string
  status: 'active' | 'paused' | 'completed'
}

export interface Persona {
  id: string
  name: string
  description: string
  personality: string
  appearance: string
  backstory: string
}

export interface ImportPreview {
  sourceName: string
  format: 'marinara' | 'v2' | 'v3' | 'persona' | 'json' | 'unknown'
  kind: 'character' | 'persona'
  mapped: Partial<Character> & { persona?: Partial<Persona> }
  extras: Record<string, string>
  warnings: string[]
  avatarDataUrl?: string
  loreEntries: { title: string; body: string; keywords: string[] }[]
}

export interface SearchHit {
  title: string
  url: string
  snippet: string
}

export const DEFAULT_DIALS: AiDials = {
  pacing: 50,
  proseRichness: 70,
  gmStrictness: 55,
  drama: 60,
  contentBoundary: 'standard',
  replyLength: 55,
  narrationVsDialogue: 45,
}

export const DEFAULT_POWER: PowerUserSettings = {
  temperature: 0.85,
  topP: 0.95,
  maxTokens: 900,
  contextBudget: 8192,
  systemPromptOverride: '',
}

export const DEFAULT_LAYOUT: LayoutState = {
  leftWidth: 280,
  rightWidth: 320,
  leftCollapsed: false,
  rightCollapsed: false,
  leftTab: 'cast',
  rightTab: 'sheet',
}
