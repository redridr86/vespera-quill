import type { ConnectorConfig } from '../types'

export const TEXT_PROVIDERS: Omit<ConnectorConfig, 'apiKey' | 'enabled' | 'model'>[] = [
  { id: 'demo', kind: 'text', name: 'Demo / Mock Responder', baseUrl: '', local: true },
  { id: 'koboldcpp', kind: 'text', name: 'KoboldCpp (local)', baseUrl: 'http://127.0.0.1:5001', local: true },
  { id: 'ollama', kind: 'text', name: 'Ollama (local)', baseUrl: 'http://127.0.0.1:11434', local: true },
  { id: 'lmstudio', kind: 'text', name: 'LM Studio (local)', baseUrl: 'http://127.0.0.1:1234/v1', local: true },
  { id: 'llamacpp', kind: 'text', name: 'llama.cpp (local)', baseUrl: 'http://127.0.0.1:8080/v1', local: true },
  { id: 'novelai', kind: 'text', name: 'NovelAI', baseUrl: 'https://text.novelai.net', local: false },
  { id: 'openrouter', kind: 'text', name: 'OpenRouter', baseUrl: 'https://openrouter.ai/api/v1', local: false },
  { id: 'xai', kind: 'text', name: 'xAI (Grok)', baseUrl: 'https://api.x.ai/v1', local: false },
  { id: 'openai', kind: 'text', name: 'OpenAI', baseUrl: 'https://api.openai.com/v1', local: false },
  { id: 'anthropic', kind: 'text', name: 'Anthropic', baseUrl: 'https://api.anthropic.com', local: false },
  { id: 'gemini', kind: 'text', name: 'Google Gemini', baseUrl: 'https://generativelanguage.googleapis.com/v1beta', local: false },
  { id: 'deepseek', kind: 'text', name: 'DeepSeek', baseUrl: 'https://api.deepseek.com/v1', local: false },
  { id: 'groq', kind: 'text', name: 'Groq', baseUrl: 'https://api.groq.com/openai/v1', local: false },
  { id: 'openai-compat', kind: 'text', name: 'OpenAI-compatible custom', baseUrl: 'http://127.0.0.1:5000/v1', local: true },
]

export const IMAGE_PROVIDERS: Omit<ConnectorConfig, 'apiKey' | 'enabled' | 'model'>[] = [
  { id: 'comfyui', kind: 'image', name: 'ComfyUI (local)', baseUrl: 'http://127.0.0.1:8188', local: true },
  { id: 'a1111', kind: 'image', name: 'Automatic1111 / Forge (local)', baseUrl: 'http://127.0.0.1:7860', local: true },
  { id: 'invokeai', kind: 'image', name: 'InvokeAI (local)', baseUrl: 'http://127.0.0.1:9090', local: true },
  { id: 'novelai-image', kind: 'image', name: 'NovelAI Image', baseUrl: 'https://image.novelai.net', local: false },
  { id: 'flux', kind: 'image', name: 'Flux', baseUrl: 'https://api.bfl.ml', local: false },
  { id: 'replicate', kind: 'image', name: 'Replicate', baseUrl: 'https://api.replicate.com/v1', local: false },
  { id: 'fal-image', kind: 'image', name: 'Fal', baseUrl: 'https://fal.run', local: false },
  { id: 'xai-image', kind: 'image', name: 'xAI Image', baseUrl: 'https://api.x.ai/v1', local: false },
]

export const VIDEO_PROVIDERS: Omit<ConnectorConfig, 'apiKey' | 'enabled' | 'model'>[] = [
  { id: 'comfyui-video', kind: 'video', name: 'ComfyUI Video (local)', baseUrl: 'http://127.0.0.1:8188', local: true },
  { id: 'runway', kind: 'video', name: 'Runway', baseUrl: 'https://api.dev.runwayml.com', local: false },
  { id: 'kling', kind: 'video', name: 'Kling', baseUrl: 'https://api.klingai.com', local: false },
  { id: 'luma', kind: 'video', name: 'Luma', baseUrl: 'https://api.lumalabs.ai', local: false },
  { id: 'fal-video', kind: 'video', name: 'Fal Video', baseUrl: 'https://fal.run', local: false },
  { id: 'xai-video', kind: 'video', name: 'xAI Video', baseUrl: 'https://api.x.ai/v1', local: false },
]

export function defaultConnectors(): ConnectorConfig[] {
  const text = TEXT_PROVIDERS.map((p) => ({
    ...p,
    enabled: p.id === 'demo',
    apiKey: '',
    model: p.id === 'demo' ? 'vespera-demo' : '',
  }))
  const image = IMAGE_PROVIDERS.map((p) => ({ ...p, enabled: false, apiKey: '', model: '' }))
  const video = VIDEO_PROVIDERS.map((p) => ({ ...p, enabled: false, apiKey: '', model: '' }))
  return [...text, ...image, ...video]
}
