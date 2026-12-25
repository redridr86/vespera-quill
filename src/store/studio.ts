import { create } from 'zustand'
import type {
  AiDials,
  BibleCard,
  Campaign,
  Character,
  ChatMessage,
  ConnectorConfig,
  ContentBoundary,
  DualModelRouting,
  GmStyleId,
  HomebrewEntry,
  ImportPreview,
  LayoutPreset,
  LayoutState,
  LeftTab,
  Persona,
  PowerUserSettings,
  RightTab,
  RulesetId,
  SearchHit,
  ThemeId,
  ViewMode,
  World,
  WorldPack,
} from '../types'
import { DEFAULT_LAYOUT, DEFAULT_POWER } from '../types'
import { defaultConnectors } from '../data/providers'
import { SAMPLE_CAMPAIGNS, SAMPLE_PACK, SAMPLE_PERSONA, SAMPLE_WORLD } from '../data/sample'
import { storage, STORAGE_KEY } from '../lib/storage'
import { uid } from '../lib/ids'
import { findDiceExpressions, rollDice } from '../lib/dice'
import { chooseSpeaker, demoReply } from '../lib/demo'
import { generateLiveReply, searchWeb, fetchPackUrl, testConnector } from '../lib/ai'
import { buildSystemPrompt } from '../lib/prompt'
import { extractKeywordsFromText } from '../lib/bible'
import { previewToCharacter, previewToPersona } from '../lib/cards'
import { isWorldPack, worldToPack } from '../lib/packs'
import { findMonster } from '../lib/srd'

export interface StudioState {
  hydrated: boolean
  worlds: World[]
  campaigns: Campaign[]
  personas: Persona[]
  packs: WorldPack[]
  activeWorldId: string
  activeCampaignId: string
  viewMode: ViewMode
  theme: ThemeId
  layout: LayoutState
  presets: LayoutPreset[]
  connectors: ConnectorConfig[]
  routing: DualModelRouting
  power: PowerUserSettings
  autoDirector: boolean
  cuedCharacterId: string | null
  selectedCharacterId: string
  composer: string
  busy: boolean
  error: string | null
  braveKey: string
  tavilyKey: string
  searchHits: SearchHit[]
  importQueue: ImportPreview[]
  hydrate: () => Promise<void>
  persist: () => Promise<void>
  setViewMode: (mode: ViewMode) => void
  setTheme: (theme: ThemeId) => void
  setLayout: (patch: Partial<LayoutState>) => void
  setLeftTab: (tab: LeftTab) => void
  setRightTab: (tab: RightTab) => void
  setComposer: (value: string) => void
  setSelectedCharacter: (id: string) => void
  cueCharacter: (id: string) => void
  setAutoDirector: (value: boolean) => void
  updateDials: (patch: Partial<AiDials>) => void
  updatePower: (patch: Partial<PowerUserSettings>) => void
  setGmStyle: (style: GmStyleId) => void
  setRuleset: (ruleset: RulesetId) => void
  setContentBoundary: (boundary: ContentBoundary) => void
  updateCharacter: (id: string, patch: Partial<Character>) => void
  toggleScene: (id: string) => void
  updateBible: (id: string, patch: Partial<BibleCard>) => void
  addBibleCard: (card?: Partial<BibleCard>) => void
  addHomebrew: (entry: Omit<HomebrewEntry, 'id'>) => void
  sendMessage: (text?: string) => Promise<void>
  continueStory: () => Promise<void>
  rollExpression: (expression: string, label?: string, vs?: number) => void
  startCombat: () => void
  endCombat: () => void
  nextTurn: () => void
  toggleOoc: () => void
  applyDamage: (combatantId: string, amount: number) => void
  savePreset: (name: string) => void
  applyPreset: (id: string) => void
  exportPresets: () => LayoutPreset[]
  importPresets: (presets: LayoutPreset[]) => void
  updateConnector: (id: string, patch: Partial<ConnectorConfig>) => void
  pingConnector: (id: string) => Promise<string>
  setRouting: (patch: Partial<DualModelRouting>) => void
  setSearchKeys: (braveKey: string, tavilyKey: string) => void
  runSearch: (query: string) => Promise<void>
  loadPackFromUrl: (url: string) => Promise<void>
  activatePack: (id: string) => void
  importPack: (pack: WorldPack) => void
  exportActivePack: () => WorldPack
  queueImport: (preview: ImportPreview) => void
  updateImport: (index: number, patch: Partial<ImportPreview['mapped']>) => void
  commitImports: () => void
  clearImports: () => void
  resetSample: () => void
}

interface PersistShape {
  worlds: World[]
  campaigns: Campaign[]
  personas: Persona[]
  packs: WorldPack[]
  activeWorldId: string
  activeCampaignId: string
  viewMode: ViewMode
  theme: ThemeId
  layout: LayoutState
  presets: LayoutPreset[]
  connectors: ConnectorConfig[]
  routing: DualModelRouting
  power: PowerUserSettings
  autoDirector: boolean
  selectedCharacterId: string
  braveKey: string
  tavilyKey: string
}

function snapshot(state: StudioState): PersistShape {
  return {
    worlds: state.worlds,
    campaigns: state.campaigns,
    personas: state.personas,
    packs: state.packs,
    activeWorldId: state.activeWorldId,
    activeCampaignId: state.activeCampaignId,
    viewMode: state.viewMode,
    theme: state.theme,
    layout: state.layout,
    presets: state.presets,
    connectors: state.connectors,
    routing: state.routing,
    power: state.power,
    autoDirector: state.autoDirector,
    selectedCharacterId: state.selectedCharacterId,
    braveKey: state.braveKey,
    tavilyKey: state.tavilyKey,
  }
}

function activeWorld(state: StudioState): World {
  return state.worlds.find((w) => w.id === state.activeWorldId) ?? state.worlds[0]!
}

function patchWorld(worlds: World[], id: string, updater: (world: World) => World): World[] {
  return worlds.map((world) => (world.id === id ? updater(world) : world))
}

const initialConnectors = defaultConnectors()

export const useStudio = create<StudioState>((set, get) => ({
  hydrated: false,
  worlds: [SAMPLE_WORLD],
  campaigns: SAMPLE_CAMPAIGNS,
  personas: [SAMPLE_PERSONA],
  packs: [SAMPLE_PACK],
  activeWorldId: SAMPLE_WORLD.id,
  activeCampaignId: SAMPLE_CAMPAIGNS[0]!.id,
  viewMode: 'novel',
  theme: 'vespera-midnight',
  layout: { ...DEFAULT_LAYOUT },
  presets: [
    {
      id: 'preset_novel',
      name: 'Novel Desk',
      viewMode: 'novel',
      theme: 'vespera-midnight',
      layout: { ...DEFAULT_LAYOUT },
    },
    {
      id: 'preset_vn',
      name: 'Moonlit Stage',
      viewMode: 'visual-novel',
      theme: 'velvet-dusk',
      layout: { ...DEFAULT_LAYOUT, leftTab: 'cast', rightTab: 'dials' },
    },
  ],
  connectors: initialConnectors,
  routing: { creativeConnectorId: 'demo', memoryConnectorId: 'demo' },
  power: { ...DEFAULT_POWER },
  autoDirector: true,
  cuedCharacterId: null,
  selectedCharacterId: 'char_garrick',
  composer: '',
  busy: false,
  error: null,
  braveKey: '',
  tavilyKey: '',
  searchHits: [],
  importQueue: [],

  hydrate: async () => {
    try {
      const raw = await storage.get(STORAGE_KEY)
      if (raw) {
        const data = JSON.parse(raw) as PersistShape
        set({ ...data, hydrated: true })
        return
      }
    } catch {
      // keep sample data
    }
    set({ hydrated: true })
  },

  persist: async () => {
    await storage.set(STORAGE_KEY, JSON.stringify(snapshot(get())))
  },

  setViewMode: (mode) => {
    set({ viewMode: mode })
    void get().persist()
  },
  setTheme: (theme) => {
    set({ theme })
    void get().persist()
  },
  setLayout: (patch) => {
    set({ layout: { ...get().layout, ...patch } })
    void get().persist()
  },
  setLeftTab: (tab) => get().setLayout({ leftTab: tab, leftCollapsed: false }),
  setRightTab: (tab) => get().setLayout({ rightTab: tab, rightCollapsed: false }),
  setComposer: (value) => set({ composer: value }),
  setSelectedCharacter: (id) => set({ selectedCharacterId: id }),
  cueCharacter: (id) => set({ cuedCharacterId: id, selectedCharacterId: id }),
  setAutoDirector: (value) => set({ autoDirector: value }),
  updateDials: (patch) => {
    const id = get().activeWorldId
    set({
      worlds: patchWorld(get().worlds, id, (world) => ({ ...world, dials: { ...world.dials, ...patch } })),
    })
    void get().persist()
  },
  updatePower: (patch) => {
    set({ power: { ...get().power, ...patch } })
    void get().persist()
  },
  setGmStyle: (style) => {
    const id = get().activeWorldId
    set({ worlds: patchWorld(get().worlds, id, (world) => ({ ...world, gmStyle: style })) })
    void get().persist()
  },
  setRuleset: (ruleset) => {
    const id = get().activeWorldId
    set({ worlds: patchWorld(get().worlds, id, (world) => ({ ...world, ruleset })) })
    void get().persist()
  },
  setContentBoundary: (boundary) => get().updateDials({ contentBoundary: boundary }),
  updateCharacter: (id, patch) => {
    const worldId = get().activeWorldId
    set({
      worlds: patchWorld(get().worlds, worldId, (world) => ({
        ...world,
        characters: world.characters.map((c) => (c.id === id ? { ...c, ...patch } : c)),
      })),
    })
    void get().persist()
  },
  toggleScene: (id) => {
    const world = activeWorld(get())
    const character = world.characters.find((c) => c.id === id)
    if (!character) return
    get().updateCharacter(id, { activeInScene: !character.activeInScene })
  },
  updateBible: (id, patch) => {
    const worldId = get().activeWorldId
    set({
      worlds: patchWorld(get().worlds, worldId, (world) => ({
        ...world,
        bible: world.bible.map((card) => (card.id === id ? { ...card, ...patch } : card)),
      })),
    })
    void get().persist()
  },
  addBibleCard: (card) => {
    const worldId = get().activeWorldId
    const next: BibleCard = {
      id: uid('bible'),
      type: card?.type ?? 'lore',
      title: card?.title ?? 'New card',
      body: card?.body ?? '',
      keywords: card?.keywords ?? extractKeywordsFromText(card?.title ?? 'New card', card?.body ?? ''),
      state: card?.state ?? 'smart',
      secrets: card?.secrets ?? [],
    }
    set({
      worlds: patchWorld(get().worlds, worldId, (world) => ({ ...world, bible: [next, ...world.bible] })),
    })
    void get().persist()
  },
  addHomebrew: (entry) => {
    const worldId = get().activeWorldId
    set({
      worlds: patchWorld(get().worlds, worldId, (world) => ({
        ...world,
        homebrew: [{ ...entry, id: uid('hb') }, ...world.homebrew],
      })),
    })
    void get().persist()
  },

  rollExpression: (expression, label, vs) => {
    const world = activeWorld(get())
    const actor = world.characters.find((c) => c.id === get().selectedCharacterId)
    const result = rollDice(expression, { label, actor: actor?.name, vs })
    const message: ChatMessage = {
      id: uid('msg'),
      role: 'system',
      speakerName: actor?.name ?? 'Dice',
      speakerId: actor?.id,
      content: label ?? expression,
      timestamp: Date.now(),
      roll: result,
    }
    set({
      worlds: patchWorld(get().worlds, world.id, (w) => ({ ...w, messages: [...w.messages, message] })),
    })
    void get().persist()
  },

  sendMessage: async (text) => {
    const content = (text ?? get().composer).trim()
    if (!content || get().busy) return
    const state = get()
    const world = activeWorld(state)
    const expressions = findDiceExpressions(content)
    let lastRoll = undefined as ReturnType<typeof rollDice> | undefined
    const messages = [...world.messages]
    if (world.combat.oocWhisper) {
      messages.push({
        id: uid('msg'),
        role: 'ooc',
        speakerName: 'OOC Whisper',
        content,
        timestamp: Date.now(),
      })
    } else {
      messages.push({
        id: uid('msg'),
        role: 'user',
        speakerName: state.personas[0]?.name ?? 'You',
        content,
        timestamp: Date.now(),
      })
    }
    for (const expr of expressions) {
      lastRoll = rollDice(expr, { actor: state.personas[0]?.name, label: 'Player roll' })
      messages.push({
        id: uid('msg'),
        role: 'system',
        speakerName: 'Dice',
        content: expr,
        timestamp: Date.now(),
        roll: lastRoll,
      })
    }
    set({
      busy: true,
      composer: '',
      error: null,
      worlds: patchWorld(state.worlds, world.id, (w) => ({ ...w, messages })),
    })

    try {
      const speaker = state.autoDirector || state.cuedCharacterId
        ? chooseSpeaker({ ...world, messages }, state.cuedCharacterId)
        : world.characters.find((c) => c.id === state.selectedCharacterId)
      const connector = state.connectors.find((c) => c.id === state.routing.creativeConnectorId) ?? state.connectors[0]!
      const persona = state.personas.find((p) => p.id === world.personaId)
      let reply: string
      const useDemo = connector.id === 'demo' || (!connector.local && !connector.apiKey && connector.id !== 'ollama' && connector.id !== 'koboldcpp' && connector.id !== 'lmstudio' && connector.id !== 'llamacpp' && connector.id !== 'openai-compat')
      if (useDemo) {
        await new Promise((r) => setTimeout(r, 450))
        reply = demoReply({ ...world, messages }, content, speaker, lastRoll)
      } else {
        const system = buildSystemPrompt({ ...world, messages }, speaker, persona, state.power)
        const honest = lastRoll ? `\n\nHonest dice result (do not invent another): ${lastRoll.expression} = ${lastRoll.total}` : ''
        reply = await generateLiveReply(connector, system, messages, content + honest, state.power)
        if (!reply) reply = demoReply({ ...world, messages }, content, speaker, lastRoll)
      }
      const replyMsg: ChatMessage = {
        id: uid('msg'),
        role: 'assistant',
        speakerId: speaker?.id,
        speakerName: speaker?.name ?? 'Narrator',
        content: reply,
        timestamp: Date.now(),
      }
      const latest = activeWorld(get())
      set({
        worlds: patchWorld(get().worlds, latest.id, (w) => ({ ...w, messages: [...w.messages, replyMsg] })),
        cuedCharacterId: null,
        busy: false,
      })
      void get().persist()
    } catch (error) {
      const speaker = chooseSpeaker(activeWorld(get()), get().cuedCharacterId)
      const fallback = demoReply(activeWorld(get()), content, speaker, lastRoll)
      set({
        error: error instanceof Error ? `${error.message} Falling back to the demo narrator.` : 'Live model failed. Demo narrator continued the scene.',
        worlds: patchWorld(get().worlds, get().activeWorldId, (w) => ({
          ...w,
          messages: [
            ...w.messages,
            {
              id: uid('msg'),
              role: 'assistant',
              speakerId: speaker?.id,
              speakerName: speaker?.name ?? 'Narrator',
              content: fallback,
              timestamp: Date.now(),
            },
          ],
        })),
        busy: false,
        cuedCharacterId: null,
      })
      void get().persist()
    }
  },

  continueStory: async () => {
    await get().sendMessage('Continue the story.')
  },

  startCombat: () => {
    const world = activeWorld(get())
    const party = world.characters.filter((c) => c.activeInScene && c.role !== 'enemy')
    const enemies = world.characters.filter((c) => c.role === 'enemy')
    const order = [...party, ...enemies]
      .map((c) => {
        const init = rollDice(`1d20${c.initiativeBonus >= 0 ? '+' : ''}${c.initiativeBonus}`, { actor: c.name, label: 'Initiative' })
        return {
          id: uid('cmb'),
          characterId: c.id,
          name: c.name,
          initiative: init.total,
          hp: c.hp,
          maxHp: c.maxHp,
          ac: c.ac,
          isEnemy: c.role === 'enemy',
          conditions: [...c.conditions],
        }
      })
      .sort((a, b) => b.initiative - a.initiative)
    const intro: ChatMessage = {
      id: uid('msg'),
      role: 'narrator',
      speakerName: 'Combat',
      content: `Tactical combat begins at ${world.location}. Initiative is rolled honestly in code.`,
      timestamp: Date.now(),
    }
    set({
      viewMode: get().viewMode,
      layout: { ...get().layout, rightTab: 'combat', rightCollapsed: false },
      worlds: patchWorld(get().worlds, world.id, (w) => ({
        ...w,
        combat: { active: true, round: 1, turnIndex: 0, order, oocWhisper: false },
        messages: [...w.messages, intro],
        characters: w.characters.map((c) => (c.role === 'enemy' ? { ...c, activeInScene: true } : c)),
      })),
    })
    void get().persist()
  },
  endCombat: () => {
    const world = activeWorld(get())
    set({
      worlds: patchWorld(get().worlds, world.id, (w) => ({
        ...w,
        combat: { ...w.combat, active: false },
      })),
    })
    void get().persist()
  },
  nextTurn: () => {
    const world = activeWorld(get())
    if (!world.combat.active || !world.combat.order.length) return
    const nextIndex = (world.combat.turnIndex + 1) % world.combat.order.length
    const round = nextIndex === 0 ? world.combat.round + 1 : world.combat.round
    set({
      worlds: patchWorld(get().worlds, world.id, (w) => ({
        ...w,
        combat: { ...w.combat, turnIndex: nextIndex, round },
      })),
    })
  },
  toggleOoc: () => {
    const world = activeWorld(get())
    set({
      worlds: patchWorld(get().worlds, world.id, (w) => ({
        ...w,
        combat: { ...w.combat, oocWhisper: !w.combat.oocWhisper },
      })),
    })
  },
  applyDamage: (combatantId, amount) => {
    const world = activeWorld(get())
    set({
      worlds: patchWorld(get().worlds, world.id, (w) => ({
        ...w,
        combat: {
          ...w.combat,
          order: w.combat.order.map((c) => (c.id === combatantId ? { ...c, hp: Math.max(0, c.hp - amount) } : c)),
        },
        characters: w.characters.map((ch) => {
          const combatant = w.combat.order.find((c) => c.id === combatantId)
          if (combatant?.characterId === ch.id) return { ...ch, hp: Math.max(0, ch.hp - amount) }
          return ch
        }),
      })),
    })
    void get().persist()
  },

  savePreset: (name) => {
    const preset: LayoutPreset = {
      id: uid('preset'),
      name,
      viewMode: get().viewMode,
      theme: get().theme,
      layout: { ...get().layout },
    }
    set({ presets: [preset, ...get().presets] })
    void get().persist()
  },
  applyPreset: (id) => {
    const preset = get().presets.find((p) => p.id === id)
    if (!preset) return
    set({ viewMode: preset.viewMode, theme: preset.theme, layout: { ...preset.layout } })
    void get().persist()
  },
  exportPresets: () => get().presets,
  importPresets: (presets) => {
    set({ presets: [...presets, ...get().presets] })
    void get().persist()
  },
  updateConnector: (id, patch) => {
    set({ connectors: get().connectors.map((c) => (c.id === id ? { ...c, ...patch } : c)) })
    void get().persist()
  },
  pingConnector: async (id) => {
    const connector = get().connectors.find((c) => c.id === id)
    if (!connector) return 'Unknown connector'
    const status = await testConnector(connector)
    return status.message
  },
  setRouting: (patch) => {
    set({ routing: { ...get().routing, ...patch } })
    void get().persist()
  },
  setSearchKeys: (braveKey, tavilyKey) => {
    set({ braveKey, tavilyKey })
    void get().persist()
  },
  runSearch: async (query) => {
    try {
      const hits = await searchWeb(query, get().braveKey, get().tavilyKey)
      set({ searchHits: hits, error: null })
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Search failed', searchHits: [] })
    }
  },
  loadPackFromUrl: async (url) => {
    const data = await fetchPackUrl(url)
    if (!isWorldPack(data)) throw new Error('URL did not return a Vespera Quill world pack')
    get().importPack(data)
  },
  activatePack: (id) => {
    const pack = get().packs.find((p) => p.id === id)
    if (!pack) return
    const world = activeWorld(get())
    set({
      worlds: patchWorld(get().worlds, world.id, (w) => ({
        ...w,
        name: pack.name,
        tagline: pack.description,
        ruleset: pack.ruleset,
        characters: pack.characters,
        bible: pack.bible,
        homebrew: pack.homebrew,
      })),
    })
    void get().persist()
  },
  importPack: (pack) => {
    set({ packs: [pack, ...get().packs.filter((p) => p.id !== pack.id)] })
    void get().persist()
  },
  exportActivePack: () => worldToPack(activeWorld(get())),
  queueImport: (preview) => set({ importQueue: [...get().importQueue, preview] }),
  updateImport: (index, patch) => {
    set({
      importQueue: get().importQueue.map((item, i) => (i === index ? { ...item, mapped: { ...item.mapped, ...patch } } : item)),
    })
  },
  commitImports: () => {
    const world = activeWorld(get())
    const characters = [...world.characters]
    const personas = [...get().personas]
    const bible = [...world.bible]
    for (const preview of get().importQueue) {
      if (preview.kind === 'persona') personas.push(previewToPersona(preview))
      else characters.push(previewToCharacter(preview))
      for (const lore of preview.loreEntries) {
        bible.push({
          id: uid('bible'),
          type: 'lore',
          title: lore.title,
          body: lore.body,
          keywords: lore.keywords,
          state: 'smart',
          secrets: [],
        })
      }
    }
    set({
      personas,
      importQueue: [],
      worlds: patchWorld(get().worlds, world.id, (w) => ({ ...w, characters, bible })),
    })
    void get().persist()
  },
  clearImports: () => set({ importQueue: [] }),
  resetSample: () => {
    set({
      worlds: [SAMPLE_WORLD],
      campaigns: SAMPLE_CAMPAIGNS,
      personas: [SAMPLE_PERSONA],
      packs: [SAMPLE_PACK],
      activeWorldId: SAMPLE_WORLD.id,
      selectedCharacterId: 'char_garrick',
    })
    void get().persist()
  },
}))

export function useActiveWorld(): World {
  return useStudio((s) => s.worlds.find((w) => w.id === s.activeWorldId) ?? s.worlds[0]!)
}

export function spawnMonsterByName(name: string): Character | null {
  const monster = findMonster(name)
  if (!monster) return null
  return {
    id: uid('enemy'),
    name: monster.name,
    title: `${monster.type} · CR ${monster.cr}`,
    role: 'enemy',
    species: monster.type,
    className: 'Monster',
    level: Math.max(1, Math.round(monster.cr)),
    hp: monster.hp,
    maxHp: monster.hp,
    tempHp: 0,
    ac: monster.ac,
    initiativeBonus: 0,
    proficiency: 2,
    abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
    spellSlots: [],
    conditions: [],
    inventory: [],
    personality: '',
    appearance: '',
    backstory: '',
    description: monster.actions.map((a) => a.name).join(', '),
    scenario: '',
    firstMessage: '',
    exampleDialogue: '',
    systemPrompt: '',
    tags: ['srd', 'monster'],
    avatarHue: 0,
    activeInScene: true,
  }
}
