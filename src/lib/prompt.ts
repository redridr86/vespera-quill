import type { AiDials, Character, ChatMessage, ChatPreset, ChatSession, CombatState, GmStyleId, Persona, PowerUserSettings, StoryCard, World } from '../types'
import { buildWhoKnowsWhatBlock } from './memory'
import { gameStatsPromptBlock } from './gameStats'
import { activateLorebooks, formatLoreEntries } from './lorebookActivate'
import type { Lorebook, LorebookBinding, LorebookSet } from '../types'
import { assemblePresetPrompt } from './marinaraPreset'
import { displayMessage } from './swipeImages'
import { assembleDmBlock } from './dmPrompt'
import { chatAgents } from './agentsRuntime'

const GM_STYLES: Record<GmStyleId, string> = {
  cinematic: 'GM Style: Cinematic Storyteller. Paint vivid scenes, strong sensory detail, and dramatic turns.',
  gritty: 'GM Style: Gritty Tactician. Keep consequences sharp, resources scarce, and tactics meaningful.',
  tabletop: 'GM Style: Classic Tabletop Referee. Be fair, rules-aware, and transparent about checks.',
  bard: 'GM Style: Whimsical Bard. Favor wonder, humor, and lyrical flourishes without losing the plot.',
}

export function assemblePrompt(options: {
  world: World
  speaker: Character | null
  cast: Character[]
  cards: StoryCard[]
  messages: ChatMessage[]
  dials: AiDials
  powerUser: PowerUserSettings
  combat: CombatState
  personaName: string
  persona?: Persona | null
  chat?: ChatSession | null
  userText: string
  lorebooks?: Lorebook[]
  lorebookBindings?: LorebookBinding[]
  lorebookSets?: LorebookSet[]
  preset?: ChatPreset | null
  searchContext?: string
  semanticScores?: Record<string, { matched: boolean; score: number }>
  semanticThreshold?: number
}): { system: string; messages: { role: 'system' | 'user' | 'assistant'; content: string }[]; lorebookRuntime?: ChatSession['lorebookRuntime'] } {
  const { world, speaker, cast, cards, messages, dials, powerUser, combat, personaName, persona, chat, userText } = options
  const presetBlock = options.preset
    ? assemblePresetPrompt({
      preset: options.preset,
      playMode: chat?.playMode ?? 'roleplay',
      choices: chat?.presetChoices,
      storySettings: chat?.premise,
    })
    : ''
  const chatCast = chat
    ? cast.filter((character) => chat.characterIds.includes(character.id))
    : cast.filter((character) => character.inScene)
  const lore = activateLorebooks({
    lorebooks: options.lorebooks ?? [],
    bindings: options.lorebookBindings ?? [],
    worldId: world.id,
    characters: chatCast,
    persona,
    chat,
    messages,
    userText,
    sets: options.lorebookSets,
    semanticScores: options.semanticScores,
    semanticThreshold: options.semanticThreshold,
  })
  const beforeChar = formatLoreEntries(lore.beforeChar)
  const afterChar = formatLoreEntries(lore.afterChar)
  const sceneCast = chatCast.map((c) => `${c.name}${c.title ? ` (${c.title})` : ''}`).join(', ')
  const memory = buildWhoKnowsWhatBlock(cards, speaker, `${userText}\n${messages.slice(-8).map((m) => m.content).join('\n')}`)
  const combatBlock = combat.active
    ? `Combat is active, round ${combat.round}. Turn order: ${combat.order.map((c) => `${c.name} ${c.hp}/${c.maxHp} HP`).join('; ')}.`
    : 'The scene is not in tactical combat.'
  const statsBlocks = [
    persona ? gameStatsPromptBlock(persona, chat?.trackerByOwner[persona.id]) : '',
    ...cast.filter((c) => c.inScene).map((character) => gameStatsPromptBlock(character, chat?.trackerByOwner[character.id])),
  ].filter(Boolean)

  const system = [
    presetBlock || powerUser.systemOverride.trim() || 'You are the Vespera Quill story engine. Stay in the active scene and never invent dice totals.',
    GM_STYLES[world.gmStyle],
    `World: ${world.name}. Ruleset: ${chat?.ruleset ?? world.ruleset}. Content boundary: ${dials.contentBoundary}.`,
    `Pacing ${dials.pacing}/100, prose richness ${dials.prose}/100, GM strictness ${dials.gmStrictness}/100, drama ${dials.drama}/100.`,
    `Reply length ${dials.replyLength}/100, narration vs dialogue ${dials.narrationVsDialogue}/100.`,
    `Player persona: ${personaName}. Active speaker cue: ${speaker?.name ?? 'Auto-Director'}.`,
    beforeChar,
    `Cast in scene: ${sceneCast || 'none'}.`,
    afterChar,
    combatBlock,
    statsBlocks.join('\n'),
    memory,
    options.searchContext ?? '',
    chat?.chatSummary ? `Running summary:\n${chat.chatSummary}` : '',
    chat?.sceneState ? `Scene state: ${chat.sceneState.location}; ${chat.sceneState.time}; weather ${chat.sceneState.weather}. Present: ${(chat.sceneState.present ?? []).join(', ') || 'unknown'}. Inventory: ${chat.sceneState.inventory || 'unchanged'}.` : '',
    chat?.quests?.length ? `Quest tracker:\n${chat.quests.map((quest) => `- [${quest.status}] ${quest.title}${quest.objectives?.length ? ` (${quest.objectives.join('; ')})` : ''}${quest.notes ? ` — ${quest.notes}` : ''}`).join('\n')}` : '',
    chat?.relationships?.length ? `Relationships:\n${chat.relationships.map((row) => `- ${row.fromName} → ${row.toName}: ${row.label} (${row.score})${row.notes ? ` — ${row.notes}` : ''}`).join('\n')}` : '',
    assembleDmBlock(chat, world),
    chatAgents(chat).cyoa ? 'After the story beat, the studio will offer CYOA choices. Keep the reply playable.' : '',
    'If a roll is required, ask the table or wait for the honest dice roller. Do not fabricate totals.',
  ].filter(Boolean).join('\n\n')

  const history = messages.slice(-Math.max(4, Math.floor(powerUser.contextBudget / 400))).map((message) => {
    const visible = displayMessage(message)
    return {
      role: (visible.role === 'user' ? 'user' : 'assistant') as 'user' | 'assistant',
      content: `${visible.speakerName}: ${visible.content}`,
    }
  })

  const withDepth: { role: 'system' | 'user' | 'assistant'; content: string }[] = [...history]
  for (const item of lore.atDepth) {
    const depth = Math.max(0, item.entry.depth || 4)
    const index = Math.max(0, withDepth.length - depth)
    const role = item.entry.role === 'user' || item.entry.role === 'assistant' ? item.entry.role : 'system'
    withDepth.splice(index, 0, { role, content: item.entry.content })
  }

  return {
    system,
    messages: [{ role: 'system', content: system }, ...withDepth, { role: 'user', content: userText }],
    lorebookRuntime: lore.runtime,
  }
}
