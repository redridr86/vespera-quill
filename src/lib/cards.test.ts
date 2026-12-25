import { describe, expect, it } from 'vitest'
import { detectCardFormat, mapCardPayload } from './cards'
import { extractCardPayloadFromPng } from './png'

function crc32(_bytes: Uint8Array): number {
  return 0
}

function pngWithText(keyword: string, text: string): Uint8Array {
  const signature = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10])
  const ihdrData = Uint8Array.from([0, 0, 0, 1, 0, 0, 0, 1, 8, 2, 0, 0, 0])
  const keywordBytes = new TextEncoder().encode(keyword)
  const textBytes = new TextEncoder().encode(text)
  const textData = new Uint8Array(keywordBytes.length + 1 + textBytes.length)
  textData.set(keywordBytes, 0)
  textData[keywordBytes.length] = 0
  textData.set(textBytes, keywordBytes.length + 1)

  function chunk(type: string, data: Uint8Array): Uint8Array {
    const out = new Uint8Array(12 + data.length)
    const view = new DataView(out.buffer)
    view.setUint32(0, data.length)
    out.set(new TextEncoder().encode(type), 4)
    out.set(data, 8)
    view.setUint32(8 + data.length, crc32(data))
    return out
  }

  const parts = [signature, chunk('IHDR', ihdrData), chunk('tEXt', textData), chunk('IEND', new Uint8Array())]
  const total = parts.reduce((n, p) => n + p.length, 0)
  const bytes = new Uint8Array(total)
  let offset = 0
  for (const part of parts) {
    bytes.set(part, offset)
    offset += part.length
  }
  return bytes
}

describe('card importer', () => {
  it('maps Character Card V2 JSON', () => {
    const payload = {
      spec: 'chara_card_v2',
      spec_version: '2.0',
      data: {
        name: 'Lyria Ashenwood',
        description: 'Elf mage',
        personality: 'Precise',
        scenario: 'Ashen Gate',
        first_mes: 'Something watches.',
        mes_example: '{{char}}: Hello',
        tags: ['mage'],
      },
    }
    expect(detectCardFormat(payload)).toBe('v2')
    const preview = mapCardPayload(payload, 'lyria.json')
    expect(preview.mapped.name).toBe('Lyria Ashenwood')
    expect(preview.mapped.firstMessage).toBe('Something watches.')
  })

  it('maps Character Card V3 and Marinara extras', () => {
    const v3 = mapCardPayload({ spec: 'chara_card_v3', data: { name: 'Kael', description: 'Archivist', first_mes: 'Welcome.', group_only_greetings: [] } }, 'kael.json')
    expect(v3.format).toBe('v3')
    const marinara = mapCardPayload({
      name: 'Liora',
      description: 'The Exile',
      personality: 'Guarded',
      backstory: 'Moonlit Court',
      appearance: 'Dark hair',
      first_mes: 'You came back.',
      lorebook: { entries: [{ keys: ['court'], content: 'Moonlit Court sits above the river.' }] },
      marinara: true,
    }, 'liora.marinara.json')
    expect(marinara.format).toBe('marinara')
    expect(marinara.mapped.backstory).toBe('Moonlit Court')
    expect(marinara.loreEntries[0]?.body).toContain('Moonlit Court')
  })

  it('reads V2 PNG chara chunks', async () => {
    const payload = {
      spec: 'chara_card_v2',
      data: { name: 'Garrick', description: 'Warrior', first_mes: 'Too quiet.' },
    }
    const png = pngWithText('chara', btoa(JSON.stringify(payload)))
    const extracted = await extractCardPayloadFromPng(png)
    const preview = mapCardPayload(extracted.payload, 'garrick.png', extracted.avatarDataUrl)
    expect(preview.mapped.name).toBe('Garrick')
    expect(preview.avatarDataUrl?.startsWith('data:image/png')).toBe(true)
  })
})
