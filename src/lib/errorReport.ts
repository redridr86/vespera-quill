export interface ErrorReport {
  timestamp?: string
  level?: 'error' | 'warn' | 'info'
  source: string
  message: string
  status?: number
  details?: unknown
  stack?: string
}

function redact(value: unknown): unknown {
  if (typeof value === 'string') {
    return value
      .replace(/(Bearer\s+)[A-Za-z0-9._\-+=\/]+/gi, '$1[REDACTED]')
      .replace(/((?:api[_-]?key|access[_-]?token|authorization)\s*[:=]\s*)([^\s,;]+)/gi, '$1[REDACTED]')
  }
  if (Array.isArray(value)) return value.map(redact)
  if (value && typeof value === 'object') {
    const next: Record<string, unknown> = {}
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      next[key] = /^(authorization|api[_-]?key|access[_-]?token|refresh[_-]?token|cookie)$/i.test(key) || /apiKey|api_key/i.test(key) ? '[REDACTED]' : redact(item)
    }
    return next
  }
  return value
}

export function reportError(report: ErrorReport): void {
  const payload = {
    timestamp: report.timestamp ?? new Date().toISOString(),
    level: report.level ?? 'error',
    source: report.source,
    message: String(redact(report.message) ?? report.message),
    status: report.status,
    details: redact(report.details),
    stack: typeof report.stack === 'string' ? String(redact(report.stack)) : report.stack,
  }
  try {
    const body = JSON.stringify(payload)
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([body], { type: 'application/json' })
      if (navigator.sendBeacon('./api/log-error', blob)) return
    }
    void fetch('./api/log-error', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => undefined)
  } catch {
    // Logging must never throw into the UI.
  }
  if (typeof console !== 'undefined') console.error(`[${payload.source}] ${payload.message}`, payload.details ?? '')
}

export function installErrorReporting(): void {
  if (typeof window === 'undefined') return
  window.addEventListener('error', (event) => {
    reportError({
      source: 'window.error',
      message: event.message || 'Unhandled window error',
      details: { filename: event.filename, lineno: event.lineno, colno: event.colno },
      stack: event.error instanceof Error ? event.error.stack : undefined,
    })
  })
  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason
    reportError({
      source: 'window.unhandledrejection',
      message: reason instanceof Error ? reason.message : String(reason ?? 'Unhandled rejection'),
      stack: reason instanceof Error ? reason.stack : undefined,
    })
  })
}
