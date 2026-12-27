import { describe, expect, it } from 'vitest'
import { SAMPLE_CHARACTERS, SAMPLE_PERSONA } from '../data/sample'
import { APP_VERSION } from '../version'
import { createChatSession } from './chats'
import { rewriteCardGreetings } from './greetingImages'
import {
  characterGreetingList,
  fillGreetingMacros,
  greetingFingerprint,
  refreshChatGreetingMessages,
  refreshGreetingMessage,
  seedCharacterGreeting,
} from './greetings'
import { chatMessageImageSrcs, isSafeChatImageUrl, parseChatMessageContent } from './messageImages'
import { setActiveSwipe } from './swipeImages'
import type { Character } from '../types'

const localFirst = '/api/library/images/lantern-1/image'
const localGif = '/api/library/images/wave-2/image'
const localBare = '/api/library/images/bare-3/image'

function lanternCard(patch: Partial<Character> = {}): Character {
  return {
    ...SAMPLE_CHARACTERS[0],
    id: 'lantern-keeper',
    name: 'Lantern Keeper',
    greeting: `The lamp is lit.\n<img src="${localFirst}" alt="Harbor lantern" title="Harbor lantern">\nWelcome, {{user}}.`,
    alternateGreetings: [
      `A second light.\n![wave](${localGif})\nThe tide is turning.`,
      `Bare URL greeting.\n${localBare}\nStay close.`,
    ],
    ...patch,
  }
}

describe('v0.0.9 greeting image rendering', () => {
  it('parses html, markdown, and bare rewritten library urls as chat images', () => {
    const html = parseChatMessageContent(`Hello\n<img src="${localFirst}" alt="Harbor lantern" title="Lamp">\nthere`)
    expect(html).toEqual([
      { type: 'text', text: 'Hello\n' },
      { type: 'image', src: localFirst, alt: 'Harbor lantern', title: 'Lamp' },
      { type: 'text', text: '\nthere' },
    ])
    expect(chatMessageImageSrcs(`![wave](${localGif})`)).toEqual([localGif])
    expect(chatMessageImageSrcs(`See ${localBare} now`)).toEqual([localBare])
    expect(chatMessageImageSrcs('Remote https://cdn.example/a.gif')).toEqual(['https://cdn.example/a.gif'])
    expect(chatMessageImageSrcs('data:image/png;base64,abc')).toEqual(['data:image/png;base64,abc'])
  })

  it('allows only safe image urls and ignores script payloads', () => {
    expect(isSafeChatImageUrl(localFirst)).toBe(true)
    expect(isSafeChatImageUrl('https://cdn.example/a.png')).toBe(true)
    expect(isSafeChatImageUrl('javascript:alert(1)')).toBe(false)
    expect(isSafeChatImageUrl('/api/library/images/../secret/image')).toBe(false)
    const unsafe = parseChatMessageContent('<img src="javascript:alert(1)" alt="x" onerror="alert(1)">')
    expect(unsafe.every((segment) => segment.type === 'text')).toBe(true)
    expect(chatMessageImageSrcs('<img src="https://cdn.example/ok.png" onclick="steal()">')).toEqual(['https://cdn.example/ok.png'])
  })

  it('keeps rewritten local greeting urls on seeded swipes and after switching', () => {
    const rewritten = rewriteCardGreetings(
      'Look <img src="https://cdn.example/lantern.png" alt="Harbor lantern">',
      ['GIF ![wave](https://cdn.example/wave.gif)', 'Bare https://cdn.example/bare.png'],
      [
        { from: 'https://cdn.example/lantern.png', to: localFirst },
        { from: 'https://cdn.example/wave.gif', to: localGif },
        { from: 'https://cdn.example/bare.png', to: localBare },
      ],
    )
    const character = lanternCard({ greeting: rewritten.greeting, alternateGreetings: rewritten.alternateGreetings })
    const chat = createChatSession({
      input: {
        title: 'Harbor',
        mode: 'novel',
        premise: '',
        personaId: SAMPLE_PERSONA.id,
        characterIds: [character.id],
        ruleset: 'dnd-5.2.1',
        greetingIndex: 0,
      },
      characters: [character],
      personas: [SAMPLE_PERSONA],
      now: 1,
    })
    const greeting = chat.messages[0]
    expect(greeting.greeting).toBe(true)
    expect(greeting.swipes).toHaveLength(3)
    expect(chatMessageImageSrcs(greeting.swipes![0].content)).toEqual([localFirst])
    expect(chatMessageImageSrcs(greeting.swipes![1].content)).toEqual([localGif])
    expect(chatMessageImageSrcs(greeting.swipes![2].content)).toEqual([localBare])

    const second = setActiveSwipe(greeting, 1)
    expect(second.activeSwipeIndex).toBe(1)
    expect(second.content).toContain(localGif)
    expect(chatMessageImageSrcs(second.content)).toEqual([localGif])
    const third = setActiveSwipe(second, 2)
    expect(chatMessageImageSrcs(third.content)).toEqual([localBare])
    expect(characterGreetingList(character)).toHaveLength(3)
  })

  it('refreshes unedited greeting swipes after the card images are saved', () => {
    const remote = lanternCard({
      greeting: 'The lamp is lit.\n<img src="https://cdn.example/lantern.png" alt="Harbor lantern">\nWelcome, {{user}}.',
      alternateGreetings: [
        'A second light.\n![wave](https://cdn.example/wave.gif)\nThe tide is turning.',
        'Bare URL greeting.\nhttps://cdn.example/lantern.png\nStay close.',
      ],
    })
    const seeded = seedCharacterGreeting({ character: remote, persona: SAMPLE_PERSONA, now: 1 })!
    expect(chatMessageImageSrcs(seeded.content)[0]).toBe('https://cdn.example/lantern.png')

    const saved = lanternCard()
    const refreshed = refreshGreetingMessage(seeded, saved, SAMPLE_PERSONA)
    expect(chatMessageImageSrcs(refreshed.swipes![0].content)).toEqual([localFirst])
    expect(chatMessageImageSrcs(refreshed.swipes![1].content)).toEqual([localGif])
    expect(chatMessageImageSrcs(refreshed.swipes![2].content)).toEqual([localBare])
    expect(refreshed.content).toContain(localFirst)
    expect(fillGreetingMacros(saved.greeting, { user: SAMPLE_PERSONA.name, char: saved.name })).toBe(refreshed.swipes![0].content)

    const edited = {
      ...seeded,
      swipes: seeded.swipes!.map((swipe, index) => index === 1 ? { ...swipe, content: 'I rewrote this greeting myself.' } : swipe),
    }
    const kept = refreshGreetingMessage(edited, saved, SAMPLE_PERSONA)
    expect(kept.swipes![1].content).toBe('I rewrote this greeting myself.')
    expect(greetingFingerprint(kept.swipes![0].content)).toBe(greetingFingerprint(saved.greeting.replace('{{user}}', SAMPLE_PERSONA.name)))
  })

  it('refreshes greeting chats from the current card', () => {
    const remote = lanternCard({
      greeting: 'Hi <img src="https://cdn.example/lantern.png">',
      alternateGreetings: ['Alt https://cdn.example/wave.gif'],
    })
    const chat = createChatSession({
      input: {
        title: 'Old harbor',
        mode: 'novel',
        premise: '',
        personaId: SAMPLE_PERSONA.id,
        characterIds: [remote.id],
        ruleset: 'dnd-5.2.1',
      },
      characters: [remote],
      personas: [SAMPLE_PERSONA],
      now: 2,
    })
    const saved = lanternCard({
      greeting: `Hi <img src="${localFirst}">`,
      alternateGreetings: [`Alt ${localGif}`],
    })
    const next = refreshChatGreetingMessages(chat, [saved], [SAMPLE_PERSONA])
    expect(chatMessageImageSrcs(next.messages[0].swipes![0].content)).toEqual([localFirst])
    expect(chatMessageImageSrcs(next.messages[0].swipes![1].content)).toEqual([localGif])
  })

  it('bumps the app version', () => {
    expect(APP_VERSION).toBe('0.1.0')
  })
})
