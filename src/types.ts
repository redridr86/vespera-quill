export type ViewMode = 'novel' | 'visual' | 'messenger'
export type StudioView = 'play' | 'library'
export type LibraryTab = 'characters' | 'personas' | 'images'
export type ThemeId = 'midnight' | 'parchment' | 'cyber' | 'velvet'
export type RulesetId = 'story-light' | 'dnd-5.2.1' | 'dnd-5.1' | 'custom'
export type CardKind = 'character' | 'lore' | 'timeline' | 'quest'
export type CardState = 'pinned' | 'smart' | 'archived'
export type GmStyleId = 'cinematic' | 'gritty' | 'tabletop' | 'bard'
export type ContentBoundary = 'safe' | 'standard' | 'mature' | 'unfiltered'
export type ConnectorKind = 'text' | 'image' | 'video'
export type GameIconMode = 'avatar' | 'custom' | 'initials'
export type RpgTreeId = 'auto' | 'blade' | 'guard' | 'scout' | 'marksman' | 'channeler' | 'hexer' | 'mender' | 'herald'
export type SheetRulesetId = 'dnd-5.2.1' | 'dnd-5.1'
export type SrdCollection =
  | 'rules'
  | 'species'
  | 'classes'
  | 'subclasses'
  | 'backgrounds'
  | 'feats'
  | 'spells'
  | 'equipment'
  | 'magicItems'
  | 'monsters'
  | 'conditions'
  | 'glossary'
export type TransparentBackgrounds = 'automatic' | 'off' | 'always'
export type CardEditorTab = 'profile' | 'game-stats' | 'sheets'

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

export interface TrackerField {
  id: string
  key: string
  value: string
}

export interface GameStats {
  enabled: boolean
  iconMode: GameIconMode
  customIcon?: string
  trackerFields: TrackerField[]
  tree: RpgTreeId
  strongIn: string[]
  weakIn: string[]
  startingSheets: Partial<Record<SheetRulesetId, FiveESheet>>
}

export interface AttackAction {
  id: string
  name: string
  bonus: number
  damage: string
  damageType: string
  notes?: string
}

export interface SheetSpell {
  id: string
  name: string
  level: number
  prepared?: boolean
  notes?: string
}

export interface FiveESheet {
  id: string
  ownerId: string
  ownerKind: 'character' | 'persona'
  ruleset: SheetRulesetId
  name: string
  species: string
  className: string
  subclass: string
  background: string
  alignment: string
  level: number
  abilities: AbilityScores
  proficiency: number
  saveProficiencies: Array<keyof AbilityScores>
  skillProficiencies: string[]
  ac: number
  hp: number
  maxHp: number
  tempHp: number
  initiative: number
  speed: number
  attacks: AttackAction[]
  spells: SheetSpell[]
  spellSlots: SpellSlots[]
  features: string[]
  inventory: InventoryItem[]
  gold: number
  conditions: string[]
  trackerFields: TrackerField[]
  notes: string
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
  alternateGreetings?: string[]
  exampleDialogue: string
  systemPrompt: string
  tags: string[]
  loreIds?: string[]
  outfits?: string[]
  avatarHue: number
  portrait?: string
  inScene: boolean
  relationship?: number
  gameStats?: GameStats
  creator?: string
  talkativeness?: number
  otherNames?: string[]
  summary?: string
  colors?: { primary: string; secondary: string; accent: string }
  voice?: string
  playerSetup?: string
  conversation?: string
  alternativeFields?: Array<{ id: string; label: string; value: string }>
  cardVersion?: string
  images?: string[]
}

export interface Persona {
  id: string
  name: string
  title: string
  tags: string[]
  description: string
  personality: string
  appearance: string
  greeting: string
  alternateGreetings: string[]
  exampleDialogue: string
  systemPrompt: string
  loreIds: string[]
  outfits: string[]
  portrait?: string
  avatarHue: number
  gameStats: GameStats
  creator?: string
  talkativeness?: number
  otherNames?: string[]
  summary?: string
  colors?: { primary: string; secondary: string; accent: string }
  voice?: string
  playerSetup?: string
  conversation?: string
  scenario?: string
  alternativeFields?: Array<{ id: string; label: string; value: string }>
  cardVersion?: string
  images?: string[]
}

export interface CompendiumArtImage {
  id: string
  url: string
  prompt: string
  createdAt: number
}

export interface CompendiumArtRecord {
  key: string
  coverId?: string
  thumbnailId?: string
  images: CompendiumArtImage[]
  preferPreinstalled?: boolean
}

export type SearchEngineId = 'google' | 'duckduckgo' | 'bing' | 'brave' | 'kagi' | 'custom'

export interface CompendiumSearchSettings {
  engine: SearchEngineId
  customUrl: string
  lilWebhookUrl: string
  lilUseTextConnector: boolean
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
  imageUrl?: string
  imageId?: string
  imagePrompt?: string
}

export interface ChatSession {
  id: string
  title: string
  mode: ViewMode
  premise: string
  personaId: string
  characterIds: string[]
  ruleset: RulesetId
  messages: ChatMessage[]
  sheets: Record<string, FiveESheet>
  trackerByOwner: Record<string, TrackerField[]>
  sceneTitle: string
  sceneBackdrop: string
  portraitUrl?: string
  createdAt: number
  updatedAt: number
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

export interface ImageGenSettings {
  usedFor: string[]
  seed: number
  styleProfile: string
  useDanbooru: boolean
  steps: number
  promptGuidance: number
  guidanceRescale: number
  ucPreset: string
  promptPrefix: string
  negativePrefix: string
  sampler: string
  noiseSchedule: string
  transparentBackgrounds: TransparentBackgrounds
  promptingInstructions: string
  customParameters: string
  chooseResolutionFromCharacterCount: boolean
  backgroundDataset: boolean
  characterReferencesWithoutArtStyle: boolean
  stylePlate?: string
  styleStrength: number
  styleFidelity: number
  referencePicturesPerImage: number | null
  favoriteModels: string[]
  width: number
  height: number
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
  name?: string
  image?: ImageGenSettings
}

export interface LayoutState {
  leftWidth: number
  rightWidth: number
  leftCollapsed: boolean
  rightCollapsed: boolean
  leftTab: 'cast' | 'bible' | 'packs' | 'chats'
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

export interface SrdOverride {
  collection: SrdCollection
  id: string
  data: Record<string, unknown>
  custom?: boolean
  deleted?: boolean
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
  personas: Persona[]
  cards: StoryCard[]
  messages: ChatMessage[]
  chats: ChatSession[]
  activeChatId: string
  homebrew: HomebrewEntry[]
  srdOverrides: SrdOverride[]
  compendiumArt: Record<string, CompendiumArtRecord>
  compendiumDockOpen: boolean
  compendiumDockWidth: number
  compendiumSearch: CompendiumSearchSettings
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
  selectedSheetOwnerId: string
  studioView: StudioView
  libraryTab: LibraryTab
  sceneTitle: string
  sceneBackdrop: string
  demoMode: boolean
}

export interface CreateChatInput {
  title: string
  mode: ViewMode
  premise: string
  personaId: string
  characterIds: string[]
  ruleset: RulesetId
}
