import { describe, expect, it } from 'vitest'
import { cardToCharacter, exportMarinaraCard, parseCardFile, parseCardJson } from './cards'
import { encodeBase64Json, encodePngWithText } from './png'
import {
  assemblePresetPrompt,
  createDefaultVesperaPreset,
  exportMarinaraPreset,
  parseMarinaraPreset,
  substitutePresetVariables,
} from './marinaraPreset'
import { parseChatPresetJson, exportChatPresetJson } from './chatPresets'
import { isAnimatedGifUrl, rewriteCardGreetings, scanCardGreetingImages, scanGreetingImages } from './greetingImages'
import { addSwipe, attachImageToActiveSwipe, copyImageToSwipe, migrateMessageSwipes, setActiveSwipe, swipeImageIsolated } from './swipeImages'
import { detectSearchIntent, extractSearchQuery, formatSearchSources, parseSlashSearch, resolveSearchProvider } from './chatSearch'
import { APP_VERSION } from '../version'
import type { ChatMessage } from '../types'

const marinaraNested = {
  type: 'marinara_character',
  version: 1,
  data: {
    spec: 'chara_card_v2',
    spec_version: '2.0',
    data: {
      name: 'Mira Vale',
      description: 'Courier',
      first_mes: 'You made it.',
      alternate_greetings: ['Late again.', 'The lantern is lit.'],
      mes_example: 'Mira: Keep it low.',
    },
  },
}

const presetJson = {
  type: 'marinara_preset',
  version: 1,
  exportedAt: '2026-12-26T00:00:00.000Z',
  data: {
    preset: {
      id: 'preset-1',
      name: "Marinara's Universal Preset",
      description: 'Demo',
      imagePath: null,
      conversationPrompt: 'Talk as {{role}}.',
      gamePrompt: 'Run a game as {{role}}.',
      gameStorySettings: '',
      sectionOrder: '["sec-role","sec-guidelines"]',
      groupOrder: '["group-lore"]',
      variableGroups: '[]',
      variableValues: '{}',
      wrapFormat: 'xml',
      scopedRegexMode: 'disabled',
      defaultChoices: '{"role":"Game Master","guidelines":"Be fair."}',
      isDefault: 'true',
      author: 'Marinara',
      customKeep: 'yes',
    },
    sections: [
      {
        id: 'sec-role',
        presetId: 'preset-1',
        identifier: 'section_role',
        name: 'Role',
        content: 'You are {{role}}!',
        role: 'system',
        enabled: 'true',
        isMarker: 'false',
        groupId: null,
        markerConfig: null,
        injectionPosition: 'ordered',
        injectionDepth: 0,
        injectionOrder: 0,
        wrapInXml: 'false',
        xmlTagName: '',
        forbidOverrides: 'false',
        skipWrap: 'false',
        extraFlag: 'keep-section',
      },
      {
        id: 'sec-guidelines',
        presetId: 'preset-1',
        identifier: 'section_guidelines',
        name: 'Guidelines',
        content: '{{guidelines}}',
        role: 'system',
        enabled: 'true',
        isMarker: 'false',
        groupId: 'group-lore',
        markerConfig: null,
        injectionPosition: 'ordered',
        injectionDepth: 0,
        injectionOrder: 1,
        wrapInXml: 'true',
        xmlTagName: 'guidelines',
        forbidOverrides: 'false',
        skipWrap: 'false',
      },
    ],
    groups: [{ id: 'group-lore', presetId: 'preset-1', name: 'Lore', parentGroupId: null, order: 100, enabled: 'true' }],
    choiceBlocks: [{
      id: 'choice-role',
      presetId: 'preset-1',
      variableName: 'role',
      question: 'Choose what you want the model to be.',
      options: '[{"id":"opt-1","label":"Game Master","value":"Game Master"}]',
      multiSelect: 'false',
      separator: ', ',
      randomPick: 'false',
      displayMode: 'buttons',
      optionSort: 'manual',
      sortOrder: 100,
    }],
  },
}

describe('v0.0.5 marinara presets', () => {
  it('imports marinara_preset v1, substitutes variables, wraps, and re-exports 1-to-1', () => {
    const preset = parseMarinaraPreset(presetJson)
    expect(preset.name).toBe("Marinara's Universal Preset")
    expect(preset.sections).toHaveLength(2)
    expect(preset.choiceBlocks?.[0].options[0].label).toBe('Game Master')
    expect(preset.defaultChoices?.role).toBe('Game Master')
    expect(substitutePresetVariables('You are {{role}}!', { role: 'Narrator' })).toBe('You are Narrator!')
    const xml = assemblePresetPrompt({ preset, playMode: 'roleplay', choices: { role: 'Game Master', guidelines: 'Be fair.' } })
    expect(xml).toContain('<Role>')
    expect(xml).toContain('You are Game Master!')
    expect(xml).toContain('<Lore>')
    const markdown = assemblePresetPrompt({ preset: { ...preset, wrapFormat: 'markdown' }, playMode: 'roleplay', choices: { role: 'Game Master', guidelines: 'Be fair.' } })
    expect(markdown).toContain('## Role')
    const none = assemblePresetPrompt({ preset: { ...preset, wrapFormat: 'none' }, playMode: 'roleplay', choices: { role: 'Game Master', guidelines: 'Be fair.' } })
    expect(none).toContain('You are Game Master!')
    expect(none).not.toContain('<Role>')
    expect(assemblePresetPrompt({ preset, playMode: 'conversation', choices: { role: 'Guide' } })).toContain('Talk as Guide.')
    expect(assemblePresetPrompt({ preset, playMode: 'game', choices: { role: 'GM' } })).toContain('Run a game as GM.')
    const exported = exportMarinaraPreset(preset) as { type: string; data: { preset: Record<string, unknown>; sections: Array<Record<string, unknown>> } }
    expect(exported.type).toBe('marinara_preset')
    expect(exported.data.preset.customKeep).toBe('yes')
    expect(exported.data.sections[0].extraFlag).toBe('keep-section')
    expect(exported.data.sections[0].enabled).toBe('true')
    const roundtrip = parseChatPresetJson(exported)
    expect(roundtrip.sections?.[0].content).toBe('You are {{role}}!')
    expect(exportChatPresetJson(roundtrip).type).toBe('marinara_preset')
    expect(createDefaultVesperaPreset().choiceBlocks?.length).toBeGreaterThan(3)
    expect(APP_VERSION).toBe('0.0.5')
  })
})

describe('alternate greetings import export', () => {
  it('imports CCv2, CCv3, Marinara nested data, and PNG chunks', () => {
    const v2 = parseCardJson({
      spec: 'chara_card_v2',
      data: { name: 'Lyria', first_mes: 'Hello.', alternate_greetings: ['Alt one', 'Alt two'] },
    })
    expect(cardToCharacter(v2).alternateGreetings).toEqual(['Alt one', 'Alt two'])
    const v3 = parseCardJson({
      spec: 'chara_card_v3',
      data: { name: 'Lyria', first_mes: 'Hello.', alternate_greetings: ['V3 alt'] },
    })
    expect(cardToCharacter(v3).alternateGreetings).toEqual(['V3 alt'])
    const marinara = parseCardJson(marinaraNested)
    expect(marinara.fields.greeting).toBe('You made it.')
    expect(cardToCharacter(marinara).alternateGreetings).toEqual(['Late again.', 'The lantern is lit.'])
    const exported = exportMarinaraCard(cardToCharacter(marinara), 'character') as { data: { data: { alternate_greetings: string[] } } }
    expect(exported.data.data.alternate_greetings).toEqual(['Late again.', 'The lantern is lit.'])
    const png = encodePngWithText('chara', encodeBase64Json({
      spec: 'chara_card_v2',
      data: { name: 'Lyria', first_mes: 'Hi', alternate_greetings: ['PNG alt'] },
    }))
    expect(cardToCharacter(parseCardFile(png, 'lyria.png')).alternateGreetings).toEqual(['PNG alt'])
    const stringified = parseCardJson({
      type: 'marinara_character',
      data: { data: { name: 'Mira', first_mes: 'Yo', alternate_greetings: '["String alt"]' } },
    })
    expect(cardToCharacter(stringified).alternateGreetings).toEqual(['String alt'])
  })
})

describe('greeting image scanner', () => {
  it('finds markdown, html, raw, and gif urls and rewrites them locally', () => {
    const text = 'Look ![lantern](https://cdn.example/a.png) <img src="https://cdn.example/b.webp"> https://cdn.example/c.gif'
    const hits = scanGreetingImages(text)
    expect(hits.map((hit) => hit.url)).toEqual([
      'https://cdn.example/a.png',
      'https://cdn.example/b.webp',
      'https://cdn.example/c.gif',
    ])
    expect(isAnimatedGifUrl('https://cdn.example/c.gif')).toBe(true)
    const cardHits = scanCardGreetingImages(text, ['See https://cdn.example/d.avif'])
    expect(cardHits).toHaveLength(4)
    const rewritten = rewriteCardGreetings(text, ['See https://cdn.example/d.avif'], [
      { from: 'https://cdn.example/c.gif', to: '/api/library/images/gif-1/image' },
    ])
    expect(rewritten.greeting).toContain('/api/library/images/gif-1/image')
    expect(rewritten.greeting).not.toContain('https://cdn.example/c.gif')
  })
})

describe('per-swipe chat images', () => {
  it('isolates images per swipe and can copy them across swipes', () => {
    const legacy: ChatMessage = {
      id: 'm1',
      role: 'assistant',
      speakerName: 'Lyria',
      content: 'First take',
      createdAt: 1,
      imageUrl: 'legacy.png',
      imageId: 'img-legacy',
    }
    const migrated = migrateMessageSwipes(legacy)
    expect(migrated.swipes).toHaveLength(1)
    expect(migrated.imageUrl).toBe('legacy.png')
    const withSwipe = addSwipe(migrated, 'Second take')
    expect(withSwipe.swipes).toHaveLength(2)
    expect(withSwipe.imageUrl).toBeUndefined()
    const illustrated = attachImageToActiveSwipe(withSwipe, { imageUrl: 'swipe-2.png', imageId: 'img-2' })
    expect(swipeImageIsolated(illustrated, 0)).toBe('legacy.png')
    expect(swipeImageIsolated(illustrated, 1)).toBe('swipe-2.png')
    const flipped = setActiveSwipe(illustrated, 0)
    expect(flipped.imageUrl).toBe('legacy.png')
    const copied = copyImageToSwipe(illustrated, 1, 0)
    expect(swipeImageIsolated(copied, 0)).toBe('swipe-2.png')
    expect(swipeImageIsolated(copied, 1)).toBe('swipe-2.png')
  })
})

describe('chat web search helpers', () => {
  it('detects intent, parses slash commands, selects providers, and formats sources', () => {
    expect(detectSearchIntent('What is the latest weather in Lisbon?')).toBe(true)
    expect(detectSearchIntent('I draw my sword.')).toBe(false)
    expect(parseSlashSearch('/search ash gate news')).toBe('ash gate news')
    expect(extractSearchQuery('/search northern lights')).toBe('northern lights')
    expect(resolveSearchProvider({ provider: 'auto', tavilyKey: '', braveKey: '', searxngUrl: '' })).toBe('auto')
    expect(resolveSearchProvider({ provider: 'tavily', tavilyKey: 'tvly-demo', braveKey: '', searxngUrl: '' })).toBe('tavily')
    const sources = formatSearchSources([{ title: 'Wiki', snippet: 'A gate.', url: 'https://en.wikipedia.org/wiki/Ash', source: 'Wikipedia' }])
    expect(sources[0].domain).toBe('en.wikipedia.org')
  })
})

describe('v0.0.5 review fixes', () => {
  it('preserves listbox and custom displayMode on marinara_preset import and export', () => {
    const raw = {
      ...presetJson,
      data: {
        ...presetJson.data,
        choiceBlocks: [
          { ...presetJson.data.choiceBlocks[0], variableName: 'language', displayMode: 'listbox' },
          { ...presetJson.data.choiceBlocks[0], id: 'choice-custom', variableName: 'tone', displayMode: 'carousel' },
        ],
      },
    }
    const preset = parseMarinaraPreset(raw)
    expect(preset.choiceBlocks?.[0].displayMode).toBe('listbox')
    expect(preset.choiceBlocks?.[1].displayMode).toBe('carousel')
    const exported = exportMarinaraPreset(preset) as { data: { choiceBlocks: Array<{ displayMode: string }> } }
    expect(exported.data.choiceBlocks[0].displayMode).toBe('listbox')
    expect(exported.data.choiceBlocks[1].displayMode).toBe('carousel')
  })

  it('keeps trailing newlines on first_mes and alternate_greetings', () => {
    const first = 'You made it.\n'
    const alt = `${'A'.repeat(2823)}\n`
    expect(alt).toHaveLength(2824)
    const card = parseCardJson({
      type: 'marinara_character',
      data: {
        spec: 'chara_card_v2',
        data: {
          name: 'Mira Vale',
          first_mes: first,
          alternate_greetings: [alt, '   ', 'Second greeting.\n'],
        },
        metadata: { comment: '' },
      },
    })
    const character = cardToCharacter(card)
    expect(character.greeting).toBe(first)
    expect(character.alternateGreetings?.[0]).toBe(alt)
    expect(character.alternateGreetings?.[0]).toHaveLength(2824)
    expect(character.alternateGreetings).toEqual([alt, 'Second greeting.\n'])
    const exported = exportMarinaraCard(character, 'character') as { data: { data: { first_mes: string; alternate_greetings: string[] } } }
    expect(exported.data.data.first_mes).toBe(first)
    expect(exported.data.data.alternate_greetings[0]).toBe(alt)
    expect(exported.data.data.alternate_greetings[1]).toBe('Second greeting.\n')
  })

  it('preserves original metadata.comment even when it is empty', () => {
    const card = parseCardJson({
      type: 'marinara_character',
      data: {
        spec: 'chara_card_v2',
        data: { name: 'Mira Vale', first_mes: 'Hi', creator_notes: '<p>Private note</p>' },
        metadata: { createdAt: 'a', updatedAt: 'b', comment: '' },
      },
    })
    const exported = exportMarinaraCard(cardToCharacter(card), 'character') as { data: { metadata: { comment: string } } }
    expect(exported.data.metadata.comment).toBe('')
    const kept = parseCardJson({
      type: 'marinara_character',
      data: {
        spec: 'chara_card_v2',
        data: { name: 'Mira Vale', first_mes: 'Hi', creator_notes: 'Notes' },
        metadata: { comment: 'Original comment' },
      },
    })
    const keptExport = exportMarinaraCard(cardToCharacter(kept), 'character') as { data: { metadata: { comment: string } } }
    expect(keptExport.data.metadata.comment).toBe('Original comment')
  })
})
