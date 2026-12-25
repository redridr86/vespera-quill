import { reportError } from './errorReport'

let proxyAvailable: boolean | null = null

async function detectProxy(): Promise<boolean> {
  if (proxyAvailable !== null) return proxyAvailable
  try {
    const res = await fetch('./api/library/status')
    proxyAvailable = res.ok
  } catch {
    proxyAvailable = false
  }
  return proxyAvailable
}

export function resetProxyCache(): void {
  proxyAvailable = null
}

function headersToObject(headers?: HeadersInit): Record<string, string> {
  if (!headers) return {}
  if (headers instanceof Headers) return Object.fromEntries(headers.entries())
  if (Array.isArray(headers)) return Object.fromEntries(headers)
  return { ...headers }
}

export async function proxyFetch(url: string, init: RequestInit = {}): Promise<Response> {
  try {
    const { invoke } = await import('@tauri-apps/api/core')
    const result = await invoke<{ status: number; body?: string; bodyBase64?: string; contentType?: string }>('proxy_fetch', {
      url,
      method: init.method ?? 'GET',
      headers: headersToObject(init.headers),
      body: typeof init.body === 'string' ? init.body : null,
    })
    if (result.bodyBase64) {
      const binary = Uint8Array.from(atob(result.bodyBase64), (c) => c.charCodeAt(0))
      return new Response(binary, { status: result.status, headers: { 'content-type': result.contentType || 'application/octet-stream' } })
    }
    return new Response(result.body ?? '', { status: result.status })
  } catch {
    // Not running inside Tauri.
  }

  if (await detectProxy()) {
    try {
      const res = await fetch('./api/proxy', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          url,
          method: init.method ?? 'GET',
          headers: headersToObject(init.headers),
          body: typeof init.body === 'string' ? init.body : null,
        }),
      })
      const json = (await res.json()) as { status?: number; bodyBase64?: string; contentType?: string; error?: string }
      if (!res.ok) throw new Error(json.error || `Local proxy HTTP ${res.status}`)
      const binary = Uint8Array.from(atob(json.bodyBase64 || ''), (c) => c.charCodeAt(0))
      return new Response(binary, {
        status: json.status ?? 502,
        headers: { 'content-type': json.contentType || 'application/octet-stream' },
      })
    } catch (error) {
      reportError({
        source: 'proxy',
        message: error instanceof Error ? error.message : 'Local proxy failed',
        details: { url },
        stack: error instanceof Error ? error.stack : undefined,
      })
    }
  }

  try {
    return await fetch(url, init)
  } catch (error) {
    reportError({
      source: 'fetch',
      message: error instanceof Error ? error.message : 'Network request failed',
      details: { url },
      stack: error instanceof Error ? error.stack : undefined,
    })
    throw error
  }
}

export async function readErrorDetail(res: Response): Promise<string> {
  try {
    const text = await res.clone().text()
    return text.slice(0, 2000)
  } catch {
    return ''
  }
}
