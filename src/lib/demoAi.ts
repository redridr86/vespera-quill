import type { Character, CombatState, DiceRoll, ViewMode, World } from '../types'

const BEATS = [
  'The wind shifts, carrying iron, rain, and the faint sweetness of old incense.',
  'A banner-thread snaps somewhere above, then the quiet returns, heavier than before.',
  'Frost-light crawls along the wet stones and gathers in the seams of the gate.',
  'Far off, something that is not quite a voice tests the dark and withdraws.',
]

export function demoReply(options: {
  userText: string
  speaker: Character | null
  world: World
  mode: ViewMode
  combat: CombatState
  lastRoll?: DiceRoll
  ooc?: boolean
}): string {
  const { userText, speaker, mode, combat, lastRoll, ooc } = options
  const name = speaker?.name ?? 'The narrator'
  if (ooc) {
    return `OOC GM whisper: I heard you. We can retcon, pause, or keep the pressure on. ${combat.active ? `Round ${combat.round} is still live.` : 'No initiative is running.'}`
  }
  const beat = BEATS[Math.abs(hash(userText)) % BEATS.length]
  const rollLine = lastRoll
    ? ` The honest roller reports ${lastRoll.detail}${lastRoll.hit === false ? ' The attempt falls short.' : lastRoll.hit ? ' The effort lands.' : ''}`
    : ''

  if (mode === 'messenger') {
    return `${name}: ${shortBeat(userText, speaker)}${rollLine}`
  }
  if (mode === 'visual') {
    return `${beat} ${voice(speaker, userText)}${rollLine}`
  }
  return `${beat}\n\n${voice(speaker, userText)}${rollLine}\n\nThe choice remains yours.`
}

function voice(speaker: Character | null, userText: string): string {
  if (!speaker) {
    return `You press on: “${clip(userText)}” The scene answers in kind, waiting to see whether you step through the Ashen Gate or turn back.`
  }
  if (speaker.role === 'enemy') {
    return `${speaker.name} does not waste words. Armor scrapes. “You should not have come this far.”`
  }
  if (speaker.name.includes('Lyria')) {
    return `Lyria’s fingers brighten with frost. “I don’t like this,” she murmurs. “Something ancient watches. And it knows we’re here.”`
  }
  if (speaker.name.includes('Garrick')) {
    return `Garrick tightens his cloak. “I don’t like this,” he mutters. “Too quiet. The dead are never this quiet.”`
  }
  return `${speaker.name} answers in character, weighing “${clip(userText)}” against the danger ahead.`
}

function shortBeat(userText: string, speaker: Character | null): string {
  return `${speaker ? speaker.name.split(' ')[0] : 'The scene'} takes that in. ${clip(userText)}`
}

function clip(text: string): string {
  return text.replace(/\s+/g, ' ').trim().slice(0, 140) || '…'
}

function hash(text: string): number {
  let h = 0
  for (let i = 0; i < text.length; i += 1) h = (h * 31 + text.charCodeAt(i)) | 0
  return h
}
