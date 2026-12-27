export function splitPromptTags(input: string): string[] {
  const tags: string[] = []
  let current = ''
  let brace = 0
  let bracket = 0
  let weight = false
  for (let i = 0; i < input.length; i += 1) {
    const char = input[i]
    const next = input[i + 1]
    if (char === '{') brace += 1
    if (char === '}' && brace > 0) brace -= 1
    if (char === '[') bracket += 1
    if (char === ']' && bracket > 0) bracket -= 1
    if (char === ':' && next === ':' && brace === 0 && bracket === 0) {
      weight = !weight
      current += '::'
      i += 1
      continue
    }
    if (char === ',' && brace === 0 && bracket === 0 && !weight) {
      const tag = current.trim()
      if (tag) tags.push(tag)
      current = ''
      continue
    }
    current += char
  }
  const tail = current.trim()
  if (tail) tags.push(tail)
  return tags
}

export function joinPromptTags(tags: string[]): string {
  return tags.map((tag) => tag.trim()).filter(Boolean).join(', ')
}

export function mergePromptTags(...groups: Array<string | undefined | null>): string {
  const seen = new Set<string>()
  const merged: string[] = []
  for (const group of groups) {
    if (!group) continue
    for (const tag of splitPromptTags(group)) {
      const key = tag.toLowerCase()
      if (seen.has(key)) continue
      seen.add(key)
      merged.push(tag)
    }
  }
  return joinPromptTags(merged)
}

export function preservesNovelAiSyntax(text: string): boolean {
  return /\{[^{}]+\}/.test(text) || /\[[^\[\]]+\]/.test(text) || /\d+(?:\.\d+)?::[^:]+::/.test(text)
}
