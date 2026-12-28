import { create } from 'zustand'
import type {
  AppSnapshot,
  Character,
  ChatMessage,
  ChatPlayMode,
  ChatPreset,
  ChatSession,
  WebSearchSettings,
  ConnectorConfig,
  CreateChatInput,
  FiveESheet,
  HomebrewEntry,
  LayoutPreset,
  Lorebook,
  LorebookBinding,
  Persona,
  SrdCollection,
  StoryCard,
  ThemeId,
  TrackerField,
  ViewMode,
  WorldPack,
  IllustratorSettings,
  ChatIllustratorOverrides,
  IllustratorReviewDraft,
  AppSettings,
  BackgroundAsset,
  ChatAgents,
  CyoaChoice,
  DiceRoll,
  DmStrictnessMode,
  PartyControlMode,
  RightDockTab,
  AgentProgressStatus,
} from './types'
import { createSampleSnapshot } from './data/sample'
import { loadSnapshot, saveSnapshot } from './lib/storage'
import { assemblePrompt } from './lib/prompt'
import { completeChat } from './lib/ai'
import { demoReply } from './lib/demoAi'
import { findDiceExpressions, rollAttack, rollDice } from './lib/dice'
import { cardToCharacter, cardToPersona, loreToCards, type ParsedCard } from './lib/cards'
import { bindLorebook, createLorebook, reimportEmptyLorebooks, reimportLorebook } from './lib/lorebooks'
import { libraryRecordToCharacter, libraryRecordToPersona } from './lib/libraryCards'
import { applyPresetToPowerUser, createChatPreset, parseChatPresetJson, resolveActivePreset } from './lib/chatPresets'
import { detectSearchIntent, extractSearchQuery, parseSlashSearch, runChatSearch, searchContextBlock, DEFAULT_WEB_SEARCH } from './lib/chatSearch'
import { addSwipe, attachImageToActiveSwipe, copyImageToSwipe, migrateChatMessages, setActiveSwipe } from './lib/swipeImages'
import { resolvePresetChoices } from './lib/marinaraPreset'
import { connectorCanLeaveDemo, liveTextError, shouldUseDemoResponder } from './lib/demoMode'
import { extractKeywords } from './lib/memory'
import { listLibrary, saveLibraryItem } from './lib/libraryApi'
import { migrateSnapshot, defaultPersona } from './lib/migrate'
import { createChatSession, ensureChatSheets } from './lib/chats'
import { refreshChatGreetingMessages } from './lib/greetings'
import { ensureGameStats } from './lib/gameStats'
import { cloneSheet, sheetFromCharacter, sheetFromPersona, syncCharacterFromSheet } from './lib/sheets'
import {
  addConditionToSheet,
  addFeatureToSheet,
  addInventoryToSheet,
  addSpellToSheet,
  applyBackgroundToSheet,
  applyClassToSheet,
  applySpeciesToSheet,
  applySubclassToSheet,
} from './lib/sheets'
import {
  deleteCustomSrdEntry,
  duplicateSrdEntry,
  editSrdEntry,
  getSrdEntry,
  resetSrdEntry,
  type SrdCatalogEntry,
} from './lib/srdCatalog'
import { assembleImagePrompt, generateImage, promptFromMessage, saveGeneratedImage } from './lib/imageGen'
import { ensureImageSettings } from './lib/imageSettings'
import { ensureIllustratorSettings, resolveIllustratorSettings } from './lib/illustrator/defaults'
import { nextMessagesSinceImage, shouldRunAutomaticIllustration } from './lib/illustrator/interval'
import { runIllustratorWriter } from './lib/illustrator/pipeline'
import { ensureAppSettings, ensureChatAgents, persistLauncherSettings } from './lib/appSettings'
import { hideOrDeleteSwipe } from './lib/swipeDelete'
import { branchChatFromMessage } from './lib/chatBranch'
import { createChatFolder, ensureCharacterFolders, folderForCharacter, moveChatToFolder } from './lib/chatFolders'
import { activeLoreHits, chatAgents, defaultSceneState } from './lib/agentsRuntime'
import { runPostReplyAgents } from './lib/postReplyAgents'
import { runCyoaChoices } from './lib/agentRunners'
import { resolveAgentConnector } from './lib/agentComplete'
import { agentSettingsOf } from './lib/agentConfig'
import { scoreLoreEntries } from './lib/embeddings'
import { emptyLorebookEntry } from './lib/lorebooks'
import { activateLorebooks } from './lib/lorebookActivate'
import { createBackground, matchBackground } from './lib/backgrounds'
import { addMapPin, discoverPlace, emptyWorldMap } from './lib/worldMaps'
import { enterCombatant, physicalRollFromEntry, tickConditionDurations } from './lib/playCombat'
import { mockIllustration } from './lib/imageGen'
import { buildPendingDiceCheck, refereeRollMessage } from './lib/diceReferee'
import type { PostReplyAgentId } from './lib/postReplyAgents'

export type ModalId =
  | 'connectors'
  | 'import'
  | 'packs'
  | 'homebrew'
  | 'compendium'
  | 'settings'
  | 'search'
  | 'power'
  | 'new-chat'
  | 'card'
  | 'image'
  | 'chat-settings'
  | 'gallery'
  | 'illustrator-review'

interface ImageDraft {
  source: 'composer' | 'message' | 'backdrop' | 'portrait' | 'test'
  messageId?: string
  prompt: string
  negative: string
}

interface UiState {
  modal: null | ModalId
  composer: string
  busy: boolean
  imageBusy: boolean
  importQueue: ParsedCard[]
  toast: string | null
  editingCard: null | { kind: 'character' | 'persona'; id: string }
  pendingNewChat: null | { characterIds: string[]; personaId?: string; title?: string }
  imageDraft: ImageDraft | null
  illustratorReview: IllustratorReviewDraft | null
  selectedConnectorId: string
  imageWidth: number
  imageHeight: number
  compendiumFullView: boolean
  agentProgress: Partial<Record<PostReplyAgentId, AgentProgressStatus>>
}

type Store = AppSnapshot &
  UiState & {
    hydrated: boolean
    hydrate: () => Promise<void>
    persist: () => Promise<void>
    setStudioView: (view: AppSnapshot['studioView']) => void
    setLibraryTab: (tab: AppSnapshot['libraryTab']) => void
    setActivePersona: (id: string, name: string) => void
    setViewMode: (mode: ViewMode) => void
    setTheme: (theme: ThemeId) => void
    setModal: (modal: UiState['modal']) => void
    setComposer: (value: string) => void
    toggleDock: (side: 'left' | 'right') => void
    setDockWidth: (side: 'left' | 'right', width: number) => void
    setLeftTab: (tab: AppSnapshot['layout']['leftTab']) => void
    setRightTab: (tab: RightDockTab) => void
    cueSpeaker: (id: string | null) => void
    setAutoDirector: (value: boolean) => void
    updateCharacter: (id: string, patch: Partial<Character>) => void
    updatePersona: (id: string, patch: Partial<Persona>) => void
    upsertPersona: (persona: Persona) => void
    updateCard: (id: string, patch: Partial<StoryCard>) => void
    addCard: (card: StoryCard) => void
    sendMessage: (text?: string, options?: { silent?: boolean }) => Promise<void>
    continueStory: () => Promise<void>
    rollExpression: (expression: string, label?: string) => void
    attackTarget: () => void
    toggleCombat: () => void
    nextTurn: () => void
    setOoc: (value: boolean) => void
    applyImportedCards: (cards: ParsedCard[]) => void
    setImportQueue: (cards: ParsedCard[]) => void
    updateConnector: (id: string, patch: Partial<ConnectorConfig>) => void
    savePreset: (name: string) => void
    applyPreset: (id: string) => void
    importPresetJson: (raw: string) => void
    exportActivePack: () => WorldPack
    importPack: (pack: WorldPack) => void
    addHomebrew: (entry: HomebrewEntry) => void
    setToast: (toast: string | null) => void
    resetSample: () => void
    createChat: (input: CreateChatInput) => void
    switchChat: (id: string) => void
    renameChat: (id: string, title: string) => void
    deleteChat: (id: string) => void
    setSelectedSheetOwner: (id: string) => void
    updateSheet: (ownerId: string, patch: Partial<FiveESheet>) => void
    updateChatTracker: (ownerId: string, fields: TrackerField[]) => void
    openCardEditor: (kind: 'character' | 'persona', id: string) => void
    saveStartingSheet: (kind: 'character' | 'persona', id: string, ruleset: 'dnd-5.2.1' | 'dnd-5.1', sheet: FiveESheet) => void
    saveSrdOverride: (collection: SrdCollection, id: string, data: Record<string, unknown>, custom?: boolean) => void
    resetSrd: (collection: SrdCollection, id: string) => void
    duplicateSrd: (entry: SrdCatalogEntry) => SrdCatalogEntry
    deleteSrd: (collection: SrdCollection, id: string) => void
    applySrdToSheet: (entry: SrdCatalogEntry, ownerId?: string) => void
    addMonsterToCombat: (entry: SrdCatalogEntry) => void
    openImageDraft: (draft: ImageDraft) => void
    generateDraftImage: () => Promise<void>
    setSceneImage: (kind: 'backdrop' | 'portrait', url: string) => void
    setSelectedConnectorId: (id: string) => void
    activeChat: () => ChatSession | undefined
    setCompendiumDock: (open: boolean) => void
    setCompendiumDockWidth: (width: number) => void
    saveCompendiumArt: (key: string, image: { id: string; url: string; prompt: string; createdAt: number }) => void
    setCompendiumCover: (key: string, imageId: string) => void
    preferPreinstalledCompendiumArt: (key: string) => void
    setImageSize: (width: number, height: number) => void
    setCompendiumFullView: (open: boolean) => void
    setCompendiumSearch: (patch: Partial<AppSnapshot['compendiumSearch']>) => void
    setWebSearch: (patch: Partial<WebSearchSettings>) => void
    setChatPlayMode: (mode: ChatPlayMode) => void
    setChatPresetChoices: (choices: Record<string, string>) => void
    setChatWebSearch: (enabled: boolean) => void
    setIllustrator: (settings: IllustratorSettings) => void
    setChatIllustrator: (overrides: ChatIllustratorOverrides) => void
    runIllustrator: (options?: { trigger?: 'auto' | 'manual'; messageId?: string }) => Promise<void>
    setIllustratorReview: (draft: IllustratorReviewDraft | null) => void
    confirmIllustratorReview: () => Promise<void>
    cancelIllustratorReview: () => void
    swipeMessage: (messageId: string, direction: -1 | 1) => void
    createMessageSwipe: (messageId: string) => Promise<void>
    copySwipeImage: (messageId: string, toIndex: number) => void
    runManualSearch: (query?: string) => Promise<void>
    setDemoMode: (demoMode: boolean) => void
    upsertLorebook: (book: Lorebook) => void
    deleteLorebook: (id: string) => void
    setLorebookBindings: (bindings: LorebookBinding[]) => void
    setLorebookSets: (sets: AppSnapshot['lorebookSets']) => void
    openLorebookEditor: (id: string | null) => void
    reimportLorebookById: (id: string) => void
    setMessageSwipe: (messageId: string, index: number) => void
    upsertChatPreset: (preset: ChatPreset) => void
    deleteChatPreset: (id: string) => void
    applyChatPreset: (id: string) => void
    importChatPresetJson: (raw: string) => void
    setSheetDock: (open: boolean) => void
    setSheetDockWidth: (width: number) => void
    setSheetFullView: (open: boolean) => void
    openCompendiumEntry: (collection: SrdCollection, id: string) => void
    compendiumFocus: { collection: SrdCollection; id: string } | null
    trayRoll: DiceRoll | null
    setAppSettings: (patch: Partial<AppSettings>) => void
    deleteMessageSwipe: (messageId: string) => void
    updateActiveChat: (patch: Partial<ChatSession>) => void
    setChatModel: (connectorId: string, model: string) => void
    toggleStarredModel: (model: string) => void
    createFolder: (name: string) => void
    moveChat: (chatId: string, folderId: string | null) => void
    branchFromMessage: (messageId: string) => void
    pickCyoaChoice: (choiceId: string) => Promise<void>
    rerollCyoa: () => Promise<void>
    guidedCyoa: (guide: string) => Promise<void>
    setCyoaEditing: (editing: boolean) => void
    updateCyoaChoice: (choiceId: string, patch: Partial<CyoaChoice>) => void
    summarizeNow: () => Promise<void>
    runAgentNow: (agentId: PostReplyAgentId) => Promise<void>
    approveLoreDraft: (draftId: string) => void
    rejectLoreDraft: (draftId: string) => void
    approveMapPin: (draftId: string) => void
    rejectMapPin: (draftId: string) => void
    rollPendingDiceCheck: () => Promise<void>
    dismissPendingDiceCheck: () => void
    addBackground: (asset: Omit<BackgroundAsset, 'id' | 'createdAt'> & { id?: string }) => void
    generateBackground: (place: string) => Promise<void>
    generateWorldMap: () => Promise<void>
    addWorldPin: (name: string, notes?: string) => void
    clearTray: () => void
    submitPhysicalRoll: (expression: string, typed: string, label?: string) => void
    setChatAgents: (agents: ChatAgents) => void
    setPartyControl: (mode: PartyControlMode) => void
    setDmStrictness: (mode: DmStrictnessMode, slider?: number) => void
  }

function snapshotOf(state: Store): AppSnapshot {
  const {
    worlds, campaigns, activeWorldId, activeCampaignId, characters, personas, cards, messages, chats, activeChatId,
    homebrew, srdOverrides, compendiumArt, compendiumDockOpen, compendiumDockWidth, compendiumSearch, viewMode, theme, layout, presets, dials, powerUser, connectors, combat, activeSpeakerId,
    autoDirector, personaName, activePersonaId, selectedSheetOwnerId, studioView, libraryTab, sceneTitle, sceneBackdrop, demoMode, illustrator,
    lorebooks, lorebookBindings, lorebookSets, editingLorebookId, chatPresets, activeChatPresetId, sheetDockOpen, sheetDockWidth, sheetFullView, sheetOwnerId, webSearch,
    appSettings, chatFolders, backgrounds, worldMaps,
  } = state
  return {
    worlds, campaigns, activeWorldId, activeCampaignId, characters, personas, cards, messages, chats, activeChatId,
    homebrew, srdOverrides, compendiumArt, compendiumDockOpen, compendiumDockWidth, compendiumSearch, viewMode, theme, layout, presets, dials, powerUser, connectors, combat, activeSpeakerId,
    autoDirector, personaName, activePersonaId, selectedSheetOwnerId, studioView, libraryTab, sceneTitle, sceneBackdrop, demoMode, illustrator,
    lorebooks, lorebookBindings, lorebookSets, editingLorebookId, chatPresets, activeChatPresetId, sheetDockOpen, sheetDockWidth, sheetFullView, sheetOwnerId, webSearch,
    appSettings, chatFolders, backgrounds, worldMaps,
  }
}

function currentChat(state: Store): ChatSession {
  return state.chats.find((chat) => chat.id === state.activeChatId) ?? state.chats[0]
}

function withChat(state: Store, chat: ChatSession): Partial<Store> {
  const chats = state.chats.map((item) => (item.id === chat.id ? chat : item))
  return {
    chats,
    messages: chat.id === state.activeChatId ? chat.messages : state.messages,
    sceneTitle: chat.id === state.activeChatId ? chat.sceneTitle : state.sceneTitle,
    sceneBackdrop: chat.id === state.activeChatId ? (chat.portraitUrl || chat.sceneBackdrop) : state.sceneBackdrop,
    viewMode: chat.id === state.activeChatId ? chat.mode : state.viewMode,
  }
}

function nextSpeaker(state: Store): Character | null {
  const chat = currentChat(state)
  const cast = state.characters.filter((character) => chat.characterIds.includes(character.id) || character.inScene)
  if (state.activeSpeakerId) {
    return cast.find((c) => c.id === state.activeSpeakerId) ?? state.characters.find((c) => c.id === state.activeSpeakerId) ?? null
  }
  if (!state.autoDirector) return cast.find((c) => c.inScene) ?? cast[0] ?? null
  const scene = cast.filter((c) => c.role !== 'player')
  if (!scene.length) return cast[0] ?? null
  const last = [...state.messages].reverse().find((m) => m.speakerId)
  const index = Math.max(0, scene.findIndex((c) => c.id === last?.speakerId))
  return scene[(index + 1) % scene.length]
}

let persistTimer: number | undefined

export const useAppStore = create<Store>((set, get) => ({
  ...createSampleSnapshot(),
  hydrated: false,
  modal: null,
  composer: '',
  busy: false,
  imageBusy: false,
  importQueue: [],
  toast: null,
  editingCard: null,
  pendingNewChat: null,
  imageDraft: null,
  illustratorReview: null,
  selectedConnectorId: 'image-primary',
  imageWidth: 832,
  imageHeight: 1216,
  compendiumFullView: false,
  compendiumFocus: null,
  trayRoll: null,
  agentProgress: {},

  hydrate: async () => {
    const saved = await loadSnapshot()
    const migrated = migrateSnapshot(saved)
    set({
      ...migrated,
      illustrator: ensureIllustratorSettings(migrated.illustrator),
      lorebooks: reimportEmptyLorebooks(migrated.lorebooks),
      appSettings: ensureAppSettings(migrated.appSettings),
      chatFolders: ensureCharacterFolders(migrated.chatFolders ?? [], migrated.characters),
      hydrated: true,
    })
    void persistLauncherSettings(ensureAppSettings(migrated.appSettings))
    document.documentElement.dataset.theme = get().theme
    try {
      await applyEnvConnection()
      await seedLibraryFromCast()
      await mergeLibraryIntoStore()
      refreshStoredGreetingChats()
    } catch (error) {
      const { reportError } = await import('./lib/errorReport')
      reportError({
        source: 'library',
        message: error instanceof Error ? error.message : 'Library seed failed',
        stack: error instanceof Error ? error.stack : undefined,
      })
    }
  },

  persist: async () => {
    await saveSnapshot(snapshotOf(get()))
  },

  activeChat: () => currentChat(get()),

  setStudioView: (studioView) => {
    const layout = studioView === 'library' && get().layout.leftTab === 'presets'
      ? { ...get().layout, leftTab: 'chats' as const }
      : get().layout
    set({ studioView, layout })
    void get().persist()
  },
  setLibraryTab: (libraryTab) => {
    set({ libraryTab, studioView: 'library' })
    void get().persist()
  },
  setActivePersona: (activePersonaId, personaName) => {
    set({ activePersonaId, personaName, selectedSheetOwnerId: activePersonaId })
    void get().persist()
  },
  setViewMode: (mode) => {
    const chat = { ...currentChat(get()), mode, updatedAt: Date.now() }
    set({ ...withChat(get(), chat), viewMode: mode, studioView: 'play' })
    void get().persist()
  },
  setTheme: (theme) => {
    document.documentElement.dataset.theme = theme
    set({ theme })
    void get().persist()
  },
  setModal: (modal) => set({ modal }),
  setComposer: (composer) => set({ composer }),
  toggleDock: (side) => {
    const layout = { ...get().layout }
    if (side === 'left') layout.leftCollapsed = !layout.leftCollapsed
    else layout.rightCollapsed = !layout.rightCollapsed
    set({ layout })
    void get().persist()
  },
  setDockWidth: (side, width) => {
    const layout = { ...get().layout }
    if (side === 'left') layout.leftWidth = Math.min(760, Math.max(220, width))
    else layout.rightWidth = Math.min(440, Math.max(240, width))
    set({ layout })
  },
  setLeftTab: (leftTab) => set({ layout: { ...get().layout, leftTab }, studioView: leftTab === 'presets' ? 'play' : get().studioView }),
  setRightTab: (rightTab) => set({ layout: { ...get().layout, rightTab } }),
  cueSpeaker: (id) => set({ activeSpeakerId: id, autoDirector: id ? false : get().autoDirector, selectedSheetOwnerId: id ?? get().selectedSheetOwnerId }),
  setAutoDirector: (autoDirector) => set({ autoDirector, activeSpeakerId: autoDirector ? get().activeSpeakerId : get().activeSpeakerId }),
  updateCharacter: (id, patch) => {
    const characters = get().characters.map((c) => (c.id === id ? { ...c, ...patch, gameStats: ensureGameStats(patch.gameStats ?? c.gameStats) } : c))
    set({ characters })
    const updated = characters.find((c) => c.id === id)
    if (updated) void saveLibraryItem('characters', { id: updated.id, name: updated.name, meta: { ...updated } })
    if (patch.greeting != null || patch.alternateGreetings != null) refreshStoredGreetingChats()
    void get().persist()
  },
  updatePersona: (id, patch) => {
    const personas = get().personas.map((persona) => (persona.id === id ? { ...persona, ...patch, gameStats: ensureGameStats(patch.gameStats ?? persona.gameStats) } : persona))
    const active = personas.find((persona) => persona.id === get().activePersonaId)
    set({ personas, personaName: active?.name ?? get().personaName })
    const updated = personas.find((persona) => persona.id === id)
    if (updated) void saveLibraryItem('personas', { id: updated.id, name: updated.name, meta: { ...updated } })
    void get().persist()
  },
  upsertPersona: (persona) => {
    const exists = get().personas.some((item) => item.id === persona.id)
    const personas = exists ? get().personas.map((item) => (item.id === persona.id ? persona : item)) : [persona, ...get().personas]
    set({ personas })
    void saveLibraryItem('personas', { id: persona.id, name: persona.name, meta: { ...persona } })
    void get().persist()
  },
  updateCard: (id, patch) => {
    set({ cards: get().cards.map((c) => (c.id === id ? { ...c, ...patch } : c)) })
    void get().persist()
  },
  addCard: (card) => {
    set({ cards: [card, ...get().cards] })
    void get().persist()
  },
  setToast: (toast) => {
    set({ toast })
    if (toast && /fail|error|could not|unable/i.test(toast)) {
      void import('./lib/errorReport').then(({ reportError }) => reportError({ source: 'toast', message: toast }))
    }
  },
  setImportQueue: (importQueue) => set({ importQueue }),
  setOoc: (oocWhisper) => set({ combat: { ...get().combat, oocWhisper } }),
  updateConnector: (id, patch) => {
    const connectors = get().connectors.map((c) => {
      if (c.id !== id) return c
      const next = { ...c, ...patch }
      if (next.kind === 'image') next.image = ensureImageSettings({ ...next, image: patch.image ?? next.image })
      return next
    })
    const primary = connectors.find((c) => c.id === 'text-primary')
    let demoMode = get().demoMode
    if (!primary || primary.provider === 'demo') demoMode = true
    else if (connectorCanLeaveDemo(primary) && (patch.provider || patch.baseUrl || patch.apiKey != null)) demoMode = false
    set({ connectors, demoMode })
    void get().persist()
  },
  setDemoMode: (demoMode) => {
    set({ demoMode })
    void get().persist()
  },
  setSelectedConnectorId: (selectedConnectorId) => set({ selectedConnectorId }),
  setCompendiumDock: (compendiumDockOpen) => {
    set({ compendiumDockOpen, compendiumFullView: compendiumDockOpen ? get().compendiumFullView : false })
    void get().persist()
  },
  setCompendiumFullView: (compendiumFullView) => set({ compendiumFullView }),
  setImageSize: (width, height) => set({ imageWidth: width, imageHeight: height }),
  setCompendiumDockWidth: (width) => set({ compendiumDockWidth: Math.min(920, Math.max(320, width)) }),
  saveCompendiumArt: (key, image) => {
    const current = get().compendiumArt[key] ?? { key, images: [] }
    const next = { ...current, images: [image, ...current.images], coverId: current.coverId ?? image.id, thumbnailId: current.thumbnailId ?? current.coverId ?? image.id, preferPreinstalled: false }
    set({ compendiumArt: { ...get().compendiumArt, [key]: next } })
    void get().persist()
  },
  setCompendiumCover: (key, imageId) => {
    const current = get().compendiumArt[key]
    if (!current) return
    set({ compendiumArt: { ...get().compendiumArt, [key]: { ...current, coverId: imageId, thumbnailId: imageId, preferPreinstalled: false } } })
    void get().persist()
  },
  preferPreinstalledCompendiumArt: (key) => {
    const current = get().compendiumArt[key] ?? { key, images: [] }
    set({ compendiumArt: { ...get().compendiumArt, [key]: { ...current, preferPreinstalled: true } } })
    void get().persist()
  },
  setCompendiumSearch: (patch) => {
    set({ compendiumSearch: { ...get().compendiumSearch, ...patch } })
    void get().persist()
  },
  setWebSearch: (patch) => {
    set({ webSearch: { ...DEFAULT_WEB_SEARCH, ...get().webSearch, ...patch } })
    void get().persist()
  },
  setChatPlayMode: (playMode) => {
    const chat = { ...currentChat(get()), playMode, updatedAt: Date.now() }
    set(withChat(get(), chat))
    void get().persist()
  },
  setChatPresetChoices: (presetChoices) => {
    const chat = { ...currentChat(get()), presetChoices, updatedAt: Date.now() }
    set(withChat(get(), chat))
    void get().persist()
  },
  setChatWebSearch: (webSearchEnabled) => {
    const chat = { ...currentChat(get()), webSearchEnabled, updatedAt: Date.now() }
    set(withChat(get(), chat))
    void get().persist()
  },
  setIllustrator: (illustrator) => {
    set({ illustrator: ensureIllustratorSettings(illustrator) })
    void get().persist()
  },
  setChatIllustrator: (overrides) => {
    const chat = { ...currentChat(get()), illustrator: overrides, updatedAt: Date.now() }
    set(withChat(get(), chat))
    void get().persist()
  },
  setIllustratorReview: (illustratorReview) => set({ illustratorReview }),
  cancelIllustratorReview: () => set({ illustratorReview: null, modal: null, imageBusy: false }),
  runIllustrator: async (options) => {
    const state = get()
    if (state.imageBusy) return
    const trigger = options?.trigger ?? 'manual'
    const chat = currentChat(state)
    const world = state.worlds.find((item) => item.id === state.activeWorldId) ?? state.worlds[0]
    const persona = state.personas.find((item) => item.id === chat.personaId) ?? null
    set({ imageBusy: true })
    try {
      const result = await runIllustratorWriter({
        trigger,
        demoMode: state.demoMode,
        global: state.illustrator,
        chat,
        messages: state.messages,
        characters: state.characters,
        persona,
        world,
        connectors: state.connectors,
        lorebooks: state.lorebooks,
        lorebookBindings: state.lorebookBindings,
        lorebookSets: state.lorebookSets,
        messageId: options?.messageId,
      })
      if (result.kind === 'skip') {
        const resolved = resolveIllustratorSettings(state.illustrator, chat.illustrator)
        set({ imageBusy: false, toast: trigger === 'manual' || resolved.reasonToasts ? result.reason : state.toast })
        return
      }
      if (result.settings.reviewPrompts) {
        set({ imageBusy: false, illustratorReview: result.draft, modal: 'illustrator-review' })
        return
      }
      set({ illustratorReview: result.draft })
      await get().confirmIllustratorReview()
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Illustrator failed.'
      void import('./lib/errorReport').then(({ reportError }) => reportError({
        source: 'illustrator',
        message,
        stack: error instanceof Error ? error.stack : undefined,
      }))
      set({ imageBusy: false, toast: message })
    }
  },
  confirmIllustratorReview: async () => {
    const state = get()
    const draft = state.illustratorReview
    if (!draft) return
    const chat = currentChat(state)
    const resolved = resolveIllustratorSettings(state.illustrator, chat.illustrator)
    const image = state.connectors.find((item) => item.id === (resolved.imageConnectorId || 'image-primary'))
      ?? state.connectors.find((item) => item.kind === 'image')
    if (!image) {
      set({ toast: 'Add an image connector first.', imageBusy: false })
      return
    }
    const connector = { ...image, model: resolved.imageModel || image.model }
    set({ imageBusy: true })
    try {
      const count = Math.max(1, resolved.imagesPerGeneration)
      let lastUrl = ''
      let lastId = ''
      for (let i = 0; i < count; i += 1) {
        const result = await generateImage({
          prompt: draft.prompt,
          negative: draft.negativePrompt,
          connector,
          characterCount: Math.max(1, draft.characters.length),
          width: draft.width,
          height: draft.height,
          demoMode: get().demoMode,
        })
        const saved = await saveGeneratedImage(result, draft.prompt.slice(0, 40) || 'Illustration', draft.prompt, draft.negativePrompt)
        lastUrl = result.dataUrl || saved.url
        lastId = saved.id
      }
      const messages = migrateChatMessages(get().messages).map((message) => (
        message.id === draft.messageId
          ? attachImageToActiveSwipe(message, { imageUrl: lastUrl, imageId: lastId, imagePrompt: draft.prompt, imageNegative: draft.negativePrompt })
          : message
      ))
      const runtime = { ...(chat.illustratorRuntime ?? { messagesSinceImage: 0 }), messagesSinceImage: 0 }
      let nextChat = { ...currentChat(get()), messages, illustratorRuntime: runtime, updatedAt: Date.now() }
      if (draft.generateBackground) {
        nextChat = { ...nextChat, sceneBackdrop: lastUrl }
      }
      set({ ...withChat(get(), nextChat), imageBusy: false, modal: null, illustratorReview: null, toast: draft.reason || 'Illustration attached.' })
      void get().persist()
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Image generation failed.'
      void import('./lib/errorReport').then(({ reportError }) => reportError({
        source: 'illustrator-image',
        message,
        stack: error instanceof Error ? error.stack : undefined,
      }))
      set({ imageBusy: false, toast: message })
    }
  },
  swipeMessage: (messageId, direction) => {
    const chat = currentChat(get())
    const messages = migrateChatMessages(chat.messages).map((message) => {
      if (message.id !== messageId) return message
      const next = (message.activeSwipeIndex ?? 0) + direction
      return setActiveSwipe(message, next)
    })
    set(withChat(get(), { ...chat, messages, updatedAt: Date.now() }))
    void get().persist()
  },
  setMessageSwipe: (messageId, index) => {
    const chat = currentChat(get())
    const messages = migrateChatMessages(chat.messages).map((message) => (
      message.id === messageId ? setActiveSwipe(message, index) : message
    ))
    set(withChat(get(), { ...chat, messages, updatedAt: Date.now() }))
    void get().persist()
  },
  copySwipeImage: (messageId, toIndex) => {
    const chat = currentChat(get())
    const messages = migrateChatMessages(chat.messages).map((message) => (
      message.id === messageId ? copyImageToSwipe(message, message.activeSwipeIndex ?? 0, toIndex) : message
    ))
    set(withChat(get(), { ...chat, messages, updatedAt: Date.now() }))
    void get().persist()
  },

  rollExpression: (expression, label) => {
    const settings = ensureAppSettings(get().appSettings)
    if (settings.dicePlayMode === 'physical') {
      const typed = window.prompt(`Enter physical dice results for ${expression}`, '')
      if (typed == null) return
      get().submitPhysicalRoll(expression, typed, label)
      return
    }
    const roll = rollDice(expression)
    roll.label = label
    const message: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'system',
      speakerName: 'Dice',
      content: roll.detail,
      createdAt: Date.now(),
      roll,
    }
    const chat = {
      ...currentChat(get()),
      messages: [...get().messages, message],
      diceHistory: [roll, ...(currentChat(get()).diceHistory ?? [])].slice(0, 40),
      updatedAt: Date.now(),
    }
    set({ ...withChat(get(), chat), trayRoll: roll })
    void get().persist()
  },

  attackTarget: () => {
    const state = get()
    const ownerId = state.selectedSheetOwnerId
    const sheet = currentChat(state).sheets[ownerId]
    const attacker = state.characters.find((c) => c.id === ownerId) ?? state.characters.find((c) => c.id === 'pc-garrick') ?? state.characters[0]
    const target = state.combat.order.find((c) => c.enemy) ?? { name: 'Ashen Sentinel', ac: 15 }
    const attack = sheet?.attacks[0]
    const bonus = attack?.bonus ?? attacker.proficiency + Math.floor((attacker.abilities.str - 10) / 2)
    const roll = rollAttack(bonus, target.ac)
    if (roll.hit) {
      const dmg = rollDice(roll.critical ? `2${(attack?.damage ?? '1d8').replace(/^\d+/, '')}+3` : `${attack?.damage ?? '1d8'}+3`)
      roll.damage = dmg.total
      roll.damageType = attack?.damageType ?? 'slashing'
      roll.detail = `${roll.detail} vs AC ${target.ac} — Hit! ${dmg.total} ${roll.damageType} damage`
      if (state.combat.active) {
        const order = state.combat.order.map((c) =>
          c.enemy && c.name.includes(target.name.split(' ')[0]) ? { ...c, hp: Math.max(0, c.hp - dmg.total) } : c,
        )
        set({ combat: { ...state.combat, order } })
      }
    } else {
      roll.detail = `${roll.detail} vs AC ${target.ac} — Miss`
    }
    const message: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'assistant',
      speakerName: sheet?.name ?? attacker.name,
      speakerId: attacker.id,
      content: `${sheet?.name ?? attacker.name} presses the attack against the ${target.name}.`,
      createdAt: Date.now(),
      roll,
    }
    const chat = { ...currentChat(get()), messages: [...get().messages, message], updatedAt: Date.now() }
    set(withChat(get(), chat))
    void get().persist()
  },

  toggleCombat: () => {
    const combat = { ...get().combat, active: !get().combat.active }
    set({ combat, layout: { ...get().layout, rightTab: combat.active ? 'combat' : get().layout.rightTab } })
    void get().persist()
  },

  nextTurn: () => {
    const combat = { ...get().combat }
    if (!combat.order.length) return
    const next = (combat.turnIndex + 1) % combat.order.length
    combat.turnIndex = next
    if (next === 0) {
      combat.round += 1
      Object.assign(combat, tickConditionDurations(combat))
    }
    const current = combat.order[next]
    set({ combat, activeSpeakerId: current.characterId ?? get().activeSpeakerId })
    void get().persist()
  },

  sendMessage: async (text, options) => {
    const state = get()
    const content = (text ?? state.composer).trim()
    if (!content || state.busy) return
    const silent = Boolean(options?.silent)
    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      speakerName: state.personaName,
      content,
      createdAt: Date.now(),
      ooc: state.combat.oocWhisper,
    }
    const rolls = findDiceExpressions(content).map((expr) => rollDice(expr))
    const rollMessages: ChatMessage[] = rolls.map((roll) => ({
      id: crypto.randomUUID(),
      role: 'system',
      speakerName: 'Dice',
      content: roll.detail,
      createdAt: Date.now(),
      roll,
    }))
    const pending = silent ? [...state.messages, ...rollMessages] : [...state.messages, userMessage, ...rollMessages]
    const chatPending = { ...currentChat(state), messages: pending, updatedAt: Date.now() }
    set({ ...withChat(state, chatPending), composer: silent ? state.composer : '', busy: true })

    const speaker = nextSpeaker(get())
    const world = get().worlds.find((w) => w.id === get().activeWorldId)!
    const chatNow = currentChat(get())
    const primaryBase = get().connectors.find((c) => c.id === (chatNow.textConnectorId || 'text-primary')) ?? get().connectors.find((c) => c.id === 'text-primary')
    const primary = primaryBase ? { ...primaryBase, model: chatNow.textModel || primaryBase.model } : primaryBase
    const persona = get().personas.find((item) => item.id === get().activePersonaId) ?? null
    const preset = resolveActivePreset({
      presets: get().chatPresets,
      activeChatPresetId: get().activeChatPresetId,
      chat: chatNow,
      world,
    })
    const slashQuery = parseSlashSearch(content)
    let searchHits: ChatMessage['searchSources']
    let searchQuery = ''
    let searchContext = ''
    const shouldSearch = slashQuery != null || (Boolean(chatNow.webSearchEnabled) && detectSearchIntent(content))
    if (shouldSearch) {
      searchQuery = slashQuery || extractSearchQuery(content)
      if (searchQuery) {
        try {
          const result = await runChatSearch(searchQuery, get().webSearch ?? DEFAULT_WEB_SEARCH)
          searchHits = result.hits
          searchContext = searchContextBlock(searchQuery, result.hits)
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Web search failed'
          void import('./lib/errorReport').then(({ reportError }) => reportError({ source: 'chat-search', message }))
        }
      }
    }
    let reply = ''
    try {
      if (shouldUseDemoResponder({ demoMode: get().demoMode, connector: primary })) {
        reply = demoReply({
          userText: searchContext ? `${content}\n\n${searchContext}` : content,
          speaker,
          world,
          mode: get().viewMode,
          combat: get().combat,
          lastRoll: rolls[0],
          ooc: get().combat.oocWhisper,
        })
        if (searchHits?.length) reply = `${reply}\n\nI checked ${searchHits.length} live source${searchHits.length === 1 ? '' : 's'} for “${searchQuery}”.`
        const semanticScores = await collectSemanticScores(get(), content)
        const lore = activateLorebooks({
          lorebooks: get().lorebooks,
          bindings: get().lorebookBindings,
          worldId: world.id,
          characters: get().characters.filter((character) => currentChat(get()).characterIds.includes(character.id)),
          persona,
          chat: currentChat(get()),
          messages: get().messages,
          userText: content,
          sets: get().lorebookSets,
          semanticScores,
          semanticThreshold: ensureAppSettings(get().appSettings).semanticThreshold,
        })
        set(withChat(get(), { ...currentChat(get()), lorebookRuntime: lore.runtime, lastActiveLore: activeLoreHits(lore.activated) }))
      } else {
        const blocked = liveTextError(primary)
        if (blocked) throw new Error(blocked)
        const semanticScores = await collectSemanticScores(get(), content)
        const prompt = assemblePrompt({
          world,
          speaker,
          cast: get().characters,
          cards: get().cards,
          messages: get().messages,
          dials: get().dials,
          powerUser: get().powerUser,
          combat: get().combat,
          personaName: get().personaName,
          persona,
          chat: currentChat(get()),
          userText: content,
          lorebooks: get().lorebooks,
          lorebookBindings: get().lorebookBindings,
          lorebookSets: get().lorebookSets,
          preset,
          searchContext,
          semanticScores,
          semanticThreshold: ensureAppSettings(get().appSettings).semanticThreshold,
        })
        if (prompt.lorebookRuntime) {
          const lore = activateLorebooks({
            lorebooks: get().lorebooks,
            bindings: get().lorebookBindings,
            worldId: world.id,
            characters: get().characters.filter((character) => currentChat(get()).characterIds.includes(character.id)),
            persona,
            chat: currentChat(get()),
            messages: get().messages,
            userText: content,
            sets: get().lorebookSets,
            semanticScores,
            semanticThreshold: ensureAppSettings(get().appSettings).semanticThreshold,
          })
          const chat = { ...currentChat(get()), lorebookRuntime: prompt.lorebookRuntime, lastActiveLore: activeLoreHits(lore.activated) }
          set(withChat(get(), chat))
        }
        const temperature = preset?.overrideGeneration ? preset.temperature : get().powerUser.temperature
        const topP = preset?.overrideGeneration ? preset.topP : get().powerUser.topP
        const maxTokens = preset?.overrideGeneration ? preset.maxTokens : get().powerUser.maxTokens
        reply = await completeChat({
          connector: primary!,
          system: prompt.system,
          messages: prompt.messages,
          temperature,
          topP,
          maxTokens,
        })
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Text generation failed'
      void import('./lib/errorReport').then(({ reportError }) => reportError({
        source: 'text',
        message,
        details: { provider: primary?.provider },
        stack: error instanceof Error ? error.stack : undefined,
      }))
      const errorMessage: ChatMessage = {
        id: crypto.randomUUID(),
        role: 'system',
        speakerName: 'System',
        content: message,
        createdAt: Date.now(),
      }
      const chatError = { ...currentChat(get()), messages: [...get().messages, errorMessage], updatedAt: Date.now() }
      set({ ...withChat(get(), chatError), busy: false, toast: message })
      void get().persist()
      return
    }

    const assistant: ChatMessage = {
      id: crypto.randomUUID(),
      role: get().combat.oocWhisper ? 'gm' : 'assistant',
      speakerId: speaker?.id,
      speakerName: get().combat.oocWhisper ? 'GM Whisper' : speaker?.name ?? 'Narrator',
      content: reply,
      createdAt: Date.now(),
      ooc: get().combat.oocWhisper,
      searchSources: searchHits,
      searchQuery,
      swipes: [{ id: crypto.randomUUID(), content: reply, createdAt: Date.now() }],
      activeSwipeIndex: 0,
    }

    const newCards = [...get().cards]
    if (content.length > 40) {
      newCards.unshift({
        id: crypto.randomUUID(),
        kind: 'timeline',
        title: `Beat: ${content.slice(0, 32)}`,
        body: content,
        keywords: extractKeywords(content),
        state: 'smart',
        secrets: [],
        knownBy: [],
      })
    }

    const names = [get().personaName, ...get().characters.filter((character) => currentChat(get()).characterIds.includes(character.id)).map((character) => character.name)]
    const pendingChat = {
      ...currentChat(get()),
      messages: [...get().messages, assistant],
      updatedAt: Date.now(),
    }
    set({
      ...withChat(get(), pendingChat),
      cards: newCards.slice(0, 40),
      busy: false,
      activeSpeakerId: get().autoDirector ? speaker?.id ?? null : get().activeSpeakerId,
    })
    const chatAfterReply = currentChat(get())
    const resolved = resolveIllustratorSettings(get().illustrator, chatAfterReply.illustrator)
    const added = silent ? 1 : 2
    const runtime = chatAfterReply.illustratorRuntime ?? { messagesSinceImage: 0 }
    const messagesSinceImage = nextMessagesSinceImage({ previous: runtime.messagesSinceImage, addedMessages: added, generated: false })
    set(withChat(get(), { ...chatAfterReply, illustratorRuntime: { ...runtime, messagesSinceImage }, updatedAt: Date.now() }))
    if (shouldRunAutomaticIllustration({ enabled: resolved.enabled, runInterval: resolved.runInterval, messagesSinceImage })) {
      void get().runIllustrator({ trigger: 'auto', messageId: assistant.id })
    }
    void runAgentsInBackground({
      get,
      set,
      names,
      addedMessages: added,
    })
    window.clearTimeout(persistTimer)
    persistTimer = window.setTimeout(() => void get().persist(), 200)
  },

  continueStory: async () => {
    await get().sendMessage('Continue the scene.', { silent: true })
  },

  runManualSearch: async (query) => {
    const text = (query ?? get().composer).trim()
    if (!text) {
      set({ toast: 'Type a search query first.' })
      return
    }
    await get().sendMessage(text.startsWith('/search') ? text : `/search ${text}`)
  },

  createMessageSwipe: async (messageId) => {
    const state = get()
    if (state.busy) return
    const chat = currentChat(state)
    const target = migrateChatMessages(chat.messages).find((message) => message.id === messageId)
    if (!target) return
    set({ busy: true })
    const speaker = nextSpeaker(get())
    const world = get().worlds.find((w) => w.id === get().activeWorldId)!
    const primary = get().connectors.find((c) => c.id === 'text-primary')
    const persona = get().personas.find((item) => item.id === get().activePersonaId) ?? null
    const preset = resolveActivePreset({ presets: get().chatPresets, activeChatPresetId: get().activeChatPresetId, chat, world })
    let reply = ''
    try {
      if (shouldUseDemoResponder({ demoMode: get().demoMode, connector: primary })) {
        reply = demoReply({
          userText: 'Offer another take on the last beat.',
          speaker,
          world,
          mode: get().viewMode,
          combat: get().combat,
          ooc: get().combat.oocWhisper,
        })
      } else {
        const blocked = liveTextError(primary)
        if (blocked) throw new Error(blocked)
        const prompt = assemblePrompt({
          world,
          speaker,
          cast: get().characters,
          cards: get().cards,
          messages: get().messages.filter((message) => message.id !== messageId),
          dials: get().dials,
          powerUser: get().powerUser,
          combat: get().combat,
          personaName: get().personaName,
          persona,
          chat,
          userText: 'Write another version of the previous reply.',
          lorebooks: get().lorebooks,
          lorebookBindings: get().lorebookBindings,
          lorebookSets: get().lorebookSets,
          preset,
        })
        reply = await completeChat({
          connector: primary!,
          system: prompt.system,
          messages: prompt.messages,
          temperature: get().powerUser.temperature,
          topP: get().powerUser.topP,
          maxTokens: get().powerUser.maxTokens,
        })
      }
      const messages = migrateChatMessages(currentChat(get()).messages).map((message) => (
        message.id === messageId ? addSwipe(message, reply) : message
      ))
      set({ ...withChat(get(), { ...currentChat(get()), messages, updatedAt: Date.now() }), busy: false })
      void get().persist()
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not create a new swipe'
      set({ busy: false, toast: message })
    }
  },

  applyImportedCards: (cards) => {
    const lorebooks = [...get().lorebooks]
    const lorebookBindings = [...get().lorebookBindings]
    const characters = cards.filter((card) => card.kind !== 'persona').map((card) => {
      const character = cardToCharacter(card)
      if (card.lorebook) {
        const book = { ...card.lorebook, id: crypto.randomUUID() }
        lorebooks.unshift(book)
        lorebookBindings.unshift(bindLorebook({ lorebookId: book.id, scope: 'character', characterId: character.id, priority: 80 }))
        character.loreIds = [...(character.loreIds ?? []), book.id]
      }
      return character
    })
    const personas = cards.filter((card) => card.kind === 'persona').map((card) => {
      const persona = {
        ...defaultPersona(crypto.randomUUID(), card.name),
        ...cardToPersona(card),
      }
      if (card.lorebook) {
        const book = { ...card.lorebook, id: crypto.randomUUID() }
        lorebooks.unshift(book)
        lorebookBindings.unshift(bindLorebook({ lorebookId: book.id, scope: 'character', characterId: persona.id, priority: 80 }))
        persona.loreIds = [...(persona.loreIds ?? []), book.id]
      }
      if (card.sheet) {
        persona.gameStats = {
          ...persona.gameStats,
          enabled: true,
          startingSheets: { ...persona.gameStats.startingSheets, 'dnd-5.2.1': { ...card.sheet, ownerId: persona.id, ownerKind: 'persona' } },
        }
      }
      return persona
    })
    const lore = cards.flatMap(loreToCards)
    set({
      characters: [...characters, ...get().characters],
      personas: [...personas, ...get().personas],
      cards: [...lore, ...get().cards],
      lorebooks,
      lorebookBindings,
      importQueue: [],
      modal: null,
      toast: `Imported ${cards.length} card${cards.length === 1 ? '' : 's'} into the Library.`,
    })
    void persistImportedCards(cards, characters, personas)
    void get().persist()
  },

  savePreset: (name) => {
    const preset: LayoutPreset = {
      id: crypto.randomUUID(),
      name,
      viewMode: get().viewMode,
      theme: get().theme,
      layout: get().layout,
    }
    set({ presets: [preset, ...get().presets] })
    void get().persist()
  },
  applyPreset: (id) => {
    const preset = get().presets.find((p) => p.id === id)
    if (!preset) return
    document.documentElement.dataset.theme = preset.theme
    set({ viewMode: preset.viewMode, theme: preset.theme, layout: preset.layout })
    void get().persist()
  },
  importPresetJson: (raw) => {
    const parsed = JSON.parse(raw) as LayoutPreset | LayoutPreset[]
    const list = Array.isArray(parsed) ? parsed : [parsed]
    set({ presets: [...list, ...get().presets] })
    void get().persist()
  },
  exportActivePack: () => {
    const world = get().worlds.find((w) => w.id === get().activeWorldId)!
    return {
      format: 'vespera-quill-pack',
      version: 1,
      name: world.name,
      description: world.tagline,
      ruleset: world.ruleset,
      world,
      characters: get().characters,
      cards: get().cards,
      homebrew: get().homebrew.filter((h) => h.worldId === world.id),
    }
  },
  importPack: (pack) => {
    set({
      worlds: [pack.world, ...get().worlds.filter((w) => w.id !== pack.world.id)],
      activeWorldId: pack.world.id,
      characters: pack.characters.length ? pack.characters.map((character) => ({ ...character, gameStats: ensureGameStats(character.gameStats) })) : get().characters,
      cards: pack.cards.length ? pack.cards : get().cards,
      homebrew: [...pack.homebrew, ...get().homebrew],
      toast: `Activated world pack “${pack.name}”.`,
    })
    void get().persist()
  },
  addHomebrew: (entry) => {
    set({ homebrew: [entry, ...get().homebrew] })
    void get().persist()
  },
  resetSample: () => {
    const sample = createSampleSnapshot()
    document.documentElement.dataset.theme = sample.theme
    set({ ...sample, hydrated: true, modal: null, composer: '', busy: false, imageBusy: false, importQueue: [], toast: 'Sample campaign restored.', editingCard: null, imageDraft: null })
    void get().persist()
    void seedLibraryFromCast()
  },

  createChat: (input) => {
    const preset = get().chatPresets.find((item) => item.id === (input.chatPresetId || get().activeChatPresetId)) ?? get().chatPresets[0]
    const chat = createChatSession({
      input: {
        ...input,
        chatPresetId: input.chatPresetId || preset?.id,
        presetChoices: input.presetChoices ?? (preset ? resolvePresetChoices(preset, preset.defaultChoices) : {}),
        playMode: input.playMode ?? 'roleplay',
      },
      characters: get().characters,
      personas: get().personas,
    })
    const persona = get().personas.find((item) => item.id === chat.personaId)
    const folder = folderForCharacter(get().chatFolders, chat.characterIds[0] ?? '')
    chat.folderId = folder?.id ?? null
    chat.agents = ensureChatAgents(input.agents ?? chat.agents)
    chat.sceneState = defaultSceneState()
    set({
      chats: [chat, ...get().chats],
      activeChatId: chat.id,
      messages: chat.messages,
      viewMode: chat.mode,
      studioView: 'play',
      sceneTitle: chat.sceneTitle,
      sceneBackdrop: chat.sceneBackdrop,
      activePersonaId: chat.personaId,
      personaName: persona?.name ?? get().personaName,
      selectedSheetOwnerId: chat.personaId,
      modal: null,
      editingLorebookId: null,
      pendingNewChat: null,
      toast: `Created ${chat.title}.`,
      characters: get().characters.map((character) => ({ ...character, inScene: chat.characterIds.includes(character.id) })),
    })
    void get().persist()
  },
  switchChat: (id) => {
    const chat = get().chats.find((item) => item.id === id)
    if (!chat) return
    const persona = get().personas.find((item) => item.id === chat.personaId)
    const ensured = refreshChatGreetingMessages(ensureChatSheets(chat, get().characters, get().personas), get().characters, get().personas)
    set({
      chats: get().chats.map((item) => (item.id === id ? ensured : item)),
      activeChatId: ensured.id,
      messages: ensured.messages,
      viewMode: ensured.mode,
      studioView: 'play',
      sceneTitle: ensured.sceneTitle,
      sceneBackdrop: ensured.portraitUrl || ensured.sceneBackdrop,
      activePersonaId: ensured.personaId,
      personaName: persona?.name ?? get().personaName,
      selectedSheetOwnerId: ensured.personaId,
      characters: get().characters.map((character) => ({ ...character, inScene: ensured.characterIds.includes(character.id) })),
    })
    void get().persist()
  },
  renameChat: (id, title) => {
    const chats = get().chats.map((chat) => (chat.id === id ? { ...chat, title, sceneTitle: title, updatedAt: Date.now() } : chat))
    const active = chats.find((chat) => chat.id === get().activeChatId)
    set({ chats, sceneTitle: active?.sceneTitle ?? get().sceneTitle })
    void get().persist()
  },
  deleteChat: (id) => {
    const remaining = get().chats.filter((chat) => chat.id !== id)
    if (!remaining.length) {
      get().createChat({
        title: 'New Novel',
        mode: 'novel',
        premise: '',
        personaId: get().activePersonaId,
        characterIds: get().characters.filter((c) => c.inScene).map((c) => c.id),
        ruleset: 'story-light',
      })
      return
    }
    set({ chats: remaining })
    if (get().activeChatId === id) get().switchChat(remaining[0].id)
    else void get().persist()
  },
  setSelectedSheetOwner: (selectedSheetOwnerId) => {
    set({ selectedSheetOwnerId, layout: { ...get().layout, rightTab: 'sheet', rightCollapsed: false } })
  },
  updateSheet: (ownerId, patch) => {
    const chat = currentChat(get())
    const current = chat.sheets[ownerId]
    if (!current) return
    const nextSheet = { ...current, ...patch }
    const sheets = { ...chat.sheets, [ownerId]: nextSheet }
    const trackerByOwner = patch.trackerFields ? { ...chat.trackerByOwner, [ownerId]: patch.trackerFields } : chat.trackerByOwner
    const nextChat = { ...chat, sheets, trackerByOwner, updatedAt: Date.now() }
    const characters = get().characters.map((character) => (character.id === ownerId ? syncCharacterFromSheet(character, nextSheet) : character))
    set({ ...withChat(get(), nextChat), characters })
    void get().persist()
  },
  updateChatTracker: (ownerId, fields) => {
    const chat = currentChat(get())
    const sheet = chat.sheets[ownerId]
    const nextChat = {
      ...chat,
      trackerByOwner: { ...chat.trackerByOwner, [ownerId]: fields },
      sheets: sheet ? { ...chat.sheets, [ownerId]: { ...sheet, trackerFields: fields } } : chat.sheets,
      updatedAt: Date.now(),
    }
    set(withChat(get(), nextChat))
    void get().persist()
  },
  openCardEditor: (kind, id) => set({ editingCard: { kind, id }, modal: 'card' }),
  saveStartingSheet: (kind, id, ruleset, sheet) => {
    if (kind === 'character') {
      const character = get().characters.find((item) => item.id === id)
      if (!character) return
      const stats = ensureGameStats(character.gameStats)
      get().updateCharacter(id, { gameStats: { ...stats, startingSheets: { ...stats.startingSheets, [ruleset]: cloneSheet(sheet) } } })
    } else {
      const persona = get().personas.find((item) => item.id === id)
      if (!persona) return
      const stats = ensureGameStats(persona.gameStats)
      get().updatePersona(id, { gameStats: { ...stats, startingSheets: { ...stats.startingSheets, [ruleset]: cloneSheet(sheet) } } })
    }
  },
  saveSrdOverride: (collection, id, data, custom) => {
    set({ srdOverrides: editSrdEntry(get().srdOverrides, collection, id, data, custom) })
    void get().persist()
  },
  resetSrd: (collection, id) => {
    set({ srdOverrides: resetSrdEntry(get().srdOverrides, collection, id) })
    void get().persist()
  },
  duplicateSrd: (entry) => {
    const result = duplicateSrdEntry(get().srdOverrides, entry)
    set({ srdOverrides: result.overrides, toast: `Duplicated ${entry.name} as homebrew.` })
    void get().persist()
    return result.entry
  },
  deleteSrd: (collection, id) => {
    set({ srdOverrides: deleteCustomSrdEntry(get().srdOverrides, collection, id) })
    void get().persist()
  },
  applySrdToSheet: (entry, ownerId) => {
    const targetId = ownerId ?? get().selectedSheetOwnerId
    const chat = currentChat(get())
    let sheet: FiveESheet | undefined = chat.sheets[targetId]
    if (!sheet) {
      const character = get().characters.find((item) => item.id === targetId)
      const persona = get().personas.find((item) => item.id === targetId)
      sheet = character ? sheetFromCharacter(character) : persona ? sheetFromPersona(persona) : undefined
    }
    if (!sheet) {
      set({ toast: 'Open a 5e sheet before applying SRD content.' })
      return
    }
    let next = sheet
    if (entry.collection === 'species') next = applySpeciesToSheet(sheet, entry.name)
    else if (entry.collection === 'classes') next = applyClassToSheet(sheet, entry.name)
    else if (entry.collection === 'subclasses') next = applySubclassToSheet(sheet, entry.name)
    else if (entry.collection === 'backgrounds') next = applyBackgroundToSheet(sheet, entry.name)
    else if (entry.collection === 'spells') next = addSpellToSheet(sheet, { name: entry.name, level: Number(entry.level ?? 0) })
    else if (entry.collection === 'equipment') next = addInventoryToSheet(sheet, entry.name, String(entry.cost ?? ''))
    else if (entry.collection === 'feats') next = addFeatureToSheet(sheet, entry.name)
    else if (entry.collection === 'conditions') next = addConditionToSheet(sheet, entry.name)
    else if (entry.collection === 'monsters') {
      get().addMonsterToCombat(entry)
      return
    }
    const nextChat = { ...chat, sheets: { ...chat.sheets, [targetId]: next }, updatedAt: Date.now() }
    set({ ...withChat(get(), nextChat), selectedSheetOwnerId: targetId, toast: `Applied ${entry.name} to the sheet.` })
    void get().persist()
  },
  addMonsterToCombat: (entry) => {
    const monster = getSrdEntry('monsters', entry.id, get().srdOverrides) ?? entry
    const combatant = {
      id: crypto.randomUUID(),
      name: monster.name,
      initiative: 0,
      hp: Number(monster.hp ?? 10),
      maxHp: Number(monster.hp ?? 10),
      ac: Number(monster.ac ?? 10),
      enemy: true,
      conditions: [] as string[],
      initiativeRolled: false,
    }
    set({
      combat: enterCombatant(get().combat, combatant, Number(monster.initiative ?? 0)),
      layout: { ...get().layout, rightTab: 'combat' },
      toast: `${monster.name} joined combat.`,
    })
    void get().persist()
  },
  openImageDraft: (draft) => {
    const connector = get().connectors.find((item) => item.id === 'image-primary') ?? get().connectors.find((item) => item.kind === 'image')
    const settings = connector ? ensureImageSettings(connector) : null
    set({
      imageDraft: draft,
      modal: 'image',
      imageWidth: settings?.width ?? get().imageWidth,
      imageHeight: settings?.height ?? get().imageHeight,
    })
  },
  generateDraftImage: async () => {
    const state = get()
    const draft = state.imageDraft
    if (!draft || state.imageBusy) return
    const connector = state.connectors.find((item) => item.id === 'image-primary') ?? state.connectors.find((item) => item.kind === 'image')
    if (!connector) {
      set({ toast: 'Add an image connector first.' })
      return
    }
    set({ imageBusy: true })
    try {
      const chat = currentChat(state)
      const result = await generateImage({
        prompt: draft.prompt,
        negative: draft.negative,
        connector,
        characterCount: chat.characterIds.length,
        width: state.imageWidth,
        height: state.imageHeight,
        demoMode: state.demoMode,
      })
      const saved = await saveGeneratedImage(result, draft.prompt.slice(0, 40) || 'Generated image', draft.prompt, draft.negative)
      if (draft.source === 'backdrop') {
        get().setSceneImage('backdrop', result.dataUrl || saved.url)
      } else if (draft.source === 'portrait') {
        get().setSceneImage('portrait', result.dataUrl || saved.url)
      } else if (draft.source === 'message' && draft.messageId) {
        const imageUrl = result.dataUrl || saved.url
        const messages = migrateChatMessages(get().messages).map((message) => (
          message.id === draft.messageId
            ? attachImageToActiveSwipe(message, { imageUrl, imageId: saved.id, imagePrompt: draft.prompt, imageNegative: draft.negative })
            : message
        ))
        set(withChat(get(), { ...currentChat(get()), messages, updatedAt: Date.now() }))
      } else {
        const imageUrl = result.dataUrl || saved.url
        const message: ChatMessage = {
          id: crypto.randomUUID(),
          role: 'assistant',
          speakerName: 'Illustration',
          content: 'Generated scene.',
          createdAt: Date.now(),
          imageUrl,
          imageId: saved.id,
          imagePrompt: draft.prompt,
          imageNegative: draft.negative,
          swipes: [{ id: crypto.randomUUID(), content: 'Generated scene.', createdAt: Date.now(), imageUrl, imageId: saved.id, imagePrompt: draft.prompt, imageNegative: draft.negative }],
          activeSwipeIndex: 0,
        }
        const nextChat = { ...currentChat(get()), messages: [...get().messages, message], updatedAt: Date.now() }
        set(withChat(get(), nextChat))
      }
      set({ imageBusy: false, modal: null, imageDraft: null, toast: result.detail })
      void get().persist()
    } catch (error) {
      set({ imageBusy: false, toast: error instanceof Error ? error.message : 'Image generation failed.' })
    }
  },
  setSceneImage: (kind, url) => {
    const chat = currentChat(get())
    const next = kind === 'portrait'
      ? { ...chat, portraitUrl: url, updatedAt: Date.now() }
      : { ...chat, sceneBackdrop: url, updatedAt: Date.now() }
    set(withChat(get(), next))
    void get().persist()
  },
  upsertLorebook: (book) => {
    const exists = get().lorebooks.some((item) => item.id === book.id)
    set({ lorebooks: exists ? get().lorebooks.map((item) => item.id === book.id ? book : item) : [book, ...get().lorebooks] })
    void get().persist()
  },
  deleteLorebook: (id) => {
    set({
      lorebooks: get().lorebooks.filter((item) => item.id !== id),
      lorebookBindings: get().lorebookBindings.filter((item) => item.lorebookId !== id),
    })
    void get().persist()
  },
  setLorebookBindings: (lorebookBindings) => {
    set({ lorebookBindings })
    void get().persist()
  },
  setLorebookSets: (lorebookSets) => {
    set({ lorebookSets })
    void get().persist()
  },
  openLorebookEditor: (editingLorebookId) => {
    set({ editingLorebookId, layout: { ...get().layout, leftTab: 'lorebooks' }, studioView: 'play' })
    void get().persist()
  },
  reimportLorebookById: (id) => {
    const book = get().lorebooks.find((item) => item.id === id)
    if (!book) return
    const next = reimportLorebook(book)
    set({
      lorebooks: get().lorebooks.map((item) => item.id === id ? next : item),
      toast: next.entries.length ? `Re-imported ${next.entries.length} entries into ${next.name}.` : `Could not recover entries for ${next.name}.`,
    })
    void get().persist()
  },
  upsertChatPreset: (preset) => {
    const exists = get().chatPresets.some((item) => item.id === preset.id)
    set({ chatPresets: exists ? get().chatPresets.map((item) => item.id === preset.id ? preset : item) : [preset, ...get().chatPresets] })
    void get().persist()
  },
  deleteChatPreset: (id) => {
    set({
      chatPresets: get().chatPresets.filter((item) => item.id !== id),
      activeChatPresetId: get().activeChatPresetId === id ? '' : get().activeChatPresetId,
    })
    void get().persist()
  },
  applyChatPreset: (id) => {
    const preset = get().chatPresets.find((item) => item.id === id)
    if (!preset) return
    set({ activeChatPresetId: id, powerUser: applyPresetToPowerUser(preset, get().powerUser) })
    void get().persist()
  },
  importChatPresetJson: (raw) => {
    const preset = parseChatPresetJson(JSON.parse(raw))
    set({ chatPresets: [preset, ...get().chatPresets], toast: `Imported preset ${preset.name}.` })
    void get().persist()
  },
  setSheetDock: (sheetDockOpen) => {
    set({ sheetDockOpen, sheetFullView: sheetDockOpen ? get().sheetFullView : false })
    void get().persist()
  },
  setSheetDockWidth: (width) => set({ sheetDockWidth: Math.min(920, Math.max(360, width)) }),
  setSheetFullView: (sheetFullView) => set({ sheetFullView }),
  openCompendiumEntry: (collection, id) => {
    set({ compendiumFocus: { collection, id }, compendiumDockOpen: true, compendiumFullView: false })
    void get().persist()
  },
  setAppSettings: (patch) => {
    const appSettings = ensureAppSettings({ ...get().appSettings, ...patch })
    set({ appSettings })
    void persistLauncherSettings(appSettings)
    void get().persist()
  },
  deleteMessageSwipe: (messageId) => {
    const chat = currentChat(get())
    const messages = migrateChatMessages(chat.messages).map((message) => {
      if (message.id !== messageId) return message
      return hideOrDeleteSwipe(message, message.activeSwipeIndex ?? 0)
    })
    set(withChat(get(), { ...chat, messages, updatedAt: Date.now() }))
    void get().persist()
  },
  updateActiveChat: (patch) => {
    const chat = { ...currentChat(get()), ...patch, updatedAt: Date.now() }
    set(withChat(get(), chat))
    void get().persist()
  },
  setChatModel: (textConnectorId, textModel) => {
    get().updateActiveChat({ textConnectorId, textModel })
  },
  toggleStarredModel: (model) => {
    if (!model) return
    const starred = get().appSettings.starredModels.includes(model)
      ? get().appSettings.starredModels.filter((item) => item !== model)
      : [...get().appSettings.starredModels, model]
    get().setAppSettings({ starredModels: starred })
  },
  createFolder: (name) => {
    set({ chatFolders: [...get().chatFolders, createChatFolder(name)] })
    void get().persist()
  },
  moveChat: (chatId, folderId) => {
    set({ chats: moveChatToFolder(get().chats, chatId, folderId) })
    void get().persist()
  },
  branchFromMessage: (messageId) => {
    const source = get().chats.find((chat) => chat.messages.some((message) => message.id === messageId)) ?? currentChat(get())
    const branched = branchChatFromMessage(source, messageId)
    const folder = folderForCharacter(get().chatFolders, source.characterIds[0] ?? '')
    const chat = { ...branched, folderId: source.folderId ?? folder?.id ?? null }
    set({ chats: [chat, ...get().chats], activeChatId: chat.id, messages: chat.messages, viewMode: chat.mode })
    void get().persist()
  },
  pickCyoaChoice: async (choiceId) => {
    const choice = (currentChat(get()).cyoaChoices ?? []).find((item) => item.id === choiceId)
    if (!choice) return
    const mode = ensureAppSettings(get().appSettings).cyoaUseMode
    get().updateActiveChat({ cyoaChoices: [] })
    if (mode === 'insert') {
      set({ composer: choice.text })
      return
    }
    await get().sendMessage(choice.text)
  },
  rerollCyoa: async () => {
    await regenerateCyoa(get, '')
  },
  guidedCyoa: async (guide) => {
    await regenerateCyoa(get, guide)
  },
  setCyoaEditing: (cyoaEditing) => get().updateActiveChat({ cyoaEditing }),
  updateCyoaChoice: (choiceId, patch) => {
    const choices = (currentChat(get()).cyoaChoices ?? []).map((choice) => choice.id === choiceId ? { ...choice, ...patch } : choice)
    get().updateActiveChat({ cyoaChoices: choices })
  },
  summarizeNow: async () => {
    await get().runAgentNow('summarizer')
  },
  runAgentNow: async (agentId) => {
    try {
      const names = [get().personaName, ...get().characters.filter((character) => currentChat(get()).characterIds.includes(character.id)).map((character) => character.name)]
      await runAgentsInBackground({
        get,
        set,
        names,
        addedMessages: 0,
        manual: true,
        only: [agentId],
      })
    } catch (error) {
      const { reportError } = await import('./lib/errorReport')
      reportError({ source: `agent.${agentId}`, message: error instanceof Error ? error.message : 'Manual agent run failed' })
      set({ toast: 'That agent could not run.' })
    }
  },
  approveLoreDraft: (draftId) => {
    const chat = currentChat(get())
    const draft = (chat.pendingLoreDrafts ?? []).find((item) => item.id === draftId)
    if (!draft) return
    const book = get().lorebooks.find((item) => item.id === draft.bookId) ?? get().lorebooks[0]
    if (book) {
      if (draft.action === 'update' && draft.entryId) {
        get().upsertLorebook({
          ...book,
          entries: book.entries.map((entry) => entry.id === draft.entryId ? { ...entry, keys: draft.keys, content: draft.content, comment: draft.comment } : entry),
        })
      } else {
        get().upsertLorebook({
          ...book,
          entries: [...book.entries, emptyLorebookEntry({ keys: draft.keys, content: draft.content, comment: draft.comment, enabled: true })],
        })
      }
    }
    get().updateActiveChat({ pendingLoreDrafts: (chat.pendingLoreDrafts ?? []).filter((item) => item.id !== draftId) })
  },
  rejectLoreDraft: (draftId) => {
    const chat = currentChat(get())
    get().updateActiveChat({ pendingLoreDrafts: (chat.pendingLoreDrafts ?? []).filter((item) => item.id !== draftId) })
  },
  approveMapPin: (draftId) => {
    const chat = currentChat(get())
    const draft = (chat.pendingMapPins ?? []).find((item) => item.id === draftId)
    if (!draft) return
    const current = get().worldMaps[get().activeWorldId] ?? emptyWorldMap(get().activeWorldId)
    set({ worldMaps: { ...get().worldMaps, [get().activeWorldId]: addMapPin(current, draft) } })
    get().updateActiveChat({ pendingMapPins: (chat.pendingMapPins ?? []).filter((item) => item.id !== draftId) })
    void get().persist()
  },
  rejectMapPin: (draftId) => {
    const chat = currentChat(get())
    get().updateActiveChat({ pendingMapPins: (chat.pendingMapPins ?? []).filter((item) => item.id !== draftId) })
  },
  dismissPendingDiceCheck: () => get().updateActiveChat({ pendingDiceCheck: null }),
  rollPendingDiceCheck: async () => {
    const chat = currentChat(get())
    const check = chat.pendingDiceCheck
    if (!check) return
    get().rollExpression(check.expression, check.reason)
    const roll = get().trayRoll
    get().updateActiveChat({ pendingDiceCheck: null })
    if (!roll) return
    await get().sendMessage(refereeRollMessage(check, roll.total, roll.detail), { silent: true })
  },
  addBackground: (asset) => {
    const next = createBackground(asset)
    set({ backgrounds: [next, ...get().backgrounds] })
    void persistBackgroundFile(next)
    void get().persist()
  },
  generateBackground: async (place) => {
    const prompt = `${place} background, empty scene, no people`
    const negative = 'people, text, watermark'
    const connector = get().connectors.find((item) => item.id === 'image-primary') ?? get().connectors.find((item) => item.kind === 'image')
    try {
      const result = connector
        ? await generateImage({ prompt, negative, connector, width: 1216, height: 832, demoMode: get().demoMode })
        : get().demoMode
          ? mockIllustration(prompt, 1216, 832)
          : null
      if (!result) throw new Error('Add an image connector first.')
      get().addBackground({ name: place, url: result.dataUrl, place, tags: [place], source: 'generated', prompt, negative })
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Background generation failed.'
      void import('./lib/errorReport').then(({ reportError }) => reportError({ source: 'image', message }))
      set({ toast: message })
    }
  },
  generateWorldMap: async () => {
    const world = get().worlds.find((item) => item.id === get().activeWorldId)
    const prompt = `${world?.name ?? 'world'} fantasy map`
    const connector = get().connectors.find((item) => item.id === 'image-primary') ?? get().connectors.find((item) => item.kind === 'image')
    try {
      const result = connector
        ? await generateImage({ prompt, negative: 'text, watermark', connector, width: 1216, height: 832, demoMode: get().demoMode })
        : get().demoMode
          ? mockIllustration(prompt, 1216, 832)
          : null
      if (!result) throw new Error('Add an image connector first.')
      set({ worldMaps: { ...get().worldMaps, [get().activeWorldId]: { ...(get().worldMaps[get().activeWorldId] ?? emptyWorldMap(get().activeWorldId)), imageUrl: result.dataUrl, prompt } } })
      void persistMapFile(get().activeWorldId, result.dataUrl)
      void get().persist()
    } catch (error) {
      const message = error instanceof Error ? error.message : 'World map generation failed.'
      void import('./lib/errorReport').then(({ reportError }) => reportError({ source: 'image', message }))
      set({ toast: message })
    }
  },
  addWorldPin: (name, notes = '') => {
    const current = get().worldMaps[get().activeWorldId] ?? emptyWorldMap(get().activeWorldId)
    set({ worldMaps: { ...get().worldMaps, [get().activeWorldId]: discoverPlace(current, name, notes) } })
    void get().persist()
  },
  clearTray: () => set({ trayRoll: null }),
  submitPhysicalRoll: (expression, typed, label) => {
    const roll = physicalRollFromEntry(expression, typed)
    roll.label = label
    const message: ChatMessage = { id: crypto.randomUUID(), role: 'system', speakerName: 'Dice', content: roll.detail, createdAt: Date.now(), roll }
    const chat = { ...currentChat(get()), messages: [...get().messages, message], diceHistory: [roll, ...(currentChat(get()).diceHistory ?? [])].slice(0, 40), updatedAt: Date.now() }
    set({ ...withChat(get(), chat), trayRoll: roll })
    void get().persist()
  },
  setChatAgents: (agents) => get().updateActiveChat({ agents: ensureChatAgents(agents) }),
  setPartyControl: (partyControl) => get().updateActiveChat({ partyControl }),
  setDmStrictness: (dmStrictness, dmSlider) => get().updateActiveChat({ dmStrictness, dmSlider: dmSlider ?? currentChat(get()).dmSlider }),
}))

export { createLorebook, createChatPreset }

export function draftPromptForComposer(): ImageDraft {
  const state = useAppStore.getState()
  const connector = state.connectors.find((item) => item.id === 'image-primary')
  const settings = ensureImageSettings(connector ?? { id: 'image-primary', kind: 'image', provider: 'novelai-image', label: 'Image', baseUrl: '', apiKey: '', model: '', enabled: true })
  const persona = state.personas.find((item) => item.id === state.activePersonaId)
  const assembled = assembleImagePrompt({
    scene: state.composer || state.messages.slice(-3).map((message) => message.content).join(' '),
    characters: state.characters.filter((character) => currentChat(state).characterIds.includes(character.id)),
    persona,
    settings,
  })
  return { source: 'composer', prompt: assembled.prompt, negative: assembled.negative }
}

export function draftPromptForMessage(message: ChatMessage, source: ImageDraft['source'] = 'message'): ImageDraft {
  const state = useAppStore.getState()
  const connector = state.connectors.find((item) => item.id === 'image-primary')
  const settings = ensureImageSettings(connector ?? { id: 'image-primary', kind: 'image', provider: 'novelai-image', label: 'Image', baseUrl: '', apiKey: '', model: '', enabled: true })
  const persona = state.personas.find((item) => item.id === state.activePersonaId)
  const assembled = promptFromMessage(message, {
    characters: state.characters.filter((character) => currentChat(state).characterIds.includes(character.id)),
    persona,
    settings,
  })
  return { source, messageId: message.id, prompt: assembled.prompt, negative: assembled.negative }
}

async function dataUrlToBlob(dataUrl: string): Promise<Blob | undefined> {
  if (!dataUrl.startsWith('data:')) return undefined
  const res = await fetch(dataUrl)
  return res.blob()
}

function refreshStoredGreetingChats(): void {
  const state = useAppStore.getState()
  const chats = state.chats.map((chat) => refreshChatGreetingMessages(chat, state.characters, state.personas))
  const active = chats.find((chat) => chat.id === state.activeChatId) ?? chats[0]
  useAppStore.setState({ chats, messages: active?.messages ?? state.messages })
}

async function mergeLibraryIntoStore(): Promise<void> {
  const characters = await listLibrary('characters')
  const personas = await listLibrary('personas')
  const state = useAppStore.getState()
  const nextCharacters = [...state.characters]
  for (const item of characters) {
    if (nextCharacters.some((character) => character.id === item.id)) continue
    nextCharacters.unshift(libraryRecordToCharacter(item))
  }
  const nextPersonas = [...state.personas]
  for (const item of personas) {
    if (nextPersonas.some((persona) => persona.id === item.id)) continue
    nextPersonas.unshift(libraryRecordToPersona(item))
  }
  useAppStore.setState({ characters: nextCharacters, personas: nextPersonas })
}

async function seedLibraryFromCast(): Promise<void> {
  const state = useAppStore.getState()
  const existingCharacters = new Set((await listLibrary('characters')).map((item) => item.id))
  for (const character of state.characters) {
    if (existingCharacters.has(character.id)) continue
    await saveLibraryItem('characters', {
      id: character.id,
      name: character.name,
      meta: { ...character },
    })
  }
  const existingPersonas = new Set((await listLibrary('personas')).map((item) => item.id))
  for (const persona of state.personas) {
    if (existingPersonas.has(persona.id)) continue
    await saveLibraryItem('personas', {
      id: persona.id,
      name: persona.name,
      meta: { ...persona },
    })
  }
  const existingImages = await listLibrary('images')
  if (!existingImages.length) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="100%" height="100%" fill="#12182c"/><text x="32" y="190" fill="#d4b06a" font-size="28">Ashen Gate demo image</text></svg>`
    await saveLibraryItem('images', {
      id: 'demo-ashen-gate',
      name: 'Ashen Gate demo',
      meta: { name: 'Ashen Gate demo', imageKind: 'demo', mime: 'image/svg+xml' },
      blob: new Blob([svg], { type: 'image/svg+xml' }),
      imageName: 'image.svg',
    })
  }
}

async function persistBackgroundFile(asset: { id: string; name: string; url: string; place: string; tags: string[]; source: string; prompt?: string; negative?: string }): Promise<void> {
  try {
    await fetch('./api/userdata/backgrounds', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(asset) })
  } catch {
    // IndexedDB still keeps the backgrounds library when the filesystem bridge is offline.
  }
}

async function persistMapFile(worldId: string, url: string): Promise<void> {
  try {
    await fetch('./api/userdata/maps', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: worldId, url }) })
  } catch {
    // IndexedDB still keeps maps when the filesystem bridge is offline.
  }
}

async function persistImportedCards(
  cards: ParsedCard[],
  characters: Character[],
  personas: Persona[],
): Promise<void> {
  for (const character of characters) {
    const blob = character.portrait ? await dataUrlToBlob(character.portrait) : undefined
    await saveLibraryItem('characters', {
      id: character.id,
      name: character.name,
      meta: { ...character, portrait: undefined },
      blob,
      imageName: blob ? 'portrait.png' : undefined,
    })
  }
  for (const persona of personas) {
    const blob = persona.portrait ? await dataUrlToBlob(persona.portrait) : undefined
    await saveLibraryItem('personas', {
      id: persona.id,
      name: persona.name,
      meta: { ...persona, portrait: undefined },
      blob,
      imageName: blob ? 'portrait.png' : undefined,
    })
  }
  void cards
}

async function applyEnvConnection(): Promise<void> {
  try {
    const res = await fetch('./api/env-connection')
    if (!res.ok) return
    const info = await res.json() as { available?: boolean; provider?: string; baseUrl?: string; model?: string; label?: string }
    if (!info.available || !info.provider || !info.baseUrl) return
    const state = useAppStore.getState()
    const connectors = state.connectors.map((connector) => {
      if (connector.id === 'image-primary' && info.provider === 'xai' && (connector.provider === 'novelai-image' || !connector.apiKey)) {
        return {
          ...connector,
          provider: 'xai-image',
          label: 'xAI Image from XAI_API_KEY',
          baseUrl: info.baseUrl!,
          apiKey: connector.apiKey || 'env:XAI_API_KEY',
          model: 'grok-imagine-image',
        }
      }
      if (connector.id !== 'text-primary' && connector.id !== 'text-agent' && connector.id !== 'text-memory') return connector
      if (connector.provider !== 'demo' && connector.apiKey) return connector
      return {
        ...connector,
        provider: info.provider!,
        label: info.label || connector.label,
        baseUrl: info.baseUrl!,
        apiKey: connector.apiKey || 'env:XAI_API_KEY',
        model: info.model || connector.model,
      }
    })
    useAppStore.setState({ connectors, demoMode: false })
  } catch {
    // Static hosting has no env bridge.
  }
}

async function collectSemanticScores(state: Store, userText: string): Promise<Record<string, { matched: boolean; score: number }>> {
  const books = state.lorebooks.filter((book) => book.semanticSearch && book.enabled)
  if (!books.length) return {}
  const settings = ensureAppSettings(state.appSettings)
  const scores: Record<string, { matched: boolean; score: number }> = {}
  const query = `${userText}\n${state.messages.slice(-4).map((message) => message.content).join('\n')}`
  for (const book of books) {
    const entries = book.entries.filter((entry) => entry.enabled).map((entry) => ({
      id: `${book.id}:${entry.id}`,
      text: `${entry.keys.join(' ')} ${entry.comment} ${entry.content}`,
    }))
    try {
      const result = await scoreLoreEntries({
        query,
        entries,
        backend: settings.embeddingBackend,
        connectors: state.connectors,
        model: settings.embeddingModel || undefined,
        threshold: settings.semanticThreshold,
      })
      Object.assign(scores, result.scores)
      const chat = currentChat(useAppStore.getState())
      useAppStore.setState(withChat(useAppStore.getState(), {
        ...chat,
        lastEmbeddingBackend: result.backend,
        lastEmbeddingModel: result.model,
      }))
    } catch (error) {
      const { reportError } = await import('./lib/errorReport')
      reportError({
        source: 'embeddings',
        message: error instanceof Error ? error.message : 'Semantic lore scan failed',
        stack: error instanceof Error ? error.stack : undefined,
      })
    }
  }
  return scores
}

function dedupeLoreDrafts(drafts: ChatSession['pendingLoreDrafts']): ChatSession['pendingLoreDrafts'] {
  const seen = new Set<string>()
  return (drafts ?? []).filter((draft) => {
    const key = `${draft.keys.join('|').toLowerCase()}::${draft.content.toLowerCase()}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

function dedupeMapPins(pins: ChatSession['pendingMapPins']): ChatSession['pendingMapPins'] {
  const seen = new Set<string>()
  return (pins ?? []).filter((pin) => {
    const key = pin.name.toLowerCase()
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

let agentRunSeq = 0

async function runAgentsInBackground(options: {
  get: () => Store
  set: (partial: Partial<Store>) => void
  names: string[]
  addedMessages: number
  manual?: boolean
  only?: PostReplyAgentId[]
}): Promise<void> {
  const { get, set } = options
  const runId = ++agentRunSeq
  const chatId = currentChat(get()).id
  try {
    if (chatAgents(currentChat(get())).lorekeeper && !get().lorebooks.length) {
      get().upsertLorebook(createLorebook('Story Lore'))
    }
    const world = get().worlds.find((item) => item.id === get().activeWorldId)
    const sheet = currentChat(get()).sheets[get().selectedSheetOwnerId] ?? currentChat(get()).sheets[get().activePersonaId]
    const pins = [
      ...(get().worldMaps[get().activeWorldId]?.pins.map((pin) => pin.name) ?? []),
      ...(currentChat(get()).pendingMapPins ?? []).map((pin) => pin.name),
    ]
    const agentResult = await runPostReplyAgents({
      chat: currentChat(get()),
      messages: [...get().messages],
      names: options.names,
      lorebooks: get().lorebooks,
      connectors: get().connectors,
      settings: ensureAppSettings(get().appSettings),
      demoMode: get().demoMode,
      addedMessages: options.addedMessages,
      combatActive: get().combat.active,
      world,
      sheet,
      existingPinNames: pins,
      manual: options.manual,
      only: options.only,
      onProgress: (id, status) => {
        if (runId !== agentRunSeq) return
        set({ agentProgress: { ...get().agentProgress, [id]: status } })
      },
    })
    if (runId !== agentRunSeq) return
    const latest = get().chats.find((item) => item.id === chatId) ?? currentChat(get())
    const sceneState = agentResult.chat.sceneState
    const matchedBg = sceneState?.location ? matchBackground(get().backgrounds, sceneState.location) : undefined
    const merged = {
      ...latest,
      quests: agentResult.chat.quests ?? latest.quests,
      relationships: agentResult.chat.relationships ?? latest.relationships,
      sceneState: agentResult.chat.sceneState ?? latest.sceneState,
      chatSummary: agentResult.chat.chatSummary ?? latest.chatSummary,
      pendingLoreDrafts: dedupeLoreDrafts(agentResult.chat.pendingLoreDrafts ?? latest.pendingLoreDrafts),
      pendingMapPins: dedupeMapPins(agentResult.chat.pendingMapPins ?? latest.pendingMapPins),
      cyoaChoices: agentResult.chat.cyoaChoices ?? latest.cyoaChoices,
      agentRuntime: agentResult.chat.agentRuntime ?? latest.agentRuntime,
      lastAgentNotice: agentResult.chat.lastAgentNotice ?? latest.lastAgentNotice,
      sceneBackdrop: matchedBg?.url || latest.sceneBackdrop,
      backgroundId: matchedBg?.id ?? latest.backgroundId,
      weather: sceneState?.weather ?? latest.weather,
      pendingDiceCheck: agentResult.diceAdvice?.needsRoll
        ? buildPendingDiceCheck(agentResult.diceAdvice, sheet)
        : latest.pendingDiceCheck,
      updatedAt: Date.now(),
    }
    set({
      ...withChat(get(), merged),
      toast: agentResult.diceAdvice?.needsRoll
        ? `Dice referee: ${agentResult.diceAdvice.reason || agentResult.diceAdvice.expression}`
        : agentResult.notices[0] ?? get().toast,
    })
    if (agentResult.diceAdvice?.enemyTurn && get().combat.active) {
      get().nextTurn()
    }
    void get().persist()
  } catch (error) {
    const { reportError } = await import('./lib/errorReport')
    reportError({
      source: 'agents',
      message: error instanceof Error ? error.message : 'Agent pipeline failed',
      stack: error instanceof Error ? error.stack : undefined,
    })
    set({ toast: 'An agent could not update. Chat is still available.' })
  }
}

async function regenerateCyoa(get: () => Store, guide: string): Promise<void> {
  const settings = ensureAppSettings(get().appSettings)
  const runtime = agentSettingsOf(settings, 'cyoa')
  const connector = resolveAgentConnector({
    connectors: get().connectors,
    chatConnectorId: currentChat(get()).textConnectorId,
    chatModel: currentChat(get()).textModel,
    modelOverride: runtime.modelOverride,
  })
  if (!connector) {
    useAppStore.setState({ toast: 'CYOA needs a text connection.' })
    return
  }
  try {
    const choices = await runCyoaChoices({
      request: { connector, demoMode: get().demoMode },
      messages: get().messages,
      count: settings.cyoaChoiceCount,
      contextMessages: runtime.contextMessages,
      guide,
    })
    get().updateActiveChat({ cyoaChoices: choices })
  } catch (error) {
    const { reportError } = await import('./lib/errorReport')
    reportError({
      source: 'agent.cyoa',
      message: error instanceof Error ? error.message : 'CYOA regenerate failed',
      stack: error instanceof Error ? error.stack : undefined,
    })
    useAppStore.setState({ toast: 'CYOA choices could not be regenerated.' })
  }
}
