export interface KeywordMatchOptions {
  matchWholeWords: boolean
  caseSensitive: boolean
  useRegex?: boolean
}

const WORD_CHAR = /[\p{L}\p{N}_]/u

function isWordChar(value: string): boolean {
  return value.length > 0 && WORD_CHAR.test(value)
}

function previousCodePoint(text: string, index: number): string {
  if (index <= 0) return ''
  return Array.from(text.slice(0, index)).pop() ?? ''
}

function nextCodePoint(text: string, index: number): string {
  if (index >= text.length) return ''
  return Array.from(text.slice(index))[0] ?? ''
}

export function testKeyword(keyword: string, text: string, options: KeywordMatchOptions): boolean {
  const trimmed = keyword.trim()
  if (!trimmed) return false
  try {
    if (options.useRegex) {
      const flags = options.caseSensitive ? 'g' : 'gi'
      return new RegExp(trimmed, flags).test(text)
    }
    if (options.matchWholeWords) {
      const needle = options.caseSensitive ? trimmed : trimmed.toLocaleLowerCase()
      const haystack = options.caseSensitive ? text : text.toLocaleLowerCase()
      const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      const regex = new RegExp(escaped, 'gu')
      for (const match of haystack.matchAll(regex)) {
        const start = match.index ?? -1
        if (start < 0) continue
        const end = start + match[0].length
        if (!isWordChar(previousCodePoint(haystack, start)) && !isWordChar(nextCodePoint(haystack, end))) return true
      }
      return false
    }
    const needle = options.caseSensitive ? trimmed : trimmed.toLocaleLowerCase()
    const haystack = options.caseSensitive ? text : text.toLocaleLowerCase()
    return haystack.includes(needle)
  } catch {
    const needle = options.caseSensitive ? trimmed : trimmed.toLocaleLowerCase()
    const haystack = options.caseSensitive ? text : text.toLocaleLowerCase()
    return haystack.includes(needle)
  }
}

export function testPrimaryKeys(keys: string[], text: string, options: KeywordMatchOptions): { matched: boolean; matchedKeys: string[] } {
  const matchedKeys = keys.filter((key) => testKeyword(key, text, options))
  return { matched: matchedKeys.length > 0, matchedKeys }
}

/** 0 AND ANY, 1 NOT ALL, 2 NOT ANY, 3 AND ALL. Empty secondary list passes. */
export function testSecondaryKeys(secondaryKeys: string[], text: string, logic: number, options: KeywordMatchOptions): boolean {
  if (!secondaryKeys.length) return true
  const results = secondaryKeys.map((key) => testKeyword(key, text, options))
  if (logic === 1) return !results.every(Boolean)
  if (logic === 2) return !results.some(Boolean)
  if (logic === 3) return results.every(Boolean)
  return results.some(Boolean)
}

export function estimateTokens(text: string): number {
  const trimmed = text.trim()
  if (!trimmed) return 0
  return Math.max(1, Math.round(trimmed.length / 4))
}
