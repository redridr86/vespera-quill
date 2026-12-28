export function extractJsonValue(raw: string): unknown {
  const trimmed = raw.trim()
  if (!trimmed) throw new Error('The agent returned an empty reply.')
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const candidate = (fenced?.[1] ?? trimmed).trim()
  try {
    return JSON.parse(candidate)
  } catch {
    const repaired = repairTruncatedJson(candidate)
    if (repaired) {
      try {
        return JSON.parse(repaired)
      } catch {
        // Fall through to the sliced parse below.
      }
    }
    const startObj = candidate.indexOf('{')
    const startArr = candidate.indexOf('[')
    const start = startObj === -1 ? startArr : startArr === -1 ? startObj : Math.min(startObj, startArr)
    if (start < 0) throw new Error('The agent reply did not contain JSON.')
    const opener = candidate[start]
    const closer = opener === '{' ? '}' : ']'
    const end = candidate.lastIndexOf(closer)
    if (end <= start) {
      const salvaged = repairTruncatedJson(candidate.slice(start))
      if (salvaged) return JSON.parse(salvaged)
      throw new Error('The agent JSON was truncated.')
    }
    try {
      return JSON.parse(candidate.slice(start, end + 1))
    } catch {
      const salvaged = repairTruncatedJson(candidate.slice(start))
      if (salvaged) return JSON.parse(salvaged)
      throw new Error('The agent JSON was truncated.')
    }
  }
}

export function repairTruncatedJson(raw: string): string | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  const startObj = trimmed.indexOf('{')
  const startArr = trimmed.indexOf('[')
  const start = startObj === -1 ? startArr : startArr === -1 ? startObj : Math.min(startObj, startArr)
  if (start < 0) return null
  const source = trimmed.slice(start)
  const closed = closeJsonFragment(source)
  if (!closed) return null
  try {
    JSON.parse(closed)
    return closed
  } catch {
    const dropped = dropIncompleteTail(source)
    if (!dropped) return null
    const retry = closeJsonFragment(dropped)
    if (!retry) return null
    try {
      JSON.parse(retry)
      return retry
    } catch {
      return null
    }
  }
}

function closeJsonFragment(source: string): string | null {
  let inString = false
  let escape = false
  const stack: string[] = []
  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i]
    if (inString) {
      if (escape) {
        escape = false
        continue
      }
      if (ch === '\\') {
        escape = true
        continue
      }
      if (ch === '"') inString = false
      continue
    }
    if (ch === '"') {
      inString = true
      continue
    }
    if (ch === '{' || ch === '[') stack.push(ch)
    else if (ch === '}' || ch === ']') {
      const opener = stack.pop()
      if ((ch === '}' && opener !== '{') || (ch === ']' && opener !== '[')) return null
    }
  }
  let next = source
  if (escape) next = next.slice(0, -1)
  if (inString) next += '"'
  next = next.replace(/,\s*$/, '')
  next = next.replace(/:\s*$/, ': null')
  while (stack.length) {
    const opener = stack.pop()
    next += opener === '{' ? '}' : ']'
  }
  return next
}

function dropIncompleteTail(source: string): string | null {
  let inString = false
  let escape = false
  let lastSafe = -1
  const stack: string[] = []
  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i]
    if (inString) {
      if (escape) {
        escape = false
        continue
      }
      if (ch === '\\') {
        escape = true
        continue
      }
      if (ch === '"') inString = false
      continue
    }
    if (ch === '"') {
      inString = true
      continue
    }
    if (ch === '{' || ch === '[') stack.push(ch)
    else if (ch === '}' || ch === ']') {
      stack.pop()
      lastSafe = i
    } else if (ch === ',' && stack.length) {
      lastSafe = i
    }
  }
  if (lastSafe < 0) return null
  return source.slice(0, lastSafe + (source[lastSafe] === ',' ? 0 : 1)).replace(/,\s*$/, '')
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
