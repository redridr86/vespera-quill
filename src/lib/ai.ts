import type { ConnectorConfig } from '../types'
import { defaultImageSettings, defaultModelForProvider } from './imageSettings'
import { proxyFetch, readErrorDetail } from './http'
import { reportError } from './errorReport'

export const TEXT_PROVIDERS = [
  { id: 'demo', label: 'Demo / Mock Responder', local: true, defaultUrl: '', defaultModel: 'vespera-demo' },
  { id: 'koboldcpp', label: 'KoboldCpp (local)', local: true, defaultUrl: 'http://127.0.0.1:5001/v1', defaultModel: 'koboldcpp' },
  { id: 'ollama', label: 'Ollama (local)', local: true, defaultUrl: 'http://127.0.0.1:11434/v1', defaultModel: 'llama3.1' },
  { id: 'lmstudio', label: 'LM Studio (local)', local: true, defaultUrl: 'http://127.0.0.1:1234/v1', defaultModel: 'local-model' },
  { id: 'llamacpp', label: 'llama.cpp (local)', local: true, defaultUrl: 'http://127.0.0.1:8080/v1', defaultModel: 'local-model' },
  { id: 'novelai', label: 'NovelAI', local: false, defaultUrl: 'https://text.novelai.net/oa/v1', defaultModel: 'kayra-v1' },
  { id: 'openrouter', label: 'OpenRouter', local: false, defaultUrl: 'https://openrouter.ai/api/v1', defaultModel: 'openrouter/auto' },
  { id: 'xai', label: 'xAI (Grok)', local: false, defaultUrl: 'https://api.x.ai/v1', defaultModel: 'grok-4.7' },
  { id: 'openai', label: 'OpenAI', local: false, defaultUrl: 'https://api.openai.com/v1', defaultModel: 'gpt-4.1' },
  { id: 'anthropic', label: 'Anthropic', local: false, defaultUrl: 'https://api.anthropic.com', defaultModel: 'claude-sonnet-4-5' },
  { id: 'gemini', label: 'Google Gemini', local: false, defaultUrl: 'https://generativelanguage.googleapis.com/v1beta', defaultModel: 'gemini-2.0-flash' },
  { id: 'deepseek', label: 'DeepSeek', local: false, defaultUrl: 'https://api.deepseek.com/v1', defaultModel: 'deepseek-chat' },
  { id: 'groq', label: 'Groq', local: false, defaultUrl: 'https://api.groq.com/openai/v1', defaultModel: 'llama-3.3-70b-versatile' },
  { id: 'custom', label: 'OpenAI-compatible custom', local: false, defaultUrl: 'http://127.0.0.1:8000/v1', defaultModel: 'custom-model' },
] as const

export const IMAGE_PROVIDERS = [
  { id: 'comfyui', label: 'ComfyUI (local)', defaultUrl: 'http://127.0.0.1:8188' },
  { id: 'a1111', label: 'Automatic1111 / Forge (local)', defaultUrl: 'http://127.0.0.1:7860' },
  { id: 'invokeai', label: 'InvokeAI (local)', defaultUrl: 'http://127.0.0.1:9090' },
  { id: 'novelai-image', label: 'NovelAI Image', defaultUrl: 'https://image.novelai.net' },
  { id: 'flux', label: 'Flux', defaultUrl: 'https://api.bfl.ml' },
  { id: 'replicate', label: 'Replicate', defaultUrl: 'https://api.replicate.com/v1' },
  { id: 'fal', label: 'Fal', defaultUrl: 'https://fal.run' },
  { id: 'xai-image', label: 'xAI Image', defaultUrl: 'https://api.x.ai/v1' },
] as const

export const VIDEO_PROVIDERS = [
  { id: 'comfyui-video', label: 'ComfyUI Video (local)', defaultUrl: 'http://127.0.0.1:8188' },
  { id: 'runway', label: 'Runway', defaultUrl: 'https://api.dev.runwayml.com' },
  { id: 'kling', label: 'Kling', defaultUrl: 'https://api.klingai.com' },
  { id: 'luma', label: 'Luma', defaultUrl: 'https://api.lumalabs.ai' },
  { id: 'fal-video', label: 'Fal Video', defaultUrl: 'https://fal.run' },
  { id: 'xai-video', label: 'xAI Video', defaultUrl: 'https://api.x.ai/v1' },
] as const

export function defaultConnectors(): ConnectorConfig[] {
  return [
    {
      id: 'text-primary',
      kind: 'text',
      provider: 'demo',
      label: 'Primary creative model',
      baseUrl: '',
      apiKey: '',
      model: 'vespera-demo',
      enabled: true,
    },
    {
      id: 'text-memory',
      kind: 'text',
      provider: 'demo',
      label: 'Fast memory / Story Bible model',
      baseUrl: '',
      apiKey: '',
      model: 'vespera-memory',
      enabled: true,
    },
    {
      id: 'text-agent',
      kind: 'text',
      provider: 'demo',
      label: 'Agent / Illustrator writer',
      baseUrl: '',
      apiKey: '',
      model: 'vespera-demo',
      enabled: true,
    },
    {
      id: 'image-primary',
      kind: 'image',
      provider: 'novelai-image',
      label: 'Image generator',
      name: 'NovelAI',
      baseUrl: 'https://image.novelai.net',
      apiKey: '',
      model: defaultModelForProvider('novelai-image'),
      enabled: true,
      image: defaultImageSettings('novelai-image'),
    },
    {
      id: 'video-primary',
      kind: 'video',
      provider: 'comfyui-video',
      label: 'Video generator',
      baseUrl: 'http://127.0.0.1:8188',
      apiKey: '',
      model: 'video',
      enabled: false,
    },
  ]
}

export async function testConnector(connector: ConnectorConfig): Promise<{ ok: boolean; detail: string }> {
  if (connector.provider === 'demo') return { ok: true, detail: 'Demo responder is ready. No key required.' }
  if (!connector.baseUrl) return { ok: false, detail: 'Set a base URL first.' }
  const url = connector.baseUrl.replace(/\/$/, '')
  try {
    if (connector.provider === 'ollama') {
      const res = await proxyFetch(url.replace(/\/v1$/, '') + '/api/tags', { method: 'GET' })
      return { ok: res.ok, detail: res.ok ? 'Ollama answered.' : `Ollama HTTP ${res.status}` }
    }
    if (connector.provider === 'anthropic') {
      const res = await proxyFetch(`${url}/v1/models`, {
        method: 'GET',
        headers: {
          'x-api-key': connector.apiKey,
          'anthropic-version': '2023-06-01',
        },
      })
      return { ok: res.ok, detail: res.ok ? 'Anthropic reachable.' : `Anthropic HTTP ${res.status}` }
    }
    const modelsUrl = connector.kind === 'text' ? `${url}/models` : url
    const headers: Record<string, string> = {}
    if (connector.apiKey) headers.Authorization = `Bearer ${connector.apiKey}`
    const res = await proxyFetch(modelsUrl, { method: 'GET', headers })
    return { ok: res.ok, detail: res.ok ? `${connector.label} reachable.` : `HTTP ${res.status}` }
  } catch (error) {
    const detail = error instanceof Error ? error.message : 'Connection failed'
    reportError({ source: 'connector', message: detail, details: { provider: connector.provider }, stack: error instanceof Error ? error.stack : undefined })
    return { ok: false, detail }
  }
}

export interface ChatCompletionResult {
  text: string
  finishReason?: string
}

function messageText(content: unknown): string {
  if (typeof content === 'string') return content
  if (Array.isArray(content)) {
    return content.map((part) => {
      if (typeof part === 'string') return part
      if (part && typeof part === 'object' && 'text' in part) return String((part as { text?: string }).text ?? '')
      return ''
    }).join('')
  }
  return ''
}

export async function completeChat(options: {
  connector: ConnectorConfig
  system: string
  messages: { role: 'system' | 'user' | 'assistant'; content: string }[]
  temperature: number
  topP: number
  maxTokens: number
}): Promise<string> {
  const result = await completeChatDetailed(options)
  return result.text
}

export async function completeChatDetailed(options: {
  connector: ConnectorConfig
  system: string
  messages: { role: 'system' | 'user' | 'assistant'; content: string }[]
  temperature: number
  topP: number
  maxTokens: number
}): Promise<ChatCompletionResult> {
  const { connector } = options
  if (connector.provider === 'demo') {
    throw new Error('Demo responder does not call a live provider.')
  }

  if (connector.provider === 'anthropic') {
    const res = await proxyFetch(`${connector.baseUrl.replace(/\/$/, '')}/v1/messages`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': connector.apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: connector.model,
        max_tokens: options.maxTokens,
        temperature: options.temperature,
        system: options.system,
        messages: options.messages.filter((m) => m.role !== 'system').map((m) => ({ role: m.role, content: m.content })),
      }),
    })
    if (!res.ok) throw new Error(`Anthropic HTTP ${res.status}: ${await readErrorDetail(res)}`)
    const json = (await res.json()) as { content?: { text?: string }[]; stop_reason?: string }
    return {
      text: json.content?.map((c) => c.text ?? '').join('\n') || '',
      finishReason: json.stop_reason,
    }
  }

  if (connector.provider === 'gemini') {
    const url = `${connector.baseUrl.replace(/\/$/, '')}/models/${connector.model}:generateContent?key=${encodeURIComponent(connector.apiKey)}`
    const res = await proxyFetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: options.system }] },
        contents: options.messages
          .filter((m) => m.role !== 'system')
          .map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
        generationConfig: { maxOutputTokens: options.maxTokens, temperature: options.temperature, topP: options.topP },
      }),
    })
    if (!res.ok) throw new Error(`Gemini HTTP ${res.status}: ${await readErrorDetail(res)}`)
    const json = (await res.json()) as { candidates?: { finishReason?: string; content?: { parts?: { text?: string }[] } }[] }
    return {
      text: json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') || '',
      finishReason: json.candidates?.[0]?.finishReason,
    }
  }

  const res = await proxyFetch(`${connector.baseUrl.replace(/\/$/, '')}/chat/completions`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(connector.apiKey ? { Authorization: `Bearer ${connector.apiKey}` } : {}),
    },
    body: JSON.stringify({
      model: connector.model,
      temperature: options.temperature,
      top_p: options.topP,
      max_tokens: options.maxTokens,
      messages: options.messages,
    }),
  })
  if (!res.ok) throw new Error(`Provider HTTP ${res.status}: ${await readErrorDetail(res)}`)
  const json = (await res.json()) as { choices?: { finish_reason?: string; message?: { content?: unknown } }[] }
  return {
    text: messageText(json.choices?.[0]?.message?.content),
    finishReason: json.choices?.[0]?.finish_reason,
  }
}

export async function searchWeb(query: string, keys: { brave?: string; tavily?: string }): Promise<{ title: string; url: string; snippet: string }[]> {
  if (keys.tavily) {
    const res = await fetch('https://api.tavily.com/search', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ api_key: keys.tavily, query, max_results: 6 }),
    })
    if (!res.ok) throw new Error(`Tavily HTTP ${res.status}`)
    const json = (await res.json()) as { results?: { title: string; url: string; content: string }[] }
    return (json.results ?? []).map((r) => ({ title: r.title, url: r.url, snippet: r.content }))
  }
  if (keys.brave) {
    const res = await fetch(`https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(query)}`, {
      headers: { Accept: 'application/json', 'X-Subscription-Token': keys.brave },
    })
    if (!res.ok) throw new Error(`Brave HTTP ${res.status}`)
    const json = (await res.json()) as { web?: { results?: { title: string; url: string; description: string }[] } }
    return (json.web?.results ?? []).map((r) => ({ title: r.title, url: r.url, snippet: r.description }))
  }
  throw new Error('Add a Brave or Tavily API key, or paste a direct JSON/GitHub raw URL.')
}

export async function fetchPackUrl(url: string): Promise<unknown> {
  const res = await proxyFetch(url, { method: 'GET' })
  if (!res.ok) throw new Error(`Fetch failed: HTTP ${res.status}`)
  return res.json()
}
