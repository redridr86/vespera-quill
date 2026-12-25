import { create } from 'zustand'
import type {
  AppSnapshot,
  Character,
  ChatMessage,
  ConnectorConfig,
  HomebrewEntry,
  LayoutPreset,
  StoryCard,
  ThemeId,
  ViewMode,
  WorldPack,
} from './types'
import { createSampleSnapshot } from './data/sample'
import { loadSnapshot, saveSnapshot } from './lib/storage'
import { assemblePrompt } from './lib/prompt'
import { completeChat } from './lib/ai'
import { demoReply } from './lib/demoAi'
import { findDiceExpressions, rollAttack, rollDice } from './lib/dice'
import { cardToCharacter, loreToCards, type ParsedCard } from './lib/cards'
import { extractKeywords } from './lib/memory'
import { listLibrary, saveLibraryItem } from './lib/libraryApi'

interface UiState {
  modal: null | 'connectors' | 'import' | 'packs' | 'homebrew' | 'compendium' | 'settings' | 'search' | 'power'
  composer: string
  busy: boolean
  importQueue: ParsedCard[]
  toast: string | null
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
    setRightTab: (tab: AppSnapshot['layout']['rightTab']) => void
    cueSpeaker: (id: string | null) => void
    setAutoDirector: (value: boolean) => void
    updateCharacter: (id: string, patch: Partial<Character>) => void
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
  }

function snapshotOf(state: Store): AppSnapshot {
  const {
    worlds, campaigns, activeWorldId, activeCampaignId, characters, cards, messages, homebrew,
    viewMode, theme, layout, presets, dials, powerUser, connectors, combat, activeSpeakerId,
    autoDirector, personaName, activePersonaId, studioView, libraryTab, sceneTitle, sceneBackdrop, demoMode,
  } = state
  return {
    worlds, campaigns, activeWorldId, activeCampaignId, characters, cards, messages, homebrew,
    viewMode, theme, layout, presets, dials, powerUser, connectors, combat, activeSpeakerId,
    autoDirector, personaName, activePersonaId, studioView, libraryTab, sceneTitle, sceneBackdrop, demoMode,
  }
}

function nextSpeaker(state: Store): Character | null {
  if (state.activeSpeakerId) {
    return state.characters.find((c) => c.id === state.activeSpeakerId) ?? null
  }
  if (!state.autoDirector) return state.characters.find((c) => c.inScene) ?? null
  const scene = state.characters.filter((c) => c.inScene && c.role !== 'player')
  if (!scene.length) return state.characters.find((c) => c.inScene) ?? null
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
  importQueue: [],
  toast: null,

  hydrate: async () => {
    const saved = await loadSnapshot()
    if (saved) set({ ...createSampleSnapshot(), ...saved, hydrated: true })
    else set({ hydrated: true })
    document.documentElement.dataset.theme = get().theme
    await seedLibraryFromCast()
  },

  persist: async () => {
    await saveSnapshot(snapshotOf(get()))
  },

  setStudioView: (studioView) => {
    set({ studioView })
    void get().persist()
  },
  setLibraryTab: (libraryTab) => {
    set({ libraryTab, studioView: 'library' })
    void get().persist()
  },
  setActivePersona: (activePersonaId, personaName) => {
    set({ activePersonaId, personaName })
    void get().persist()
  },
  setViewMode: (mode) => {
    set({ viewMode: mode, studioView: 'play' })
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
    if (side === 'left') layout.leftWidth = Math.min(420, Math.max(220, width))
    else layout.rightWidth = Math.min(440, Math.max(240, width))
    set({ layout })
  },
  setLeftTab: (leftTab) => set({ layout: { ...get().layout, leftTab } }),
  setRightTab: (rightTab) => set({ layout: { ...get().layout, rightTab } }),
  cueSpeaker: (id) => set({ activeSpeakerId: id, autoDirector: id ? false : get().autoDirector }),
  setAutoDirector: (autoDirector) => set({ autoDirector, activeSpeakerId: autoDirector ? get().activeSpeakerId : get().activeSpeakerId }),
  updateCharacter: (id, patch) => {
    const characters = get().characters.map((c) => (c.id === id ? { ...c, ...patch } : c))
    set({ characters })
    const updated = characters.find((c) => c.id === id)
    if (updated) void saveLibraryItem('characters', { id: updated.id, name: updated.name, meta: { ...updated } })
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
  setToast: (toast) => set({ toast }),
  setImportQueue: (importQueue) => set({ importQueue }),
  setOoc: (oocWhisper) => set({ combat: { ...get().combat, oocWhisper } }),
  updateConnector: (id, patch) => {
    const connectors = get().connectors.map((c) => (c.id === id ? { ...c, ...patch } : c))
    const primary = connectors.find((c) => c.id === 'text-primary')
    set({ connectors, demoMode: !primary || primary.provider === 'demo' || !primary.apiKey })
    void get().persist()
  },

  rollExpression: (expression, label) => {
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
    set({ messages: [...get().messages, message] })
    void get().persist()
  },

  attackTarget: () => {
    const state = get()
    const attacker = state.characters.find((c) => c.id === 'pc-garrick') ?? state.characters[0]
    const target = state.combat.order.find((c) => c.enemy) ?? { name: 'Ashen Sentinel', ac: 15 }
    const bonus = attacker.proficiency + Math.floor((attacker.abilities.str - 10) / 2)
    const roll = rollAttack(bonus, target.ac)
    if (roll.hit) {
      const dmg = rollDice(roll.critical ? '2d8+3' : '1d8+3')
      roll.damage = dmg.total
      roll.damageType = 'slashing'
      roll.detail = `${roll.detail} vs AC ${target.ac} — ${roll.hit ? 'Hit' : 'Miss'}! ${dmg.total} slashing damage`
      if (state.combat.active) {
        const order = state.combat.order.map((c) =>
          c.enemy && c.name.includes('Sentinel') ? { ...c, hp: Math.max(0, c.hp - dmg.total) } : c,
        )
        set({ combat: { ...state.combat, order } })
      }
    } else {
      roll.detail = `${roll.detail} vs AC ${target.ac} — Miss`
    }
    set({
      messages: [
        ...get().messages,
        {
          id: crypto.randomUUID(),
          role: 'assistant',
          speakerName: attacker.name,
          speakerId: attacker.id,
          content: `${attacker.name} presses the attack against the ${target.name}.`,
          createdAt: Date.now(),
          roll,
        },
      ],
    })
    void get().persist()
  },

  toggleCombat: () => {
    const combat = { ...get().combat, active: !get().combat.active }
    set({ combat, viewMode: combat.active ? get().viewMode : get().viewMode, layout: { ...get().layout, rightTab: combat.active ? 'combat' : get().layout.rightTab } })
    void get().persist()
  },

  nextTurn: () => {
    const combat = { ...get().combat }
    if (!combat.order.length) return
    const next = (combat.turnIndex + 1) % combat.order.length
    combat.turnIndex = next
    if (next === 0) combat.round += 1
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
    set({
      messages: silent ? [...state.messages, ...rollMessages] : [...state.messages, userMessage, ...rollMessages],
      composer: silent ? state.composer : '',
      busy: true,
    })

    const speaker = nextSpeaker(get())
    const world = get().worlds.find((w) => w.id === get().activeWorldId)!
    const primary = get().connectors.find((c) => c.id === 'text-primary')
    let reply = ''
    try {
      if (!primary || primary.provider === 'demo' || get().demoMode) {
        throw new Error('DEMO')
      }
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
        userText: content,
      })
      reply = await completeChat({
        connector: primary,
        system: prompt.system,
        messages: prompt.messages,
        temperature: get().powerUser.temperature,
        topP: get().powerUser.topP,
        maxTokens: get().powerUser.maxTokens,
      })
    } catch {
      reply = demoReply({
        userText: content,
        speaker,
        world,
        mode: get().viewMode,
        combat: get().combat,
        lastRoll: rolls[0],
        ooc: get().combat.oocWhisper,
      })
    }

    const assistant: ChatMessage = {
      id: crypto.randomUUID(),
      role: get().combat.oocWhisper ? 'gm' : 'assistant',
      speakerId: speaker?.id,
      speakerName: get().combat.oocWhisper ? 'GM Whisper' : speaker?.name ?? 'Narrator',
      content: reply,
      createdAt: Date.now(),
      ooc: get().combat.oocWhisper,
    }

    const memory = get().connectors.find((c) => c.id === 'text-memory')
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
    void memory

    set({
      messages: [...get().messages, assistant],
      cards: newCards.slice(0, 40),
      busy: false,
      activeSpeakerId: get().autoDirector ? speaker?.id ?? null : get().activeSpeakerId,
    })
    window.clearTimeout(persistTimer)
    persistTimer = window.setTimeout(() => void get().persist(), 200)
  },

  continueStory: async () => {
    await get().sendMessage('Continue the scene.', { silent: true })
  },

  applyImportedCards: (cards) => {
    const characters = cards.filter((card) => card.kind !== 'persona').map((card) => cardToCharacter(card))
    const personas = cards.filter((card) => card.kind === 'persona')
    const lore = cards.flatMap(loreToCards)
    set({
      characters: [...characters, ...get().characters],
      cards: [...lore, ...get().cards],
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
      characters: pack.characters.length ? pack.characters : get().characters,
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
    set({ ...sample, hydrated: true, modal: null, composer: '', busy: false, importQueue: [], toast: 'Sample campaign restored.' })
    void get().persist()
    void seedLibraryFromCast()
  },
}))

async function dataUrlToBlob(dataUrl: string): Promise<Blob | undefined> {
  if (!dataUrl.startsWith('data:')) return undefined
  const res = await fetch(dataUrl)
  return res.blob()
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
  const existingPersonas = await listLibrary('personas')
  if (!existingPersonas.length) {
    await saveLibraryItem('personas', {
      id: state.activePersonaId || 'persona-wanderer',
      name: state.personaName || 'Wanderer',
      meta: {
        name: state.personaName || 'Wanderer',
        description: 'A traveler standing before the Ashen Gate.',
        personality: 'Curious and decisive.',
      },
    })
  }
}

async function persistImportedCards(
  cards: ParsedCard[],
  characters: Character[],
  personas: ParsedCard[],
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
    const blob = persona.avatar ? await dataUrlToBlob(persona.avatar) : undefined
    await saveLibraryItem('personas', {
      name: persona.name,
      meta: {
        name: persona.name,
        description: persona.fields.description ?? '',
        personality: persona.fields.personality ?? '',
        appearance: persona.fields.appearance ?? '',
        greeting: persona.greetings[0] ?? '',
      },
      blob,
      imageName: blob ? 'portrait.png' : undefined,
    })
  }
  void cards
}
