import type { ChatMessage, ConnectorConfig, PowerUserSettings } from '../types'

export interface ChatTurn {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export interface ConnectionStatus {
  ok: boolean
  message: string
}

function headersFor(connector: ConnectorConfig): HeadersInit {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (connector.apiKey) {
    if (connector.id === 'anthropic') {
      headers['x-api-key'] = connector.apiKey
      headers['anthropic-version'] = '2023-06-01'
    } else if (connector.id === 'gemini') {
      // Gemini uses query key
    } else {
      headers.Authorization = `Bearer ${connector.apiKey}`
    }
  }
  return headers
}

export async function testConnector(connector: ConnectorConfig): Promise<ConnectionStatus> {
  if (connector.id === 'demo') return { ok: true, message: 'Demo responder is always available.' }
  try {
    if (connector.id === 'ollama') {
      const res = await fetch(`${connector.baseUrl.replace(/\/$/, '')}/api/tags`)
      if (!res.ok) return { ok: false, message: `Ollama returned ${res.status}` }
      return { ok: true, message: 'Ollama is reachable.' }
    }
    if (connector.id === 'koboldcpp') {
      const res = await fetch(`${connector.baseUrl.replace(/\/$/, '')}/api/v1/model`)
      if (!res.ok) return { ok: false, message: `KoboldCpp returned ${res.status}` }
      return { ok: true, message: 'KoboldCpp is reachable.' }
    }
    if (connector.id === 'gemini') {
      const url = `${connector.baseUrl.replace(/\/$/, '')}/models?key=${encodeURIComponent(connector.apiKey)}`
      const res = await fetch(url)
      if (!res.ok) return { ok: false, message: `Gemini returned ${res.status}` }
      return { ok: true, message: 'Gemini accepted the key.' }
    }
    if (connector.id === 'anthropic') {
      const res = await fetch(`${connector.baseUrl.replace(/\/$/, '')}/v1/models`, { headers: headersFor(connector) })
      if (!res.ok) return { ok: false, message: `Anthropic returned ${res.status}` }
      return { ok: true, message: 'Anthropic is reachable.' }
    }
    if (connector.kind !== 'text') {
      const res = await fetch(connector.baseUrl, { method: 'GET' }).catch(() => null)
      if (res && res.ok) return { ok: true, message: `${connector.name} answered.` }
      return {
        ok: Boolean(connector.apiKey) || connector.local,
        message: connector.local
          ? 'Local endpoint saved. Start the service and allow browser CORS if the ping is blocked.'
          : connector.apiKey
            ? 'Key saved. Live generation will use this connector.'
            : 'Add an API key to enable this provider.',
      }
    }
    const base = connector.baseUrl.replace(/\/$/, '')
    const modelsUrl = base.endsWith('/v1') ? `${base}/models` : `${base}/v1/models`
    const res = await fetch(modelsUrl, { headers: headersFor(connector) })
    if (!res.ok) return { ok: false, message: `${connector.name} returned ${res.status}` }
    return { ok: true, message: `${connector.name} is reachable.` }
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? `${error.message}. Demo mode remains available.` : 'Connection failed. Demo mode remains available.',
    }
  }
}

function toTurns(system: string, history: ChatMessage[], userText: string): ChatTurn[] {
  const turns: ChatTurn[] = [{ role: 'system', content: system }]
  for (const msg of history.slice(-16)) {
    if (msg.role === 'user') turns.push({ role: 'user', content: msg.content })
    else turns.push({ role: 'assistant', content: `${msg.speakerName}: ${msg.content}` })
  }
  turns.push({ role: 'user', content: userText })
  return turns
}

export async function generateLiveReply(
  connector: ConnectorConfig,
  system: string,
  history: ChatMessage[],
  userText: string,
  power: PowerUserSettings,
): Promise<string> {
  const turns = toTurns(system, history, userText)
  if (connector.id === 'ollama') {
    const res = await fetch(`${connector.baseUrl.replace(/\/$/, '')}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: connector.model || 'llama3.1',
        messages: turns,
        stream: false,
        options: { temperature: power.temperature, top_p: power.topP },
      }),
    })
    if (!res.ok) throw new Error(`Ollama error ${res.status}`)
    const data = (await res.json()) as { message?: { content?: string } }
    return data.message?.content?.trim() || ''
  }
  if (connector.id === 'koboldcpp') {
    const prompt = turns.map((t) => `${t.role}: ${t.content}`).join('\n')
    const res = await fetch(`${connector.baseUrl.replace(/\/$/, '')}/api/v1/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt, max_length: power.maxTokens, temperature: power.temperature, top_p: power.topP }),
    })
    if (!res.ok) throw new Error(`KoboldCpp error ${res.status}`)
    const data = (await res.json()) as { results?: { text?: string }[] }
    return data.results?.[0]?.text?.trim() || ''
  }
  if (connector.id === 'anthropic') {
    const res = await fetch(`${connector.baseUrl.replace(/\/$/, '')}/v1/messages`, {
      method: 'POST',
      headers: headersFor(connector),
      body: JSON.stringify({
        model: connector.model || 'claude-3-5-sonnet-latest',
        max_tokens: power.maxTokens,
        temperature: power.temperature,
        system,
        messages: turns.filter((t) => t.role !== 'system').map((t) => ({ role: t.role, content: t.content })),
      }),
    })
    if (!res.ok) throw new Error(`Anthropic error ${res.status}`)
    const data = (await res.json()) as { content?: { text?: string }[] }
    return data.content?.map((c) => c.text ?? '').join('\n').trim() || ''
  }
  if (connector.id === 'gemini') {
    const model = connector.model || 'gemini-1.5-flash'
    const url = `${connector.baseUrl.replace(/\/$/, '')}/models/${model}:generateContent?key=${encodeURIComponent(connector.apiKey)}`
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: turns.filter((t) => t.role !== 'system').map((t) => ({
          role: t.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: t.content }],
        })),
        systemInstruction: { parts: [{ text: system }] },
        generationConfig: { temperature: power.temperature, topP: power.topP, maxOutputTokens: power.maxTokens },
      }),
    })
    if (!res.ok) throw new Error(`Gemini error ${res.status}`)
    const data = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] }
    return data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('')?.trim() || ''
  }
  if (connector.id === 'novelai') {
    const res = await fetch(`${connector.baseUrl.replace(/\/$/, '')}/ai/generate`, {
      method: 'POST',
      headers: headersFor(connector),
      body: JSON.stringify({
        input: turns.map((t) => t.content).join('\n'),
        model: connector.model || 'kayra-v1',
        parameters: { temperature: power.temperature, max_length: power.maxTokens },
      }),
    })
    if (!res.ok) throw new Error(`NovelAI error ${res.status}`)
    const data = (await res.json()) as { output?: string }
    return data.output?.trim() || ''
  }

  const base = connector.baseUrl.replace(/\/$/, '')
  const url = base.endsWith('/chat/completions') ? base : `${base}/chat/completions`
  const res = await fetch(url, {
    method: 'POST',
    headers: headersFor(connector),
    body: JSON.stringify({
      model: connector.model || 'gpt-4o-mini',
      temperature: power.temperature,
      top_p: power.topP,
      max_tokens: power.maxTokens,
      messages: turns,
    }),
  })
  if (!res.ok) throw new Error(`${connector.name} error ${res.status}`)
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] }
  return data.choices?.[0]?.message?.content?.trim() || ''
}

export async function searchWeb(query: string, braveKey: string, tavilyKey: string) {
  if (braveKey) {
    const res = await fetch(`https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(query)}`, {
      headers: { Accept: 'application/json', 'X-Subscription-Token': braveKey },
    })
    if (!res.ok) throw new Error(`Brave search failed (${res.status})`)
    const data = (await res.json()) as { web?: { results?: { title: string; url: string; description: string }[] } }
    return (data.web?.results ?? []).map((r) => ({ title: r.title, url: r.url, snippet: r.description }))
  }
  if (tavilyKey) {
    const res = await fetch('https://api.tavily.com/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ api_key: tavilyKey, query }),
    })
    if (!res.ok) throw new Error(`Tavily search failed (${res.status})`)
    const data = (await res.json()) as { results?: { title: string; url: string; content: string }[] }
    return (data.results ?? []).map((r) => ({ title: r.title, url: r.url, snippet: r.content }))
  }
  throw new Error('Add a Brave or Tavily API key, or fetch a direct JSON/GitHub URL.')
}

export async function fetchPackUrl(url: string): Promise<unknown> {
  const parsed = new URL(url)
  if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('Only http(s) URLs can be fetched')
  const res = await fetch(parsed.toString())
  if (!res.ok) throw new Error(`Fetch failed (${res.status})`)
  return res.json()
}
