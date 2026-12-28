import { afterEach, describe, expect, it, vi } from 'vitest'
import { APP_VERSION } from '../version'
import { extractJsonValue, repairTruncatedJson } from './agentJson'
import { completeAgentDetailed, setAgentCompleter } from './agentComplete'
import { defaultMaxTokensForAgent, mapPool } from './agentConfig'
import { parseLoreDraftPayload, parseDiceRefereePayload, runDiceReferee, runLorekeeper } from './agentRunners'
import { nearestXaiAspectRatio, buildXaiImagePayload } from './imageAspect'
import { generateImage } from './imageGen'
import { resetProxyCache } from './http'
import { defaultEmbeddingModel, embedTexts, resetEmbeddingLogs, setLocalEmbedder } from './embeddings'
import { buildPendingDiceCheck, refereeRollMessage, refereeStrictnessBlock } from './diceReferee'
import { runPostReplyAgents } from './postReplyAgents'
import { mulberry32, readLandedFace, simulateThrow, simulateUntilValue } from './dicePhysics'
import { solidForSides } from './diceSolids'
import { createLorebook } from './lorebooks'
import { DEFAULT_APP_SETTINGS } from './appSettings'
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
  resetEmbeddingLogs()
  resetProxyCache()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('v0.1.2 live-test fixes', () => {
  it('bumps the app version', () => {
    expect(APP_VERSION).toBe('0.1.2')
  })

  it('repairs truncated JSON arrays and retries after a length finish', async () => {
    const truncated = '{"drafts":[{"action":"create","keys":["Ashen Gate"],"content":"The gate opens for lantern-bearers.","comment":"Ashen Gate"},{"action":"create","keys":["Lyria"],"content":"Lyria keeps the'
    expect(repairTruncatedJson(truncated)).toContain('Ashen Gate')
    const parsed = extractJsonValue(truncated) as { drafts: Array<{ keys: string[] }> }
    expect(parsed.drafts[0].keys).toContain('Ashen Gate')
    expect(parseLoreDraftPayload(truncated, 'book')[0].keys).toContain('Ashen Gate')

    const budgets: number[] = []
    resetProxyCache()
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input).includes('/api/library/status')) return new Response('no', { status: 404 })
      const body = JSON.parse(String(init?.body ?? '{}')) as { max_tokens?: number }
      budgets.push(body.max_tokens ?? 0)
      if ((body.max_tokens ?? 0) < 3000) {
        return new Response(JSON.stringify({
          choices: [{ finish_reason: 'length', message: { content: '{"drafts":[{"keys":["Gate"]' } }],
        }), { status: 200, headers: { 'content-type': 'application/json' } })
      }
      return new Response(JSON.stringify({
        choices: [{ finish_reason: 'stop', message: { content: '{"drafts":[{"action":"create","keys":["Ashen Gate"],"content":"Lantern law.","comment":"Gate"}]}' } }],
      }), { status: 200, headers: { 'content-type': 'application/json' } })
    }))
    const result = await completeAgentDetailed({
      agentId: 'lorekeeper',
      connector,
      system: 'json',
      user: 'story',
      demoMode: false,
      maxTokens: 2048,
    })
    expect(budgets[0]).toBe(2048)
    expect(budgets[1]).toBeGreaterThan(2048)
    expect(result.finishReason).toBe('stop')
    expect(defaultMaxTokensForAgent('lorekeeper')).toBeGreaterThanOrEqual(2048)
    expect(defaultMaxTokensForAgent('relationships')).toBeGreaterThanOrEqual(2048)
  })

  it('sends xAI image params without size and maps aspect ratio', async () => {
    expect(nearestXaiAspectRatio(832, 1216)).toBe('2:3')
    expect(nearestXaiAspectRatio(1216, 832)).toBe('3:2')
    expect(nearestXaiAspectRatio(1024, 1024)).toBe('1:1')
    const payload = buildXaiImagePayload({ model: 'grok-imagine-image', prompt: 'lantern', width: 832, height: 1216, extra: { size: '832x1216' } })
    expect(payload.size).toBeUndefined()
    expect(payload.aspect_ratio).toBe('2:3')
    expect(payload.response_format).toBe('b64_json')

    resetProxyCache()
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.includes('/api/library/status')) return new Response('no', { status: 404 })
      if (url.startsWith('data:')) return new Response(Uint8Array.from([1, 2, 3, 4]), { status: 200, headers: { 'content-type': 'image/png' } })
      const body = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>
      expect(url).toContain('/images/generations')
      expect(body.size).toBeUndefined()
      expect(body.aspect_ratio).toBe('2:3')
      expect(body.model).toBe('grok-imagine-image')
      return new Response(JSON.stringify({ data: [{ b64_json: btoa('png-bytes') }] }), { status: 200, headers: { 'content-type': 'application/json' } })
    })
    vi.stubGlobal('fetch', fetchMock)
    vi.stubGlobal('FileReader', class {
      result = 'data:image/png;base64,cG5nLWJ5dGVz'
      onload: ((event: { target: { result: string } }) => void) | null = null
      readAsDataURL() { this.onload?.({ target: this }) }
    })
    const imageConnector: ConnectorConfig = {
      id: 'image-primary',
      kind: 'image',
      provider: 'xai-image',
      label: 'xAI Image',
      baseUrl: 'https://api.x.ai/v1',
      apiKey: 'xai-test',
      model: 'grok-imagine-image',
      enabled: true,
    }
    const generated = await generateImage({ prompt: 'lantern hall', negative: 'text', connector: imageConnector, width: 832, height: 1216 })
    expect(generated.mocked).toBe(false)
  })

  it('does not save a placeholder when a live image request fails', async () => {
    resetProxyCache()
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      if (String(input).includes('/api/library/status')) return new Response('no', { status: 404 })
      return new Response(JSON.stringify({ error: 'Argument not supported: size' }), { status: 400, headers: { 'content-type': 'application/json' } })
    }))
    const imageConnector: ConnectorConfig = {
      id: 'image-primary',
      kind: 'image',
      provider: 'xai-image',
      label: 'xAI Image',
      baseUrl: 'https://api.x.ai/v1',
      apiKey: 'xai-test',
      model: 'grok-imagine-image',
      enabled: true,
    }
    await expect(generateImage({ prompt: 'fail', negative: '', connector: imageConnector, width: 832, height: 1216 })).rejects.toThrow(/HTTP 400|Argument not supported|Image provider/)
    const demo = await generateImage({ prompt: 'fail', negative: '', connector: imageConnector, demoMode: true })
    expect(demo.mocked).toBe(true)
  })

  it('never derives the embedding model from the URL path', async () => {
    expect(defaultEmbeddingModel('xai', 'https://api.x.ai/v1')).toBe('')
    expect(defaultEmbeddingModel('xai', 'https://api.x.ai/v1')).not.toBe('v1')
    expect(defaultEmbeddingModel('openai')).toBe('text-embedding-3-small')
    setLocalEmbedder(async (texts) => texts.map(() => {
      const vector = new Float64Array([1, 0, 0, 0])
      return vector
    }))
    resetProxyCache()
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('/api/library/status')) return new Response('no', { status: 404 })
      if (url.includes('/embedding-models')) return new Response(JSON.stringify({ models: [] }), { status: 200 })
      if (url.includes('/models')) return new Response(JSON.stringify({ data: [{ id: 'grok-4.7' }] }), { status: 200 })
      if (url.includes('/embeddings')) return new Response('missing', { status: 404 })
      return new Response('no', { status: 404 })
    }))
    const embedded = await embedTexts({
      texts: ['harbor lamp'],
      backend: 'provider',
      connectors: [connector],
    })
    expect(embedded.backend).toBe('local')
    expect(embedded.model).toBe('all-MiniLM-L6-v2')
  })

  it('offers a referee roll and respects DM strictness', async () => {
    const world = { id: 'w', name: 'Eldoria', tagline: '', ruleset: 'dnd-5.2.1', gmStyle: 'tabletop', contentBoundary: 'standard' } as World
    const strictChat = { playMode: 'game', ruleset: 'dnd-5.2.1', dmStrictness: 'strict' } as ChatSession
    const looseChat = { playMode: 'game', ruleset: 'dnd-5.2.1', dmStrictness: 'loose' } as ChatSession
    expect(refereeStrictnessBlock(strictChat, world)).toMatch(/strictly|Never invent dice totals/)
    expect(refereeStrictnessBlock(looseChat, world)).toMatch(/Story-first|rule of cool/)
    let seen = ''
    setAgentCompleter(async (request) => {
      seen = request.user
      return JSON.stringify({
        needsRoll: true,
        expression: '1d20',
        reason: 'Wisdom (Perception) DC 14',
        check: 'Perception',
        dc: 14,
        skill: 'perception',
        enemyTurn: false,
      })
    })
    const advice = await runDiceReferee({
      request: { connector, demoMode: false },
      messages: [{ id: '1', role: 'user', speakerName: 'Wanderer', content: 'I search the wet stones.', createdAt: 1 }],
      contextMessages: 4,
      combatActive: false,
      chat: strictChat,
      world,
    })
    expect(advice.needsRoll).toBe(true)
    expect(seen).toMatch(/strictly|SRD 5.2.1/)
    const pending = buildPendingDiceCheck(advice, {
      id: 's', ownerId: 'p', ownerKind: 'persona', ruleset: 'dnd-5.2.1', name: 'Wanderer', species: 'Human', className: 'Rogue', subclass: '', background: '', alignment: '',
      level: 3, abilities: { str: 10, dex: 14, con: 12, int: 10, wis: 16, cha: 10 }, proficiency: 2, saveProficiencies: [], skillProficiencies: ['perception'],
      ac: 14, hp: 20, maxHp: 20, tempHp: 0, initiative: 2, speed: 30, attacks: [], spells: [], spellSlots: [], features: [], inventory: [], gold: 0, conditions: [], trackerFields: [], notes: '',
    })
    expect(pending.expression).toMatch(/1d20\+5/)
    expect(pending.dc).toBe(14)
    expect(refereeRollMessage(pending, 17, '1d20+5: [12] + 5 = 17')).toContain('17')
    expect(parseDiceRefereePayload('{"needsRoll":true,"expression":"1d20+2","reason":"Athletics DC 12"}').needsRoll).toBe(true)
  })

  it('runs independent agents with a concurrency limit', async () => {
    let current = 0
    let max = 0
    const started: string[] = []
    setAgentCompleter(async (request) => {
      started.push(request.agentId)
      current += 1
      max = Math.max(max, current)
      await new Promise((resolve) => setTimeout(resolve, 30))
      current -= 1
      if (request.agentId === 'quests') return JSON.stringify({ quests: [{ title: 'Find the lantern', status: 'active', notes: '' }] })
      if (request.agentId === 'relationships') return JSON.stringify({ relationships: [{ fromName: 'Wanderer', toName: 'Lyria', label: 'watchful', score: 1, notes: 'Careful.' }] })
      if (request.agentId === 'state') return JSON.stringify({ location: 'Ashen Gate', time: 'Night', weather: 'rain', inventory: '', notes: '' })
      return '{}'
    })
    const chat = {
      id: 'chat',
      agents: { illustrator: false, summarizer: false, state: true, dice: false, quests: true, relationships: true, cyoa: false, lorekeeper: false, maps: false },
    } as ChatSession
    const progress: string[] = []
    const result = await runPostReplyAgents({
      chat,
      messages: [{ id: '1', role: 'assistant', speakerName: 'Lyria', content: 'The gate waits.', createdAt: 1 }],
      names: ['Wanderer', 'Lyria'],
      lorebooks: [createLorebook('World')],
      connectors: [connector],
      settings: { ...DEFAULT_APP_SETTINGS, agentConcurrency: 2 },
      demoMode: false,
      addedMessages: 2,
      combatActive: false,
      onProgress: (id, status) => progress.push(`${id}:${status}`),
    })
    expect(result.chat.quests?.[0].title).toMatch(/lantern/i)
    expect(result.chat.sceneState?.location).toBe('Ashen Gate')
    expect(max).toBeLessThanOrEqual(2)
    expect(max).toBeGreaterThan(1)
    expect(progress.some((item) => item.endsWith(':running'))).toBe(true)
    const pooled = await mapPool([1, 2, 3, 4], 2, async (value) => value * 2)
    expect(pooled).toEqual([2, 4, 6, 8])
  })

  it('reads the physically landed polyhedron face', () => {
    for (const sides of [4, 6, 8, 10, 12, 20]) {
      const solid = solidForSides(sides)
      expect(solid.faces.length).toBe(sides === 10 ? 10 : sides)
      const landed = simulateThrow({
        sides,
        seed: {
          position: [0.2, 4.4, -0.3],
          quaternion: { x: 0.2, y: 0.1, z: 0.3, w: 0.9 },
          velocity: [1.2, 0.8, -1.1],
          angularVelocity: [7, -5, 4],
        },
      })
      expect(landed.landed).toBeGreaterThanOrEqual(sides === 10 ? 1 : 1)
      expect(landed.landed).toBeLessThanOrEqual(sides)
      expect(readLandedFace(sides, landed.frames.at(-1)?.quaternion ?? { x: 0, y: 0, z: 0, w: 1 })).toBeGreaterThan(0)
    }
    const matched = simulateUntilValue({ sides: 6, value: 4, rng: mulberry32(21), attempts: 80 })
    expect(matched.landed).toBe(4)
    const percentile = solidForSides(10, true)
    expect(percentile.faceValues).toContain(0)
    expect(percentile.faceValues).toContain(9)
  })

  it('runs Lorebook Keeper from compact mocked JSON', async () => {
    setAgentCompleter(async () => JSON.stringify({
      drafts: [{ action: 'create', keys: ['Ashen Gate'], content: 'The Ashen Gate opens only for lantern-bearers.', comment: 'Ashen Gate' }],
    }))
    const drafts = await runLorekeeper({
      request: { connector, demoMode: false, maxTokens: 4096 },
      messages: [{ id: '1', role: 'assistant', speakerName: 'Lyria', content: 'The Ashen Gate waits.', createdAt: 1 }],
      book: createLorebook('World'),
      contextMessages: 6,
    })
    expect(drafts[0].content.length).toBeLessThanOrEqual(280)
  })
})
