export function extractJsonValue(raw: string): unknown {
  const trimmed = raw.trim()
  if (!trimmed) throw new Error('The agent returned an empty reply.')
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const candidate = (fenced?.[1] ?? trimmed).trim()
  try {
    return JSON.parse(candidate)
  } catch {
    const startObj = candidate.indexOf('{')
    const startArr = candidate.indexOf('[')
    const start = startObj === -1 ? startArr : startArr === -1 ? startObj : Math.min(startObj, startArr)
    if (start < 0) throw new Error('The agent reply did not contain JSON.')
    const opener = candidate[start]
    const closer = opener === '{' ? '}' : ']'
    const end = candidate.lastIndexOf(closer)
    if (end <= start) throw new Error('The agent JSON was truncated.')
    return JSON.parse(candidate.slice(start, end + 1))
  }
}

export function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Expected a JSON object from the agent.')
  }
  return value as Record<string, unknown>
}

export function asString(value: unknown, fallback = ''): string {
  if (typeof value === 'string') return value.trim()
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  return fallback
}

export function asNumber(value: unknown, fallback: number): number {
  const n = Number(value)
  return Number.isFinite(n) ? n : fallback
}

export function asStringList(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((item) => asString(item)).filter(Boolean)
  const text = asString(value)
  return text ? text.split(/[,;\n]/).map((item) => item.trim()).filter(Boolean) : []
}

export async function withJsonRetry<T>(options: {
  attempts?: number
  run: (attempt: number) => Promise<string>
  parse: (raw: string) => T
}): Promise<T> {
  const attempts = Math.max(1, options.attempts ?? 3)
  let lastError: unknown
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const raw = await options.run(attempt)
      return options.parse(raw)
    } catch (error) {
      lastError = error
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Agent JSON validation failed.')
}
