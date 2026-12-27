const SECRET_KEYS = /^(authorization|api[_-]?key|access[_-]?token|x-api-key|x-subscription-token|tavilyKey|braveKey|cookie|set-cookie)$/i

export function redactSecrets(value) {
  if (value == null) return value
  if (typeof value === 'string') {
    return value
      .replace(/(Bearer\s+)[A-Za-z0-9._\-+=\/]+/gi, '$1[REDACTED]')
      .replace(/((?:api[_-]?key|access[_-]?token|authorization)\s*[:=]\s*)([^\s,;]+)/gi, '$1[REDACTED]')
      .replace(/\b(sk-|nai-|ghp_|xai-|tvly-)[A-Za-z0-9_\-]{8,}\b/g, '[REDACTED]')
  }
  if (Array.isArray(value)) return value.map((item) => redactSecrets(item))
  if (typeof value === 'object') {
    const next = {}
    for (const [key, item] of Object.entries(value)) {
      next[key] = SECRET_KEYS.test(key) ? '[REDACTED]' : redactSecrets(item)
    }
    return next
  }
  return value
}

export function formatErrorBlock(entry) {
  const safe = redactSecrets({
    timestamp: entry.timestamp || new Date().toISOString(),
    level: entry.level || 'error',
    source: entry.source || 'app',
    message: entry.message || 'Unknown error',
    status: entry.status ?? '',
    details: entry.details ?? '',
    stack: entry.stack ?? '',
  })
  return [
    '',
    '========== Vespera Quill error ==========',
    `time:    ${safe.timestamp}`,
    `level:   ${safe.level}`,
    `source:  ${safe.source}`,
    safe.status !== '' ? `status:  ${safe.status}` : null,
    `message: ${safe.message}`,
    safe.details ? `details: ${typeof safe.details === 'string' ? safe.details : JSON.stringify(safe.details, null, 2)}` : null,
    safe.stack ? `stack:\n${safe.stack}` : null,
    '========================================',
    '',
  ].filter((line) => line !== null).join('\n')
}

export function printErrorBlock(entry, stream = process.stderr) {
  stream.write(formatErrorBlock(entry))
}
