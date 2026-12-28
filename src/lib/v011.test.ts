import { afterEach, describe, expect, it } from 'vitest'
import { APP_VERSION } from '../version'
import { extractJsonValue, withJsonRetry } from './agentJson'
import { shouldRunAgent, ensureAgentRuntime } from './agentConfig'
import { setAgentCompleter } from './agentComplete'
import {
  parseCyoaPayload,
  parseLoreDraftPayload,
  parseQuestPayload,
  parseRelationshipPayload,
  parseStatePayload,
  parseSummaryPayload,
  runCyoaChoices,
  runLorekeeper,
  runQuestTracker,
  runRelationshipTracker,
  runStateTracker,
  runSummarizer,
} from './agentRunners'
import { demoAgentReply } from './demoAgents'
import { cosineSimilarity } from './semanticLore'
import { embedTexts, scoreLoreEntries, setLocalEmbedder } from './embeddings'
import { d100Parts, d100Total, quaternionForValue, readTopFace } from './diceGeometry'
import { assembleDmBlock } from './dmPrompt'
import { createLorebook, emptyLorebookEntry } from './lorebooks'
import { activateLorebooks } from './lorebookActivate'
import { ensureAppSettings } from './appSettings'
import type { ChatSession, ConnectorConfig, World } from '../types'

const connector: ConnectorConfig = {
  id: 'text-primary',
  kind: 'text',
  provider: 'xai',
  label: 'xAI',
  baseUrl: 'https://api.x.ai/v1',
  apiKey: 'test-key',
  model: 'grok-4.7',
  enabled: true,
}

afterEach(() => {
  setAgentCompleter(null)
  setLocalEmbedder(null)
})

describe('v0.1.3 agents, embeddings, and dice mapping', () => {
  it('bumps the app version', () => {
    expect(APP_VERSION).toBe('0.1.3')
  })

  it('extracts JSON and retries invalid agent replies', async () => {
    expect(extractJsonValue('```json\n{"ok":true}\n```')).toEqual({ ok: true })
    let calls = 0
    const parsed = await withJsonRetry({
      attempts: 3,
      run: async () => {
        calls += 1
        return calls === 1 ? 'not json' : '{"summary":"The gate opens at dusk."}'
      },
      parse: (raw) => parseSummaryPayload(raw),
    })
    expect(parsed).toContain('gate')
    expect(calls).toBe(2)
  })

  it('runs each tracker agent from mocked LLM JSON', async () => {
    setAgentCompleter(async (request) => {
      if (request.agentId === 'quests') {
        return JSON.stringify({
          quests: [{ title: 'Find the lantern', status: 'active', objectives: ['Search the gate'], notes: 'Lyria asked for help.' }],
        })
      }
      if (request.agentId === 'relationships') {
        return JSON.stringify({
          relationships: [{ fromName: 'Wanderer', toName: 'Lyria', label: 'warming', score: 2, notes: 'They shared the lantern.' }],
        })
      }
      if (request.agentId === 'state') {
        return JSON.stringify({
          location: 'Ashen Gate',
          time: 'Night',
          weather: 'rain',
          present: ['Wanderer', 'Lyria'],
          inventory: 'Lantern',
          notes: 'The stones are wet.',
        })
      }
      if (request.agentId === 'summarizer') return JSON.stringify({ summary: 'Wanderer and Lyria reached the Ashen Gate in the rain.' })
      if (request.agentId === 'lorekeeper') {
        return JSON.stringify({
          drafts: [{ action: 'create', keys: ['Ashen Gate'], content: 'The Ashen Gate opens only for lantern-bearers.', comment: 'Ashen Gate' }],
        })
      }
      if (request.agentId === 'cyoa') {
        return JSON.stringify({
          choices: [
            { label: 'Enter', text: 'I step through the gate.' },
            { label: 'Wait', text: 'I wait and listen.' },
            { label: 'Ask', text: 'I ask who keeps the gate.' },
          ],
        })
      }
      return '{}'
    })
    const request = { connector, demoMode: false }
    const messages = [{ id: '1', role: 'assistant' as const, speakerName: 'Lyria', content: 'The Ashen Gate waits in the rain.', createdAt: 1 }]
    const quests = await runQuestTracker({ request, messages, quests: [], contextMessages: 6 })
    expect(quests[0].title).toMatch(/lantern/i)
    expect(quests[0].objectives).toContain('Search the gate')
    const relationships = await runRelationshipTracker({ request, messages, relationships: [], names: ['Wanderer', 'Lyria'], contextMessages: 6 })
    expect(relationships[0].score).toBe(2)
    expect(relationships[0].notes).toMatch(/lantern/i)
    const state = await runStateTracker({ request, messages, contextMessages: 6 })
    expect(state.location).toBe('Ashen Gate')
    expect(state.present).toContain('Lyria')
    expect(state.weather).toBe('rain')
    expect(await runSummarizer({ request, messages, contextMessages: 8 })).toMatch(/Ashen Gate/)
    const book = createLorebook('World')
    const drafts = await runLorekeeper({ request, messages, book, contextMessages: 8 })
    expect(drafts[0].keys).toContain('Ashen Gate')
    const choices = await runCyoaChoices({ request, messages, count: 3, contextMessages: 6, guide: 'be cautious' })
    expect(choices).toHaveLength(3)
    expect(parseCyoaPayload(demoAgentReply('cyoa', 'guided cautious'), 3).length).toBeGreaterThanOrEqual(2)
    expect(parseQuestPayload(demoAgentReply('quests', 'lantern'), [])[0].objectives?.length).toBeGreaterThan(0)
    expect(parseRelationshipPayload(demoAgentReply('relationships', ''), [])[0].fromName).toBe('Wanderer')
    expect(parseStatePayload(demoAgentReply('state', 'Previous state:\n{"weather":"wind"}\n\nRecent story:\nNarrator: The wind carried soot.\nWanderer: We arrive at night in the rain.'), undefined).weather).toBe('rain')
    expect(parseStatePayload(demoAgentReply('state', 'Previous state:\n{"weather":"wind"}\n\nRecent story:\nNarrator: The wind carried soot.\nWanderer: We arrive at night in the rain.'), undefined).time.toLowerCase()).toBe('night')
    expect(parseLoreDraftPayload(demoAgentReply('lorekeeper', 'Target lorebook: World\n\nRecent story:\nThe Ashen Gate remembers every traveler who carried a lantern.'), book.id)[0].content).not.toMatch(/Target lorebook/)
  })

  it('honors agent run timing settings', () => {
    expect(shouldRunAgent({ enabled: true, timing: 'after-reply', every: 1, messagesSinceRun: 0, addedMessages: 2 })).toBe(true)
    expect(shouldRunAgent({ enabled: true, timing: 'every-n', every: 8, messagesSinceRun: 4, addedMessages: 2 })).toBe(false)
    expect(shouldRunAgent({ enabled: true, timing: 'every-n', every: 8, messagesSinceRun: 6, addedMessages: 2 })).toBe(true)
    expect(shouldRunAgent({ enabled: true, timing: 'manual', every: 1, messagesSinceRun: 9, addedMessages: 2 })).toBe(false)
    expect(shouldRunAgent({ enabled: true, timing: 'manual', every: 1, messagesSinceRun: 0, addedMessages: 0, manual: true })).toBe(true)
    expect(ensureAgentRuntime('lorekeeper', { every: 8 }).every).toBe(8)
    expect(ensureAppSettings(null).embeddingBackend).toBe('local')
  })

  it('scores lore with mocked MiniLM-style embeddings and keeps keyword default', async () => {
    setLocalEmbedder(async (texts) => texts.map((text) => {
      const vector = new Float64Array(4)
      vector[0] = /harbor|salt|lamp/i.test(text) ? 1 : 0.05
      vector[1] = /recipe|cooking/i.test(text) ? 1 : 0.05
      vector[2] = 0.1
      vector[3] = 0.1
      const mag = Math.hypot(...vector) || 1
      return vector.map((value) => value / mag)
    }))
    const related = await embedTexts({ texts: ['moonlit harbor lamp oil', 'The moonlit harbor smells of salt and lamp oil.'], backend: 'local', connectors: [] })
    const far = await embedTexts({ texts: ['moonlit harbor lamp oil', 'completely unrelated cooking recipe'], backend: 'local', connectors: [] })
    expect(cosineSimilarity(related.vectors[0], related.vectors[1])).toBeGreaterThan(cosineSimilarity(far.vectors[0], far.vectors[1]))
    const scored = await scoreLoreEntries({
      query: 'moonlit harbor lamp oil',
      entries: [{ id: 'harbor', text: 'The moonlit harbor smells of salt and lamp oil.' }],
      backend: 'local',
      connectors: [],
      threshold: 0.3,
    })
    expect(scored.scores.harbor.matched).toBe(true)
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
      semanticScores: { [`${book.id}:${book.entries[0].id}`]: { matched: true, score: 0.81 } },
      random: () => 0,
    })
    expect(result.activated[0].source).toBe('semantic')
    expect(result.activated[0].matchedKeys[0]).toContain('0.81')
    const keywordBook = createLorebook('Keys')
    keywordBook.isGlobal = true
    keywordBook.entries = [{ ...emptyLorebookEntry(), keys: ['harbor'], content: 'Harbor notes', comment: 'Harbor' }]
    const keyword = activateLorebooks({
      lorebooks: [keywordBook],
      bindings: [],
      worldId: 'world',
      characters: [],
      messages: [{ id: '1', role: 'user', speakerName: 'You', content: 'harbor', createdAt: 1 }],
      userText: 'harbor',
      random: () => 0,
    })
    expect(keyword.activated[0].source).toBe('keyword')
  })

  it('maps every supported die so the top face matches the result', () => {
    for (const sides of [4, 6, 8, 10, 12, 20]) {
      for (let value = 1; value <= sides; value += 1) {
        expect(readTopFace(sides, quaternionForValue(sides, value))).toBe(value)
      }
    }
    for (let tens = 0; tens <= 9; tens += 1) {
      expect(readTopFace(100, quaternionForValue(100, tens))).toBe(tens)
    }
    expect(d100Total(0, 0)).toBe(100)
    expect(d100Parts(100)).toEqual({ tens: 0, units: 0 })
    expect(d100Parts(37)).toEqual({ tens: 3, units: 7 })
    expect(d100Total(3, 7)).toBe(37)
  })

  it('writes a real SRD DM layer that waits for honest rolls', () => {
    const block = assembleDmBlock(
      { playMode: 'game', ruleset: 'dnd-5.2.1', dmStrictness: 'strict' } as ChatSession,
      { id: 'w', name: 'Eldoria', tagline: '', ruleset: 'dnd-5.2.1', gmStyle: 'tabletop', contentBoundary: 'standard' } as World,
    )
    expect(block).toContain('SRD 5.2.1')
    expect(block).toContain('Never invent dice totals')
    expect(block).toMatch(/saving throws|attack rolls/)
  })
})
