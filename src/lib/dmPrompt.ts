import type { ChatSession, DmStrictnessMode, World } from '../types'

export function dmStrictnessValue(mode: DmStrictnessMode | undefined, slider = 50): number {
  if (mode === 'strict') return 100
  if (mode === 'loose') return 15
  return Math.min(100, Math.max(0, slider))
}

export function assembleDmBlock(chat: ChatSession | null | undefined, world: World): string {
  if (!chat || (chat.playMode !== 'game' && chat.ruleset === 'story-light')) return ''
  const strict = dmStrictnessValue(chat.dmStrictness ?? (world.ruleset === 'dnd-5.2.1' ? 'strict' : 'slider'), chat.dmSlider ?? world.gmStyle === 'tabletop' ? 80 : 50)
  const tone = strict >= 75
    ? 'Follow SRD 5.2.1 strictly. Ask for ability checks, saves, and attacks before resolving uncertain actions. Never invent dice totals.'
    : strict <= 30
      ? 'Story-first rule of cool. Ask for rolls only when the outcome is uncertain and the table wants the tension.'
      : `Use a mixed table style at strictness ${strict}/100. Ask for rolls on risky actions and keep SRD 5.2.1 as the default.`
  const party = chat.partyControl === 'own'
    ? 'The player controls their own character. You run companions unless the player takes control.'
    : chat.partyControl === 'per-character'
      ? 'Control can switch per character. Narrate only the characters the player is not currently controlling.'
      : 'The player may control every party member.'
  return [`AI Dungeon Master mode is on.`, tone, party, 'When a roll is needed, name the check, DC or AC if known, and wait for the honest dice tray or a typed physical result.'].join(' ')
}
