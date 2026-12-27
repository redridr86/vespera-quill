import type { AppSnapshot, Character, ChatSession, ConnectorConfig, Persona } from '../types'
import { createSampleSnapshot, SAMPLE_PERSONA } from '../data/sample'
import { defaultConnectors } from './ai'
import { defaultImageSettings, ensureImageSettings } from './imageSettings'
import { emptyGameStats, ensureGameStats } from './gameStats'
import { ensureChatSheets } from './chats'
import { migrateChatMessages } from './swipeImages'
import { refreshChatGreetingMessages } from './greetings'
import { createDefaultVesperaPreset } from './marinaraPreset'
import { DEFAULT_WEB_SEARCH } from './chatSearch'
import { sheetFromCharacter, sheetFromPersona } from './sheets'
import { migrateCreatorNotesTitle } from './cardDisplay'
import { reimportEmptyLorebooks } from './lorebooks'
import { ensureIllustratorSettings } from './illustrator/defaults'
import { ensureAppSettings, ensureChatAgents } from './appSettings'
import { defaultSceneState } from './agentsRuntime'
import { ensureCharacterFolders } from './chatFolders'

export function defaultPersona(id = 'persona-wanderer', name = 'Wanderer'): Persona {
  return {
    ...SAMPLE_PERSONA,
    id,
    name,
    gameStats: ensureGameStats(SAMPLE_PERSONA.gameStats),
  }
}

function migrateCharacter(character: Character): Character {
  return migrateCreatorNotesTitle({
    ...character,
    alternateGreetings: character.alternateGreetings ?? [],
    loreIds: character.loreIds ?? [],
    outfits: character.outfits ?? [],
    gameStats: ensureGameStats(character.gameStats),
  })
}

function migrateConnector(connector: ConnectorConfig): ConnectorConfig {
  if (connector.kind !== 'image') return connector
  return {
    ...connector,
    name: connector.name ?? connector.label,
    image: ensureImageSettings(connector),
  }
}

function fallbackChat(saved: Partial<AppSnapshot>, characters: Character[], personas: Persona[]): ChatSession {
  const persona = personas[0] ?? defaultPersona(saved.activePersonaId, saved.personaName)
  const chat: ChatSession = {
    id: saved.activeChatId || 'chat-ashen-gate',
    title: saved.sceneTitle || 'The Ashen Gate',
    mode: saved.viewMode ?? 'novel',
    premise: '',
    personaId: persona.id,
    characterIds: characters.filter((character) => character.inScene).map((character) => character.id),
    ruleset: 'dnd-5.2.1',
    messages: refreshChatGreetingMessages({
      id: saved.activeChatId || 'chat-ashen-gate',
      title: saved.sceneTitle || 'The Ashen Gate',
      mode: saved.viewMode ?? 'novel',
      premise: '',
      personaId: persona.id,
      characterIds: characters.filter((character) => character.inScene).map((character) => character.id),
      ruleset: 'dnd-5.2.1',
      messages: migrateChatMessages(saved.messages ?? []),
      sheets: {},
      trackerByOwner: {},
      sceneTitle: saved.sceneTitle || 'The Ashen Gate',
      sceneBackdrop: saved.sceneBackdrop || 'northmarch',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    }, characters, personas).messages,
    sheets: {},
    trackerByOwner: {},
    sceneTitle: saved.sceneTitle || 'The Ashen Gate',
    sceneBackdrop: saved.sceneBackdrop || 'northmarch',
    createdAt: Date.now(),
    updatedAt: Date.now(),
  }
  return ensureChatSheets(chat, characters, personas)
}

export function migrateSnapshot(saved: Partial<AppSnapshot> | null): AppSnapshot {
  const sample = createSampleSnapshot()
  if (!saved) return sample
  const characters = (saved.characters?.length ? saved.characters : sample.characters).map(migrateCharacter)
  const personas = (saved.personas?.length ? saved.personas : [defaultPersona(saved.activePersonaId, saved.personaName)]).map((persona) => ({
    ...defaultPersona(persona.id, persona.name),
    ...persona,
    gameStats: ensureGameStats(persona.gameStats),
    alternateGreetings: persona.alternateGreetings ?? [],
    loreIds: persona.loreIds ?? [],
    outfits: persona.outfits ?? [],
    tags: persona.tags ?? [],
  })).map((persona) => migrateCreatorNotesTitle(persona))
  const connectors = (saved.connectors?.length ? saved.connectors : defaultConnectors()).map(migrateConnector)
  if (!connectors.some((connector) => connector.kind === 'image' && connector.image)) {
    connectors.push(...defaultConnectors().filter((connector) => connector.kind === 'image').map(migrateConnector))
  }
  if (!connectors.some((connector) => connector.id === 'text-agent')) {
    const agent = defaultConnectors().find((connector) => connector.id === 'text-agent')
    if (agent) connectors.push(agent)
  }
  const chats = (saved.chats?.length ? saved.chats : [fallbackChat(saved, characters, personas)]).map((chat) =>
    ensureChatSheets(
      {
        ...chat,
        sheets: chat.sheets ?? {},
        trackerByOwner: chat.trackerByOwner ?? {},
        characterIds: chat.characterIds ?? characters.filter((c) => c.inScene).map((c) => c.id),
        messages: refreshChatGreetingMessages({ ...chat, messages: migrateChatMessages(chat.messages ?? []) }, characters, personas).messages,
        playMode: chat.playMode ?? 'roleplay',
        presetChoices: chat.presetChoices ?? {},
        webSearchEnabled: Boolean(chat.webSearchEnabled),
        lorebookIds: chat.lorebookIds ?? [],
        lorebookSetIds: chat.lorebookSetIds ?? [],
        greetingIndex: chat.greetingIndex ?? 0,
        lorebookRuntime: chat.lorebookRuntime ?? {},
        illustrator: chat.illustrator ?? {},
        illustratorRuntime: chat.illustratorRuntime ?? { messagesSinceImage: 0 },
        agents: ensureChatAgents(chat.agents),
        quests: chat.quests ?? [],
        relationships: chat.relationships ?? [],
        sceneState: chat.sceneState ?? defaultSceneState(),
        cyoaChoices: chat.cyoaChoices ?? [],
        diceHistory: chat.diceHistory ?? [],
        partyControl: chat.partyControl ?? 'all',
        dmStrictness: chat.dmStrictness ?? 'slider',
        dmSlider: chat.dmSlider ?? 60,
        lastActiveLore: chat.lastActiveLore ?? [],
        messagesSinceSummary: chat.messagesSinceSummary ?? 0,
        folderId: chat.folderId ?? null,
        parentChatId: chat.parentChatId ?? null,
      },
      characters,
      personas,
    ),
  )
  const activeChatId = chats.some((chat) => chat.id === saved.activeChatId) ? saved.activeChatId! : chats[0].id
  const active = chats.find((chat) => chat.id === activeChatId) ?? chats[0]
  const layout = {
    ...sample.layout,
    ...saved.layout,
    leftTab: saved.layout?.leftTab ?? sample.layout.leftTab,
  }

  return {
    ...sample,
    ...saved,
    characters,
    personas,
    chats,
    activeChatId: active.id,
    messages: active.messages,
    viewMode: active.mode,
    connectors,
    srdOverrides: saved.srdOverrides ?? [],
    compendiumArt: saved.compendiumArt ?? {},
    compendiumDockOpen: Boolean(saved.compendiumDockOpen),
    compendiumDockWidth: saved.compendiumDockWidth ?? 560,
    compendiumSearch: {
      engine: saved.compendiumSearch?.engine ?? 'google',
      customUrl: saved.compendiumSearch?.customUrl ?? 'https://www.google.com/search?q={query}',
      lilWebhookUrl: saved.compendiumSearch?.lilWebhookUrl ?? '',
      lilUseTextConnector: Boolean(saved.compendiumSearch?.lilUseTextConnector),
    },
    homebrew: saved.homebrew ?? [],
    layout,
    personaName: personas.find((persona) => persona.id === (saved.activePersonaId ?? active.personaId))?.name ?? personas[0].name,
    activePersonaId: saved.activePersonaId ?? active.personaId,
    selectedSheetOwnerId: saved.selectedSheetOwnerId ?? active.personaId,
    sceneTitle: active.sceneTitle,
    sceneBackdrop: active.portraitUrl || active.sceneBackdrop,
    lorebooks: reimportEmptyLorebooks(saved.lorebooks ?? []),
    lorebookBindings: saved.lorebookBindings ?? [],
    lorebookSets: saved.lorebookSets ?? [],
    editingLorebookId: saved.editingLorebookId ?? null,
    chatPresets: saved.chatPresets?.length ? saved.chatPresets : [createDefaultVesperaPreset()],
    activeChatPresetId: saved.activeChatPresetId || (saved.chatPresets?.length ? saved.chatPresets[0].id : 'vespera-default-preset'),
    webSearch: {
      ...DEFAULT_WEB_SEARCH,
      ...(saved.webSearch ?? {}),
    },
    demoMode: saved.demoMode ?? true,
    illustrator: ensureIllustratorSettings(saved.illustrator),
    appSettings: ensureAppSettings(saved.appSettings),
    chatFolders: ensureCharacterFolders(saved.chatFolders ?? [], characters),
    backgrounds: saved.backgrounds ?? [],
    worldMaps: saved.worldMaps ?? {},
    sheetDockOpen: Boolean(saved.sheetDockOpen),
    sheetDockWidth: saved.sheetDockWidth ?? 520,
    sheetFullView: Boolean(saved.sheetFullView),
    sheetOwnerId: saved.sheetOwnerId ?? saved.selectedSheetOwnerId ?? active.personaId,
  }
}

export function startingSheetMap(characters: Character[], personas: Persona[]) {
  return {
    characters: characters.map((character) => ({
      id: character.id,
      sheets: {
        'dnd-5.2.1': character.gameStats?.startingSheets['dnd-5.2.1'] ?? sheetFromCharacter(character, 'dnd-5.2.1'),
        'dnd-5.1': character.gameStats?.startingSheets['dnd-5.1'] ?? sheetFromCharacter(character, 'dnd-5.1'),
      },
    })),
    personas: personas.map((persona) => ({
      id: persona.id,
      sheets: {
        'dnd-5.2.1': persona.gameStats.startingSheets['dnd-5.2.1'] ?? sheetFromPersona(persona, 'dnd-5.2.1'),
        'dnd-5.1': persona.gameStats.startingSheets['dnd-5.1'] ?? sheetFromPersona(persona, 'dnd-5.1'),
      },
    })),
  }
}

export { emptyGameStats, defaultImageSettings }
