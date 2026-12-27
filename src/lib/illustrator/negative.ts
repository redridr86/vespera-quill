const NATIVE_NEGATIVE_PROVIDERS = new Set(['novelai-image', 'a1111', 'comfyui', 'invokeai'])

export function providerAcceptsNegativePrompt(provider: string): boolean {
  return NATIVE_NEGATIVE_PROVIDERS.has(provider)
}

export function foldNegativeIntoPrompt(prompt: string, negative: string): string {
  const cleanNegative = negative.trim()
  if (!cleanNegative) return prompt
  if (/\bAvoid:\s*/i.test(prompt)) return prompt
  return `${prompt.trim()} Avoid: ${cleanNegative}`
}

export function prepareProviderPrompts(options: {
  provider: string
  prompt: string
  negative: string
}): { prompt: string; negative: string; folded: boolean } {
  if (providerAcceptsNegativePrompt(options.provider)) {
    return { prompt: options.prompt, negative: options.negative, folded: false }
  }
  return {
    prompt: foldNegativeIntoPrompt(options.prompt, options.negative),
    negative: options.negative,
    folded: Boolean(options.negative.trim()),
  }
}
