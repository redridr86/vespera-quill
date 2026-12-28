export type ViewMode = 'novel' | 'visual' | 'messenger'
export type ChatPlayMode = 'roleplay' | 'conversation' | 'game'
export type WrapFormat = 'xml' | 'markdown' | 'none'
export type WebSearchProvider = 'auto' | 'duckduckgo' | 'wikipedia' | 'tavily' | 'brave' | 'searxng'
export type StudioView = 'play' | 'library'
export type LibraryTab = 'characters' | 'personas' | 'images' | 'backgrounds'
export type LeftDockTab = 'cast' | 'bible' | 'packs' | 'chats' | 'lorebooks' | 'presets'
export type RightDockTab = 'sheet' | 'combat' | 'director' | 'dials' | 'quests' | 'relationships' | 'state' | 'map' | 'summary' | 'context' | 'rolls'
export type AgentId = 'illustrator' | 'summarizer' | 'state' | 'dice' | 'quests' | 'relationships' | 'cyoa' | 'lorekeeper' | 'maps'
export type AgentRunTiming = 'every-n' | 'after-reply' | 'manual'
export type EmbeddingBackend = 'local' | 'provider'
export type CyoaUseMode = 'send' | 'insert'
export type DicePlayMode = 'auto' | 'physical'
export type PartyControlMode = 'all' | 'own' | 'per-character'
export type DmStrictnessMode = 'strict' | 'loose' | 'slider'
export type WeatherKind = 'clear' | 'rain' | 'snow' | 'fog' | 'storm' | 'wind'
export type ChatExportFormat = 'jsonl' | 'text' | 'markdown' | 'html'
export type LorebookScope = 'global' | 'world' | 'character'
export type ChatPresetScope = 'global' | 'world' | 'chat'
export type InventoryBag = 'equipment' | 'backpack' | 'party'
export type SheetRollMode = 'auto-chat' | 'local'
export type PdfSheetLayout = '2014' | 'deloaf-2' | 'deloaf-3'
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
export type IllustratorAspectRatio = 'landscape' | 'portrait' | 'square'
export type IllustratorCardFace = 'off' | 'full' | 'public'
export type IllustratorLorebookPosition = 'off' | 'before' | 'after'
export type IllustratorTrackerMode = 'off' | 'all' | 'pick'
export type IllustratorTrigger = 'auto' | 'manual'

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
  weight?: number
  bag?: InventoryBag
  attuned?: boolean
}

export interface AvatarPosition {
  x: number
  y: number
}

export interface CardColors {
  primary: string
  secondary: string
  accent: string
  nameColor?: string
  dialogueColor?: string
  messageBoxColor?: string
  textColor?: string
}

export interface CardExtensionBag {
  extensions?: Record<string, unknown>
  spriteCatalog?: unknown
  importMetadata?: unknown
  chub?: unknown
  marinaraEnvelope?: unknown
  rawFields?: Record<string, unknown>
  creatorNotes?: string
  postHistoryInstructions?: string
  publicFace?: string
  world?: string
  fav?: boolean
  wardrobe?: unknown
  cardFieldAlternatives?: unknown
  depthPrompt?: unknown
  versioningEnabled?: boolean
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

export interface SheetSenses {
  darkvision: number
  blindsight: number
  tremorsense: number
  truesight: number
  passivePerception?: number
}

export interface DeathSaves {
  successes: number
  failures: number
}

export interface SheetCurrency {
  cp: number
  sp: number
  ep: number
  gp: number
  pp: number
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
  senses?: SheetSenses
  deathSaves?: DeathSaves
  languages?: string[]
  currency?: SheetCurrency
  attunement?: [string, string, string]
  inspiration?: boolean
  exhaustion?: number
  hitDice?: string
  customVisual?: string
  parchment?: boolean
  rollMode?: SheetRollMode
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
  avatarPosition?: AvatarPosition
  inScene: boolean
  relationship?: number
  gameStats?: GameStats
  creator?: string
  talkativeness?: number
  otherNames?: string[]
  summary?: string
  colors?: CardColors
  voice?: string
  playerSetup?: string
  conversation?: string
  alternativeFields?: Array<{ id: string; label: string; value: string }>
  cardVersion?: string
  images?: string[]
  creatorNotes?: string
  postHistoryInstructions?: string
  publicFace?: string
  world?: string
  fav?: boolean
  wardrobe?: unknown
  cardFieldAlternatives?: unknown
  depthPrompt?: unknown
  versioningEnabled?: boolean
  extensions?: Record<string, unknown>
  spriteCatalog?: unknown
  importMetadata?: unknown
  chub?: unknown
  marinaraEnvelope?: unknown
  rawFields?: Record<string, unknown>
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
  avatarPosition?: AvatarPosition
  gameStats: GameStats
  creator?: string
  talkativeness?: number
  otherNames?: string[]
  summary?: string
  colors?: CardColors
  voice?: string
  playerSetup?: string
  conversation?: string
  scenario?: string
  alternativeFields?: Array<{ id: string; label: string; value: string }>
  cardVersion?: string
  images?: string[]
  backstory?: string
  creatorNotes?: string
  postHistoryInstructions?: string
  publicFace?: string
  world?: string
  fav?: boolean
  wardrobe?: unknown
  cardFieldAlternatives?: unknown
  depthPrompt?: unknown
  versioningEnabled?: boolean
  extensions?: Record<string, unknown>
  spriteCatalog?: unknown
  importMetadata?: unknown
  chub?: unknown
  marinaraEnvelope?: unknown
  rawFields?: Record<string, unknown>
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

export interface WebSearchSettings {
  provider: WebSearchProvider
  tavilyKey: string
  braveKey: string
  searxngUrl: string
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

export interface ChatSwipe {
  id: string
  content: string
  createdAt: number
  imageUrl?: string
  imageId?: string
  imagePrompt?: string
  imageNegative?: string
}

export interface ChatSearchHit {
  title: string
  snippet: string
  url: string
  source: string
  domain?: string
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
  imageNegative?: string
  swipes?: ChatSwipe[]
  activeSwipeIndex?: number
  searchSources?: ChatSearchHit[]
  searchQuery?: string
  greeting?: boolean
  hiddenSwipeIds?: string[]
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
  chatPresetId?: string
  playMode?: ChatPlayMode
  presetChoices?: Record<string, string>
  webSearchEnabled?: boolean
  lorebookIds?: string[]
  lorebookSetIds?: string[]
  greetingIndex?: number
  lorebookRuntime?: Record<string, LorebookEntryRuntime>
  illustrator?: ChatIllustratorOverrides
  illustratorRuntime?: IllustratorRuntime
  chatSummary?: string
  authorNotes?: string
  folderId?: string | null
  parentChatId?: string | null
  branchFromMessageId?: string | null
  agents?: ChatAgents
  textConnectorId?: string
  textModel?: string
  quests?: QuestEntry[]
  relationships?: RelationshipEntry[]
  sceneState?: SceneState
  cyoaChoices?: CyoaChoice[]
  cyoaEditing?: boolean
  diceHistory?: DiceRoll[]
  partyControl?: PartyControlMode
  controlledCharacterIds?: string[]
  dmStrictness?: DmStrictnessMode
  dmSlider?: number
  backgroundId?: string
  weather?: WeatherKind
  lastActiveLore?: ActiveLoreHit[]
  messagesSinceSummary?: number
  agentRuntime?: Partial<Record<AgentId, { messagesSinceRun: number }>>
  pendingLoreDrafts?: LoreDraft[]
  pendingMapPins?: MapPinDraft[]
  pendingDiceCheck?: PendingDiceCheck | null
  lastEmbeddingBackend?: string
  lastEmbeddingModel?: string
  lastAgentNotice?: string
  createdAt: number
  updatedAt: number
}

export interface IllustratorPromptOption {
  id: string
  name: string
  description: string
  promptTemplate: string
  builtIn?: boolean
}

export interface IllustratorContextSources {
  chatHistory: boolean
  characters: IllustratorCardFace
  persona: IllustratorCardFace
  lorebook: IllustratorLorebookPosition
  chatSummary: boolean
  authorNotes: boolean
  tracker: IllustratorTrackerMode
}

export interface IllustratorSettings {
  enabled: boolean
  runInterval: number
  videoRunInterval: number
  writerConnectorId: string
  writerModel: string
  imageConnectorId: string
  imageModel: string
  positiveTags: string
  negativeTags: string
  sendAvatarReferences: boolean
  attachAppearance: boolean
  contextSize: number
  maxOutputTokens: number
  contextSources: IllustratorContextSources
  generateBackgrounds: boolean
  styleProfile: string
  imagesPerGeneration: number
  illustrationWidth: number
  illustrationHeight: number
  /**
   * When true (default), illustrations use the image connection's Settings size.
   * When false, illustrationWidth/illustrationHeight are used as an override.
   */
  useConnectionImageSize: boolean
  reviewPrompts: boolean
  reasonToasts: boolean
  defaultTemplateId: string
  promptTemplates: IllustratorPromptOption[]
}

export interface ChatIllustratorOverrides {
  enabled?: boolean
  runInterval?: number
  writerConnectorId?: string
  writerModel?: string
  imageConnectorId?: string
  imageModel?: string
  promptTemplateId?: string
  sendAvatarReferences?: boolean
  attachAppearance?: boolean
  generateBackgrounds?: boolean
  styleProfile?: string
  imagesPerGeneration?: number
}

export interface IllustratorRuntime {
  messagesSinceImage: number
  lastLocation?: string
}

export interface IllustratorReviewDraft {
  messageId: string
  prompt: string
  negativePrompt: string
  style: string
  aspectRatio: IllustratorAspectRatio
  width: number
  height: number
  reason: string
  characters: string[]
  trigger: IllustratorTrigger
  generateBackground: boolean
}

export interface LorebookEntryRuntime {
  stickyCount: number
  cooldownRemaining: number
  delayRemaining: number
  activations: number
}

export interface LorebookFolder {
  id: string
  name: string
  enabled: boolean
  parentFolderId: string | null
  order: number
}

export interface LorebookSet {
  id: string
  name: string
  lorebookIds: string[]
}

export type LorebookFilterMode = 'any' | 'include' | 'exclude'
export type LorebookPosition = 'before_char' | 'after_char' | 'at_depth' | 'outlet'

export interface LorebookEntry {
  id: string
  keys: string[]
  secondaryKeys: string[]
  content: string
  comment: string
  enabled: boolean
  constant: boolean
  selective: boolean
  selectiveLogic: number
  insertionOrder: number
  position: string
  depth: number
  role: string
  probability: number
  useProbability: boolean
  excludeRecursion: boolean
  preventRecursion: boolean
  delayUntilRecursion: boolean
  scanDepth: number | null
  caseSensitive: boolean | null
  matchWholeWords: boolean | null
  group: string
  groupWeight?: number
  sticky?: number | null
  cooldown?: number | null
  delay?: number | null
  ephemeral?: number | null
  folderId?: string | null
  locked?: boolean
  useRegex?: boolean
  outletName?: string
  characterFilterMode?: LorebookFilterMode
  characterFilterIds?: string[]
  characterTagFilterMode?: LorebookFilterMode
  characterTagFilters?: string[]
  tags?: string[]
  raw?: Record<string, unknown>
}

export interface Lorebook {
  id: string
  name: string
  description: string
  enabled: boolean
  scanDepth: number
  tokenBudget: number
  recursiveScanning: boolean
  entries: LorebookEntry[]
  sourceFormat: 'marinara' | 'sillytavern' | 'ccv2' | 'ccv3' | 'vespera'
  raw?: Record<string, unknown>
  category?: 'world' | 'character' | 'npc' | 'spellbook' | 'uncategorized'
  entryLimit?: number
  maxRecursionDepth?: number
  isGlobal?: boolean
  characterIds?: string[]
  personaIds?: string[]
  chatIds?: string[]
  folders?: LorebookFolder[]
  tags?: string[]
  semanticSearch?: boolean
}

export interface LorebookBinding {
  id: string
  lorebookId: string
  scope: LorebookScope
  worldId?: string
  characterId?: string
  priority: number
  enabled: boolean
}

export interface PresetSection {
  id: string
  presetId: string
  identifier: string
  name: string
  content: string
  role: string
  enabled: boolean
  isMarker: boolean
  groupId: string | null
  markerConfig: unknown
  injectionPosition: string
  injectionDepth: number
  injectionOrder: number
  wrapInXml: boolean
  xmlTagName: string
  forbidOverrides: boolean
  skipWrap: boolean
  extra?: Record<string, unknown>
}

export interface PresetGroup {
  id: string
  presetId: string
  name: string
  parentGroupId: string | null
  order: number
  enabled: boolean
  extra?: Record<string, unknown>
}

export interface PresetChoiceOption {
  id: string
  label: string
  value: string
}

export interface PresetChoiceBlock {
  id: string
  presetId: string
  variableName: string
  question: string
  options: PresetChoiceOption[]
  multiSelect: boolean
  separator: string
  randomPick: boolean
  displayMode: string
  optionSort: string
  sortOrder: number
  extra?: Record<string, unknown>
}

export interface ChatPreset {
  id: string
  name: string
  scope: ChatPresetScope
  worldId?: string
  chatId?: string
  sourceFormat: 'vespera' | 'sillytavern' | 'marinara' | 'openai'
  temperature: number
  topP: number
  maxTokens: number
  contextBudget: number
  systemPrompt: string
  toggles: Record<string, boolean>
  dropdowns: Record<string, string>
  prompts: Array<{ id: string; name: string; enabled: boolean; role: string; content: string }>
  raw: Record<string, unknown>
  author?: string
  description?: string
  imagePath?: string | null
  conversationPrompt?: string
  gamePrompt?: string
  gameStorySettings?: string
  wrapFormat?: WrapFormat
  scopedRegexMode?: string
  defaultChoices?: Record<string, string>
  isDefault?: boolean
  sections?: PresetSection[]
  groups?: PresetGroup[]
  choiceBlocks?: PresetChoiceBlock[]
  sectionOrder?: string[]
  groupOrder?: string[]
  variableGroups?: unknown
  variableValues?: Record<string, string>
  overrideGeneration?: boolean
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
  leftTab: LeftDockTab
  rightTab: RightDockTab
}

export interface LayoutPreset {
  id: string
  name: string
  viewMode: ViewMode
  theme: ThemeId
  layout: LayoutState
}

export interface ChatAgents {
  illustrator: boolean
  summarizer: boolean
  state: boolean
  dice: boolean
  quests: boolean
  relationships: boolean
  cyoa: boolean
  lorekeeper: boolean
  maps: boolean
}

export interface QuestEntry {
  id: string
  title: string
  status: 'active' | 'complete' | 'failed'
  notes: string
  objectives?: string[]
}

export interface RelationshipEntry {
  id: string
  fromName: string
  toName: string
  label: string
  score: number
  notes?: string
  locked?: boolean
}

export interface SceneState {
  location: string
  time: string
  weather: WeatherKind
  inventory: string
  notes: string
  present?: string[]
}

export interface LoreDraft {
  id: string
  action: 'create' | 'update'
  bookId: string
  entryId?: string
  keys: string[]
  content: string
  comment: string
}

export interface AgentRuntimeSettings {
  timing: AgentRunTiming
  every: number
  contextMessages: number
  modelOverride: string
  maxTokens: number
}

export interface MapPinDraft {
  id: string
  name: string
  notes: string
  x: number
  y: number
}

export interface PendingDiceCheck {
  id: string
  expression: string
  reason: string
  check: string
  dc?: number
  modifier: number
  skill?: string
}

export type AgentProgressStatus = 'queued' | 'running' | 'done' | 'failed' | 'skipped'

export interface CyoaChoice {
  id: string
  label: string
  text: string
}

export interface ActiveLoreHit {
  bookId: string
  bookName: string
  entryId: string
  title: string
  source: 'constant' | 'keyword' | 'sticky' | 'recursive' | 'semantic'
  matchedKeys: string[]
  score?: number
}

export interface ChatFolder {
  id: string
  name: string
  parentId: string | null
  characterId?: string
  order: number
}

export interface BackgroundAsset {
  id: string
  name: string
  url: string
  place: string
  tags: string[]
  source: 'upload' | 'generated'
  prompt?: string
  negative?: string
  createdAt: number
}

export interface MapPin {
  id: string
  name: string
  x: number
  y: number
  notes: string
}

export interface WorldMapRecord {
  worldId: string
  imageUrl: string
  prompt?: string
  pins: MapPin[]
}

export interface AppSettings {
  openBrowserOnStart: boolean
  cyoaChoiceCount: number
  cyoaUseMode: CyoaUseMode
  summarizeEvery: number
  diceSounds: boolean
  dicePlayMode: DicePlayMode
  weatherEnabled: boolean
  weatherIntensity: number
  starredModels: string[]
  agentSettings: Partial<Record<AgentId, AgentRuntimeSettings>>
  embeddingBackend: EmbeddingBackend
  embeddingModel: string
  semanticThreshold: number
  agentConcurrency: number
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
  conditionDurations?: Record<string, number>
  initiativeRolled?: boolean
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
  lorebooks: Lorebook[]
  lorebookBindings: LorebookBinding[]
  lorebookSets: LorebookSet[]
  editingLorebookId?: string | null
  chatPresets: ChatPreset[]
  activeChatPresetId: string
  messages: ChatMessage[]
  chats: ChatSession[]
  activeChatId: string
  homebrew: HomebrewEntry[]
  srdOverrides: SrdOverride[]
  compendiumArt: Record<string, CompendiumArtRecord>
  compendiumDockOpen: boolean
  compendiumDockWidth: number
  compendiumSearch: CompendiumSearchSettings
  webSearch: WebSearchSettings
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
  illustrator: IllustratorSettings
  sheetDockOpen: boolean
  sheetDockWidth: number
  sheetFullView: boolean
  sheetOwnerId: string
  chatSettingsOpen?: boolean
  appSettings: AppSettings
  chatFolders: ChatFolder[]
  backgrounds: BackgroundAsset[]
  worldMaps: Record<string, WorldMapRecord>
}

export interface CreateChatInput {
  title: string
  mode: ViewMode
  premise: string
  personaId: string
  characterIds: string[]
  ruleset: RulesetId
  playMode?: ChatPlayMode
  chatPresetId?: string
  presetChoices?: Record<string, string>
  webSearchEnabled?: boolean
  greetingIndex?: number
  lorebookIds?: string[]
  lorebookSetIds?: string[]
  agents?: ChatAgents
  textConnectorId?: string
  textModel?: string
  partyControl?: PartyControlMode
  dmStrictness?: DmStrictnessMode
  dmSlider?: number
}
