import { describe, expect, it } from 'vitest'
import mizuki from './fixtures/Mizuki.marinara.json'
import trapper from './fixtures/lorebook-kevin.json'
import { cardToCharacter, parseCardJson } from './cards'
import { migrateCreatorNotesTitle, castTagline, realCardTitle } from './cardDisplay'
import { parseLorebookJson, reimportLorebook } from './lorebooks'
import { activateLorebooks, testLorebookKeywords } from './lorebookActivate'
import { createChatSession } from './chats'
import { characterGreetingList, fillGreetingMacros, seedCharacterGreeting } from './greetings'
import { SAMPLE_CHARACTERS, SAMPLE_PERSONA } from '../data/sample'
import { APP_VERSION } from '../version'
import type { Character, Lorebook } from '../types'
import { emptyLorebookEntry } from './lorebooks'

function bookWith(entries: Lorebook['entries'], patch: Partial<Lorebook> = {}): Lorebook {
  return {
    id: 'book-1',
    name: 'Test',
    description: '',
    enabled: true,
    scanDepth: 2,
    tokenBudget: 50,
    recursiveScanning: false,
    entries,
    sourceFormat: 'vespera',
    isGlobal: true,
    ...patch,
  }
}

describe('v0.0.7 creator notes and titles', () => {
  it('keeps Mizuki creator notes off the title and header fields', () => {
    const card = parseCardJson(mizuki)
    const character = cardToCharacter(card)
    expect(character.name).toBe('Mizuki')
    expect(character.creator).toBe('Drivai')
    expect(character.creatorNotes?.length).toBeGreaterThan(20000)
    expect(character.title).toBe('')
    expect(realCardTitle(character)).toBe('')
    expect(castTagline(character).includes('<div')).toBe(false)
  })

  it('migrates already-imported cards whose title is the creator notes', () => {
    const notes = '<div class="mzk-wrap">Huge notes</div>'
    const migrated = migrateCreatorNotesTitle({ title: notes, creatorNotes: notes })
    expect(migrated.title).toBe('')
  })
})

describe('v0.0.7 lorebook import', () => {
  it('reads SillyTavern numbered-object entries and extension flags', () => {
    const book = parseLorebookJson(trapper, "The Trapper's Frontier")
    expect(book.name).toBe("The Trapper's Frontier")
    expect(book.entries).toHaveLength(8)
    expect(book.scanDepth).toBe(4)
    expect(book.tokenBudget).toBe(900)
    expect(book.recursiveScanning).toBe(false)
    const country = book.entries.find((entry) => entry.comment === 'Country and Authority')
    expect(country?.matchWholeWords).toBe(true)
    expect(country?.preventRecursion).toBe(true)
    expect(country?.position).toBe('after_char')
    expect(country?.insertionOrder).toBe(10)
    const index = book.entries.find((entry) => entry.comment === 'Frontier Index')
    expect(index?.constant).toBe(true)
  })

  it('still reads array-shaped character book entries', () => {
    const book = parseLorebookJson({
      name: 'Array Book',
      entries: [{ keys: ['gate'], content: 'A ruined fortress.', comment: 'Gate', position: 'before_char' }],
    })
    expect(book.entries).toHaveLength(1)
    expect(book.entries[0].keys).toEqual(['gate'])
    expect(book.entries[0].position).toBe('before_char')
  })

  it('reimports a book that previously stored 0 entries from its raw source', () => {
    const empty: Lorebook = {
      id: 'saved',
      name: "The Trapper's Frontier",
      description: '',
      enabled: true,
      scanDepth: 4,
      tokenBudget: 900,
      recursiveScanning: false,
      entries: [],
      sourceFormat: 'sillytavern',
      raw: trapper,
    }
    expect(reimportLorebook(empty).entries).toHaveLength(8)
  })

  it('maps selective logic numbers 0-3', () => {
    const book = parseLorebookJson({
      entries: {
        0: { keys: ['a'], secondary_keys: ['b'], content: 'x', selective: true, selectiveLogic: 0 },
        1: { keys: ['a'], secondary_keys: ['b'], content: 'y', selective: true, selectiveLogic: 1 },
        2: { keys: ['a'], secondary_keys: ['b'], content: 'z', selective: true, selectiveLogic: 2 },
        3: { keys: ['a'], secondary_keys: ['b'], content: 'w', selective: true, selectiveLogic: 3 },
      },
    })
    expect(book.entries.map((entry) => entry.selectiveLogic)).toEqual([0, 1, 2, 3])
  })
})

describe('v0.0.7 lorebook activation', () => {
  const hero = { ...SAMPLE_CHARACTERS[0], id: 'hero', tags: ['warrior'] } as Character

  it('honors scan depth, whole words, budget, probability, and secondary logic', () => {
    const whole = emptyLorebookEntry({ id: 'whole', keys: ['fur'], content: 'Whole word fur.', matchWholeWords: true, insertionOrder: 1 })
    const deep = emptyLorebookEntry({ id: 'deep', keys: ['ancient'], content: 'Too far back.', insertionOrder: 2 })
    const secondary = emptyLorebookEntry({
      id: 'sec', keys: ['camp'], secondaryKeys: ['river', 'ford'], content: 'Needs both.', selective: true, selectiveLogic: 3, insertionOrder: 3,
    })
    const chance = emptyLorebookEntry({ id: 'chance', keys: ['camp'], content: 'Never fires.', useProbability: true, probability: 0, insertionOrder: 4 })
    const bulky = emptyLorebookEntry({ id: 'bulk', keys: ['camp'], content: 'x'.repeat(400), insertionOrder: 5 })
    const book = bookWith([whole, deep, secondary, chance, bulky], { scanDepth: 2, tokenBudget: 20 })
    const result = activateLorebooks({
      lorebooks: [book],
      bindings: [],
      worldId: 'world',
      characters: [hero],
      messages: [
        { id: '1', role: 'user', speakerName: 'You', content: 'ancient ruins', createdAt: 1 },
        { id: '2', role: 'user', speakerName: 'You', content: 'the camp sits by the river', createdAt: 2 },
      ],
      userText: 'a fur trader waits while we ford ahead',
      random: () => 0,
    })
    const ids = result.activated.map((item) => item.entry.id)
    expect(ids).toContain('whole')
    expect(ids).not.toContain('deep')
    expect(ids).toContain('sec')
    expect(ids).not.toContain('chance')
    expect(result.skippedBudget.some((item) => item.entry.id === 'bulk') || !ids.includes('bulk')).toBe(true)
  })

  it('honors whole-word matching from imported extensions', () => {
    const book = parseLorebookJson(trapper)
    const miss = testLorebookKeywords(book, 'the settlersss moving westward')
    expect(miss.find((hit) => hit.entry.comment === 'Country and Authority')?.matched).toBe(false)
    const hit = testLorebookKeywords(book, 'settlers moving west toward the river')
    expect(hit.find((hit) => hit.entry.comment === 'Country and Authority')?.matched).toBe(true)
  })

  it('runs a book only when it is global, linked, or attached to the chat', () => {
    const entry = emptyLorebookEntry({ keys: ['gate'], content: 'The gate stands.' })
    const idle = bookWith([entry], { id: 'idle', isGlobal: false })
    const linked = bookWith([entry], { id: 'linked', isGlobal: false, characterIds: ['hero'] })
    const chatBook = bookWith([entry], { id: 'chatty', isGlobal: false })
    const base = {
      bindings: [],
      worldId: 'world',
      characters: [hero],
      messages: [],
      userText: 'the gate',
      random: () => 0,
    }
    expect(activateLorebooks({ ...base, lorebooks: [idle] }).activated).toHaveLength(0)
    expect(activateLorebooks({ ...base, lorebooks: [linked] }).activated).toHaveLength(1)
    expect(activateLorebooks({
      ...base,
      lorebooks: [chatBook],
      chat: { id: 'c1', lorebookIds: ['chatty'] } as never,
    }).activated).toHaveLength(1)
  })
})

describe('v0.0.7 greeting seeding and swipes', () => {
  it('opens a new chat with the character greeting, not the persona line', () => {
    const mizukiCard = cardToCharacter(parseCardJson(mizuki), { id: 'mizuki' })
    const chat = createChatSession({
      input: {
        title: 'Mizuki',
        mode: 'novel',
        premise: '',
        personaId: SAMPLE_PERSONA.id,
        characterIds: ['mizuki'],
        ruleset: 'dnd-5.2.1',
        greetingIndex: 0,
      },
      characters: [mizukiCard],
      personas: [SAMPLE_PERSONA],
      now: 1,
    })
    expect(chat.messages).toHaveLength(1)
    expect(chat.messages[0].speakerName).toBe('Mizuki')
    expect(chat.messages[0].role).toBe('assistant')
    expect(chat.messages[0].content).toBe(fillGreetingMacros(mizukiCard.greeting, { user: SAMPLE_PERSONA.name, char: 'Mizuki' }))
    expect(chat.messages[0].swipes).toHaveLength(3)
    expect(characterGreetingList(mizukiCard)).toHaveLength(3)
  })

  it('seeds Garrick with his own greeting and fills macros', () => {
    const garrick = SAMPLE_CHARACTERS[0]
    const chat = createChatSession({
      input: {
        title: 'Gate',
        mode: 'novel',
        premise: '',
        personaId: SAMPLE_PERSONA.id,
        characterIds: [garrick.id],
        ruleset: 'dnd-5.2.1',
      },
      characters: SAMPLE_CHARACTERS,
      personas: [SAMPLE_PERSONA],
    })
    expect(chat.messages[0].speakerName).toBe(garrick.name)
    expect(chat.messages[0].content).toContain('together')
    expect(fillGreetingMacros('Hello {{user}}, I am {{char}}.', { user: 'Wanderer', char: 'Garrick' })).toBe('Hello Wanderer, I am Garrick.')
  })

  it('keeps a typed opening scene instead of the greeting', () => {
    const chat = createChatSession({
      input: {
        title: 'Scene',
        mode: 'novel',
        premise: 'Rain on the gate.',
        personaId: SAMPLE_PERSONA.id,
        characterIds: [SAMPLE_CHARACTERS[0].id],
        ruleset: 'dnd-5.2.1',
      },
      characters: SAMPLE_CHARACTERS,
      personas: [SAMPLE_PERSONA],
    })
    expect(chat.messages[0].speakerName).toBe('Narrator')
    expect(chat.messages[0].content).toBe('Rain on the gate.')
  })

  it('can start on an alternate greeting swipe', () => {
    const character = { ...SAMPLE_CHARACTERS[0], greeting: 'First.', alternateGreetings: ['Second.', 'Third.'] }
    const message = seedCharacterGreeting({ character, persona: SAMPLE_PERSONA, greetingIndex: 2, now: 1 })
    expect(message?.content).toBe('Third.')
    expect(message?.activeSwipeIndex).toBe(2)
    expect(message?.swipes).toHaveLength(3)
  })

  it('bumps the app version', () => {
    expect(APP_VERSION).toBe('0.1.1')
  })
})
