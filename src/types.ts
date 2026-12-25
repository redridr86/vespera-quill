export type ViewMode = 'novel' | 'visual' | 'messenger'
export type StudioView = 'play' | 'library'
export type LibraryTab = 'characters' | 'personas' | 'images'
export type ThemeId = 'midnight' | 'parchment' | 'cyber' | 'velvet'
export type RulesetId = 'story-light' | 'dnd-5.2.1' | 'custom'
export type CardKind = 'character' | 'lore' | 'timeline' | 'quest'
export type CardState = 'pinned' | 'smart' | 'archived'
export type GmStyleId = 'cinematic' | 'gritty' | 'tabletop' | 'bard'
export type ContentBoundary = 'safe' | 'standard' | 'mature' | 'unfiltered'
export type ConnectorKind = 'text' | 'image' | 'video'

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
  notes?: string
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
  speed: number
  proficiency: number
  abilities: AbilityScores
  spellSlots: SpellSlots[]
  conditions: string[]
  inventory: InventoryItem[]
  abilitiesNotes: string[]
  personality: string
  description: string
  backstory: string
  appearance: string
  scenario: string
  greeting: string
  exampleDialogue: string
  systemPrompt: string
  tags: string[]
  avatarHue: number
  portrait?: string
  inScene: boolean
  relationship?: number
}

export interface SecretFact {
  id: string
  text: string
  knownBy: string[]
}

export interface StoryCard {
  id: string
  kind: CardKind
  title: string
  body: string
  keywords: string[]
  state: CardState
  secrets: SecretFact[]
  knownBy: string[]
}

export interface World {
  id: string
  name: string
  tagline: string
  ruleset: RulesetId
  gmStyle: GmStyleId
  contentBoundary: ContentBoundary
}

export interface Campaign {
  id: string
  worldId: string
  name: string
  status: 'active' | 'paused' | 'completed'
  chapter: string
  act: string
}

export interface DiceRoll {
  expression: string
  rolls: { sides: number; value: number; kept: boolean }[]
  modifier: number
  total: number
  mode: 'normal' | 'advantage' | 'disadvantage'
  natural?: number
  critical: boolean
  fumble: boolean
  detail: string
  label?: string
  vsAc?: number
  hit?: boolean
  damage?: number
  damageType?: string
}

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant' | 'system' | 'gm'
  speakerId?: string
  speakerName: string
  content: string
  createdAt: number
  roll?: DiceRoll
  ooc?: boolean
  modeHint?: ViewMode
}

export interface AiDials {
  pacing: number
  prose: number
  gmStrictness: number
  drama: number
  replyLength: number
  narrationVsDialogue: number
  contentBoundary: ContentBoundary
}

export interface PowerUserSettings {
  temperature: number
  topP: number
  maxTokens: number
  contextBudget: number
  systemOverride: string
}

export interface ConnectorConfig {
  id: string
  kind: ConnectorKind
  provider: string
  label: string
  baseUrl: string
  apiKey: string
  model: string
  enabled: boolean
}

export interface LayoutState {
  leftWidth: number
  rightWidth: number
  leftCollapsed: boolean
  rightCollapsed: boolean
  leftTab: 'cast' | 'bible' | 'packs'
  rightTab: 'sheet' | 'combat' | 'director' | 'dials'
}

export interface LayoutPreset {
  id: string
  name: string
  viewMode: ViewMode
  theme: ThemeId
  layout: LayoutState
}

export interface Combatant {
  id: string
  characterId?: string
  name: string
  initiative: number
  hp: number
  maxHp: number
  ac: number
  enemy: boolean
  conditions: string[]
}

export interface CombatState {
  active: boolean
  round: number
  turnIndex: number
  order: Combatant[]
  oocWhisper: boolean
}

export interface HomebrewEntry {
  id: string
  kind: 'species' | 'class' | 'spell' | 'item' | 'monster'
  name: string
  body: string
  worldId: string
}

export interface WorldPack {
  format: 'vespera-quill-pack'
  version: 1
  name: string
  description: string
  ruleset: RulesetId
  world: World
  characters: Character[]
  cards: StoryCard[]
  homebrew: HomebrewEntry[]
}

export interface AppSnapshot {
  worlds: World[]
  campaigns: Campaign[]
  activeWorldId: string
  activeCampaignId: string
  characters: Character[]
  cards: StoryCard[]
  messages: ChatMessage[]
  homebrew: HomebrewEntry[]
  viewMode: ViewMode
  theme: ThemeId
  layout: LayoutState
  presets: LayoutPreset[]
  dials: AiDials
  powerUser: PowerUserSettings
  connectors: ConnectorConfig[]
  combat: CombatState
  activeSpeakerId: string | null
  autoDirector: boolean
  personaName: string
  activePersonaId: string
  studioView: StudioView
  libraryTab: LibraryTab
  sceneTitle: string
  sceneBackdrop: string
  demoMode: boolean
}
