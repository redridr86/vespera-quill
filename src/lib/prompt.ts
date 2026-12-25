import type { AiDials, Character, GmStyleId, Persona, PowerUserSettings, World } from '../types'
import { buildBiblePrompt } from './bible'

const GM_STYLES: Record<GmStyleId, string> = {
  cinematic: 'GM style: Cinematic Storyteller. Paint vivid scenes, linger on emotion, and keep momentum toward dramatic reveals.',
  gritty: 'GM style: Gritty Tactician. Emphasize consequence, positioning, scarce resources, and honest danger.',
  classic: 'GM style: Classic Tabletop Referee. Be fair, rules-aware, and clear about stakes, DCs, and outcomes.',
  whimsical: 'GM style: Whimsical Bard. Keep wonder, wit, and playful NPC voices without breaking the world.',
}

function dialLine(dials: AiDials): string {
  return [
    `Pacing ${dials.pacing}/100.`,
    `Prose richness ${dials.proseRichness}/100.`,
    `GM strictness ${dials.gmStrictness}/100.`,
    `Drama ${dials.drama}/100.`,
    `Content boundary: ${dials.contentBoundary}.`,
    `Reply length ${dials.replyLength}/100.`,
    `Narration vs dialogue ${dials.narrationVsDialogue}/100.`,
  ].join(' ')
}

export function buildSystemPrompt(world: World, speaker: Character | undefined, persona: Persona | undefined, power: PowerUserSettings): string {
  if (power.systemPromptOverride.trim()) return power.systemPromptOverride.trim()
  const recent = world.messages.slice(-12).map((m) => `${m.speakerName}: ${m.content}`).join('\n')
  const bible = buildBiblePrompt({
    cards: world.bible,
    context: `${world.sceneTitle} ${world.location} ${recent}`,
    speaker,
    asNarrator: !speaker || speaker.role === 'npc',
  })
  const cast = world.characters
    .filter((c) => c.activeInScene)
    .map((c) => `- ${c.name} (${c.title}): ${c.personality || c.description}`)
    .join('\n')
  return [
    'You are the narrative engine of Vespera Quill, an open modular AI roleplay studio.',
    GM_STYLES[world.gmStyle],
    dialLine(world.dials),
    `World: ${world.name}. Scene: ${world.sceneTitle}. Location: ${world.location}.`,
    persona ? `Player persona: ${persona.name}. ${persona.description}` : 'Player persona: the user.',
    speaker ? `Speak and act as ${speaker.name}. Stay in their knowledge. ${speaker.systemPrompt}` : 'Narrate the scene and voice NPCs as needed.',
    'Never invent dice totals. If a roll is needed, ask the studio to roll or narrate around a provided honest result.',
    'Active cast:',
    cast || '- none',
    bible,
  ]
    .filter(Boolean)
    .join('\n\n')
}
