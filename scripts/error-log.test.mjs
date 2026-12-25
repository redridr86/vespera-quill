import { describe, expect, it } from 'vitest'
import { formatErrorBlock, redactSecrets } from './error-log.mjs'
import { handleLogErrorRequest } from './log-error.mjs'

describe('error log redaction and formatting', () => {
  it('redacts bearer tokens and api keys', () => {
    const redacted = redactSecrets({
      authorization: 'Bearer super-secret-token',
      nested: 'Authorization: Bearer abc.def.ghi',
      apiKey: 'pst-1234567890',
    })
    expect(redacted.authorization).toBe('[REDACTED]')
    expect(redacted.apiKey).toBe('[REDACTED]')
    expect(String(redacted.nested)).toContain('[REDACTED]')
    expect(JSON.stringify(redacted)).not.toContain('super-secret-token')
  })

  it('formats a copy-friendly CMD block', () => {
    const block = formatErrorBlock({
      timestamp: '2026-12-25T12:00:00.000Z',
      source: 'novelai',
      message: 'NovelAI HTTP 500',
      status: 500,
      details: 'upstream exploded',
    })
    expect(block).toContain('========== Vespera Quill error ==========')
    expect(block).toContain('NovelAI HTTP 500')
    expect(block).toContain('status:  500')
  })

  it('accepts POST /api/log-error and prints a redacted block', async () => {
    const chunks = []
    const req = {
      url: '/api/log-error',
      method: 'POST',
      async *[Symbol.asyncIterator]() {
        yield Buffer.from(JSON.stringify({
          source: 'frontend',
          message: 'Library failed',
          details: { authorization: 'Bearer abcdefghijklmnop' },
        }))
      },
    }
    const res = {
      statusCode: 0,
      setHeader() {},
      end(body) { chunks.push(body) },
    }
    const handled = await handleLogErrorRequest(req, res)
    expect(handled).toBe(true)
    expect(res.statusCode).toBe(200)
    expect(String(chunks[0])).toContain('"ok":true')
  })
})
