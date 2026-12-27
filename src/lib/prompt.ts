import type { AiDials, Character, ChatMessage, ChatPreset, ChatSession, CombatState, GmStyleId, Persona, PowerUserSettings, StoryCard, World } from '../types'
import { buildWhoKnowsWhatBlock } from './memory'
import { gameStatsPromptBlock } from './gameStats'
import { lorebookPromptBlock, stackLorebooks } from './lorebooks'
import type { Lorebook, LorebookBinding } from '../types'
import { assemblePresetPrompt } from './marinaraPreset'
import { displayMessage } from './swipeImages'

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
  preset?: ChatPreset | null
  searchContext?: string
}): { system: string; messages: { role: 'system' | 'user' | 'assistant'; content: string }[] } {
  const { world, speaker, cast, cards, messages, dials, powerUser, combat, personaName, persona, chat, userText } = options
  const presetBlock = options.preset
    ? assemblePresetPrompt({
      preset: options.preset,
      playMode: chat?.playMode ?? 'roleplay',
      choices: chat?.presetChoices,
      storySettings: chat?.premise,
    })
    : ''
  const stacked = lorebookPromptBlock(stackLorebooks({
    lorebooks: options.lorebooks ?? [],
    bindings: options.lorebookBindings ?? [],
    worldId: world.id,
    characterIds: [persona?.id, speaker?.id, ...cast.filter((c) => c.inScene).map((c) => c.id)].filter((id): id is string => Boolean(id)),
    haystack: `${userText}\n${messages.slice(-8).map((m) => m.content).join('\n')}`,
  }))
  const sceneCast = cast.filter((c) => c.inScene).map((c) => `${c.name} (${c.title})`).join(', ')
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
    `Cast in scene: ${sceneCast || 'none'}.`,
    combatBlock,
    statsBlocks.join('\n'),
    memory,
    stacked,
    options.searchContext ?? '',
    'If a roll is required, ask the table or wait for the honest dice roller. Do not fabricate totals.',
  ].filter(Boolean).join('\n\n')

  const history = messages.slice(-Math.max(4, Math.floor(powerUser.contextBudget / 400))).map((message) => {
    const visible = displayMessage(message)
    return {
      role: (visible.role === 'user' ? 'user' : 'assistant') as 'user' | 'assistant',
      content: `${visible.speakerName}: ${visible.content}`,
    }
  })

  return {
    system,
    messages: [{ role: 'system', content: system }, ...history, { role: 'user', content: userText }],
  }
}
