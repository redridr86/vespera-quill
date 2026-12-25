import type { Character, DiceRollResult, World } from '../types'

function pick<T>(list: T[], fallback: T): T {
  return list.length ? list[Math.floor(Math.random() * list.length)]! : fallback
}

export function chooseSpeaker(world: World, cuedId?: string | null): Character | undefined {
  if (cuedId) {
    const cued = world.characters.find((c) => c.id === cuedId)
    if (cued) return cued
  }
  const active = world.characters.filter((c) => c.activeInScene && c.role !== 'enemy')
  const last = [...world.messages].reverse().find((m) => m.speakerId)
  const others = active.filter((c) => c.id !== last?.speakerId)
  return pick(others.length ? others : active, active[0] ?? world.characters[0]!)
}

export function demoReply(world: World, _userText: string, speaker: Character | undefined, roll?: DiceRollResult): string {
  const name = speaker?.name ?? 'The narrator'
  const richness = world.dials.proseRichness
  const weather = richness > 60 ? 'Ash drifted through the broken teeth of the gate, and the rain made every stone look newly wounded.' : 'Rain ticked against the ruined stone.'
  const rollLine = roll
    ? ` The dice have already spoken: ${roll.expression} came to ${roll.total}${roll.vs !== undefined ? ` against ${roll.vs}` : ''}${roll.critical ? ', a clean critical' : ''}${roll.fumble ? ', a bitter fumble' : ''}.`
    : ''

  if (world.combat.active && roll) {
    const hit = roll.success
    return `${name} watches the exchange at the Ashen Gate. ${weather}${rollLine} ${
      hit
        ? `The blow lands true. Iron screams, and the enemy staggers back a pace.`
        : `The strike glances off blackened plate. Dust jumps from the visor, but the construct keeps its feet.`
    }`
  }

  if (speaker?.id === 'char_garrick') {
    return `${weather}\n\nGarrick does not look at you when he answers. "Then do it with your eyes open," he says. He shifts his shield toward the dark arch. "If something ancient is watching, we don't give it our names for free."${rollLine}`
  }
  if (speaker?.id === 'char_lyria') {
    return `Frost-light gathers at Lyria's fingertips and sketches a broken sigil on the wet stone.\n\n"Let me read the ward first," she says. "The dead are quiet because something older told them to be."${rollLine}`
  }
  if (speaker?.id === 'char_malrik') {
    return `Malrik's smile is a thin cut in the dusk. "Bold," he says, as if tasting the word. "You can try that, or you can ask who already walked through that gate and lived to sell the story."${rollLine}`
  }
  if (speaker?.role === 'npc') {
    return `${speaker.name} considers the request. "The North remembers," they say. "Tell me exactly what you mean to do, and I will tell you what the ashes kept."${rollLine}`
  }

  return `${weather}\n\nThe company hears your choice. The Ashen Gate does not answer, but the silence changes shape around it.${rollLine}\n\nSomewhere above, a crow laughs once and goes still.`
}
