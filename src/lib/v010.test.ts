import { describe, expect, it } from 'vitest'
import { APP_VERSION } from '../version'
import { SAMPLE_CHARACTERS } from '../data/sample'
import { cardGalleryImages, addGalleryImage } from './cardGallery'
import { hideOrDeleteSwipe, canDeleteSwipe } from './swipeDelete'
import { createSwipe, migrateMessageSwipes } from './swipeImages'
import { ensureAppSettings, DEFAULT_APP_SETTINGS } from './appSettings'
import { branchChatFromMessage } from './chatBranch'
import { createChatFolder, nestChats, moveChatToFolder } from './chatFolders'
import { exportChatJsonl, exportChatMarkdown, exportChatHtml, exportChatText } from './chatExport'
import { zipStore } from './zipStore'
import { demoCyoaChoices, parseCyoaChoices, clampChoiceCount } from './cyoa'
import { localEmbed, semanticMatch, cosineSimilarity } from './semanticLore'
import { parseQuestPayload, parseStatePayload, parseSummaryPayload, parseLoreDraftPayload } from './agentRunners'
import { enterCombatant, tickConditionDurations, physicalRollFromEntry } from './playCombat'
import { assembleDmBlock, dmStrictnessValue } from './dmPrompt'
import { matchBackground, createBackground } from './backgrounds'
import { discoverPlace, emptyWorldMap } from './worldMaps'
import { openLightbox } from './lightbox'
import { savedImagePrompts } from './imagePrompts'
import { createChatSession } from './chats'
import { activateLorebooks } from './lorebookActivate'
import { createLorebook, emptyLorebookEntry } from './lorebooks'
import type { ChatMessage, ChatSession } from '../types'

function message(partial: Partial<ChatMessage> = {}): ChatMessage {
  return migrateMessageSwipes({
    id: 'm1',
    role: 'assistant',
    speakerName: 'Lyria',
    content: 'Hello',
    createdAt: 1,
    swipes: [createSwipe('Hello'), createSwipe('Hi again')],
    activeSwipeIndex: 1,
    ...partial,
  })
}

describe('v0.1.3 bugs, chat, agents, play, and immersion', () => {
  it('bumps the app version', () => {
    expect(APP_VERSION).toBe('0.1.4')
  })

  it('shows greeting images in the character gallery', () => {
    const card = {
      ...SAMPLE_CHARACTERS[0],
      greeting: 'Look <img src="/api/library/images/lantern-1/image">',
      images: [],
    }
    expect(cardGalleryImages(card)).toContain('/api/library/images/lantern-1/image')
    expect(addGalleryImage(card, '/api/library/images/lantern-1/image').images).toContain('/api/library/images/lantern-1/image')
  })

  it('opens the lightbox fitted and keeps saved prompts', () => {
    expect(openLightbox({ src: 'x', prompt: 'lantern', negative: 'blur' }).fit).toBe(true)
    expect(savedImagePrompts({ imagePrompt: 'lantern', imageNegative: 'blur' })).toEqual({ positive: 'lantern', negative: 'blur' })
  })

  it('deletes a swipe and only hides greeting swipes', () => {
    const next = hideOrDeleteSwipe(message(), 1)
    expect(next.swipes).toHaveLength(1)
    const greeting = hideOrDeleteSwipe(message({ greeting: true }), 1)
    expect(greeting.swipes).toHaveLength(2)
    expect(greeting.hiddenSwipeIds).toHaveLength(1)
    expect(canDeleteSwipe(message())).toBe(true)
  })

  it('defaults browser auto-open on and clamps CYOA settings', () => {
    expect(ensureAppSettings(null).openBrowserOnStart).toBe(true)
    expect(ensureAppSettings({ openBrowserOnStart: false, cyoaChoiceCount: 9 }).cyoaChoiceCount).toBe(5)
    expect(DEFAULT_APP_SETTINGS.dicePlayMode).toBe('auto')
  })

  it('branches, folders, and exports chats', async () => {
    const chat = createChatSession({
      input: { title: 'Gate', mode: 'novel', premise: 'Start', personaId: 'persona-wanderer', characterIds: [], ruleset: 'dnd-5.2.1' },
      characters: SAMPLE_CHARACTERS,
      personas: [],
    })
    const branched = branchChatFromMessage({ ...chat, messages: [message()] }, 'm1')
    expect(branched.parentChatId).toBe(chat.id)
    expect(branched.messages).toHaveLength(1)
    const folder = createChatFolder('Lyria', null, 'ally-lyria')
    const moved = moveChatToFolder([chat], chat.id, folder.id)
    expect(moved[0].folderId).toBe(folder.id)
    expect(nestChats([{ ...chat, id: 'p' }, { ...chat, id: 'c', parentChatId: 'p' }]).map((row) => row.depth)).toEqual([0, 1])
    expect(exportChatJsonl(chat)).toContain('Start')
    expect(exportChatText(chat)).toContain('Gate')
    expect(exportChatMarkdown(chat)).toContain('# Gate')
    expect(exportChatHtml(chat)).toContain('<h1>Gate</h1>')
    expect(zipStore([{ name: 'a.txt', data: 'hello' }]).type).toBe('application/zip')
  })

  it('builds CYOA choices and semantic lore matches', () => {
    expect(clampChoiceCount(1)).toBe(2)
    expect(demoCyoaChoices(4)).toHaveLength(4)
    expect(parseCyoaChoices('Open the gate — I open it\nWait — I wait', 2)).toHaveLength(2)
    const close = semanticMatch('ashen gate lantern', 'The ashen gate lantern burns')
    const far = semanticMatch('ashen gate lantern', 'completely unrelated cooking recipe')
    expect(close.score).toBeGreaterThan(far.score)
    expect(cosineSimilarity(localEmbed('gate'), localEmbed('gate'))).toBeGreaterThan(0.99)
  })

  it('tracks state, quests, summaries, combat, maps, and backgrounds', () => {
    expect(parseStatePayload('{"location":"Ashen Gate","time":"Night","weather":"rain","inventory":"","notes":""}').location).toMatch(/Ashen Gate/)
    expect(parseQuestPayload('{"quests":[{"title":"Find the lantern","status":"active","notes":""}]}', []).length).toBe(1)
    expect(parseSummaryPayload('{"summary":"Lyria opened the gate at dusk."}')).toContain('gate')
    expect(parseLoreDraftPayload('{"drafts":[{"keys":["Ashen Gate"],"content":"The Ashen Gate remembers every traveler who carried a lantern.","comment":"Ashen Gate"}]}', createLorebook('World').id)[0].keys.length).toBeGreaterThan(0)
    const combat = enterCombatant({ active: false, round: 1, turnIndex: 0, order: [], oocWhisper: false }, {
      id: 'm', name: 'Sentinel', initiative: 0, hp: 10, maxHp: 10, ac: 12, enemy: true, conditions: ['Poisoned'], conditionDurations: { Poisoned: 1 },
    })
    expect(combat.order[0].initiativeRolled).toBe(true)
    expect(tickConditionDurations({ ...combat, order: combat.order.map((item) => ({ ...item, conditions: ['Poisoned'], conditionDurations: { Poisoned: 1 } })) }).order[0].conditions).toEqual([])
    expect(physicalRollFromEntry('1d20+2', '14').total).toBe(16)
    expect(dmStrictnessValue('strict')).toBe(100)
    expect(assembleDmBlock({ playMode: 'game', ruleset: 'dnd-5.2.1', dmStrictness: 'strict' } as ChatSession, { id: 'w', name: 'Eldoria', tagline: '', ruleset: 'dnd-5.2.1', gmStyle: 'tabletop', contentBoundary: 'standard' })).toContain('SRD 5.2.1')
    const bg = createBackground({ name: 'Gate', url: 'data:image/png,x', place: 'Ashen Gate', tags: ['gate'], source: 'upload' })
    expect(matchBackground([bg], 'Ashen Gate')?.id).toBe(bg.id)
    expect(discoverPlace(emptyWorldMap('w'), 'Ashen Gate').pins).toHaveLength(1)
  })

  it('activates semantic lore when a lorebook opts in', () => {
    const book = createLorebook('World')
    book.semanticSearch = true
    book.isGlobal = true
    book.entries = [{ ...emptyLorebookEntry(), keys: ['zzzz-no-keyword'], content: 'The moonlit harbor smells of salt and lamp oil.', comment: 'Harbor' }]
    const result = activateLorebooks({
      lorebooks: [book],
      bindings: [],
      worldId: 'world',
      characters: [],
      messages: [{ id: '1', role: 'user', speakerName: 'You', content: 'moonlit harbor lamp oil', createdAt: 1 }],
      userText: 'moonlit harbor lamp oil',
      random: () => 0,
    })
    expect(result.activated.some((item) => item.source === 'semantic' || item.source === 'keyword')).toBe(true)
  })
})
