const PNG_SIG = [137, 80, 78, 71, 13, 10, 26, 10]

export interface PngTextChunk {
  keyword: string
  text: string
}

function readU32(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset]! << 24) | (bytes[offset + 1]! << 16) | (bytes[offset + 2]! << 8) | bytes[offset + 3]!) >>> 0
  )
}

function latin1(bytes: Uint8Array): string {
  let out = ''
  for (const b of bytes) out += String.fromCharCode(b)
  return out
}

async function inflate(data: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('Compressed PNG text chunks require DecompressionStream')
  }
  const copy = new Uint8Array(data.byteLength)
  copy.set(data)
  const stream = new Blob([copy]).stream().pipeThrough(new DecompressionStream('deflate'))
  const buf = await new Response(stream).arrayBuffer()
  return new Uint8Array(buf)
}

export function isPng(bytes: Uint8Array): boolean {
  return PNG_SIG.every((b, i) => bytes[i] === b)
}

export async function readPngTextChunks(bytes: Uint8Array): Promise<PngTextChunk[]> {
  if (!isPng(bytes)) throw new Error('File is not a PNG')
  const chunks: PngTextChunk[] = []
  let offset = 8
  while (offset + 12 <= bytes.length) {
    const length = readU32(bytes, offset)
    const type = latin1(bytes.slice(offset + 4, offset + 8))
    const data = bytes.slice(offset + 8, offset + 8 + length)
    offset += 12 + length
    if (type === 'IEND') break
    if (type === 'tEXt') {
      const split = data.indexOf(0)
      if (split >= 0) {
        chunks.push({ keyword: latin1(data.slice(0, split)), text: latin1(data.slice(split + 1)) })
      }
    } else if (type === 'zTXt') {
      const split = data.indexOf(0)
      if (split >= 0) {
        const inflated = await inflate(data.slice(split + 2))
        chunks.push({ keyword: latin1(data.slice(0, split)), text: latin1(inflated) })
      }
    } else if (type === 'iTXt') {
      const split = data.indexOf(0)
      if (split >= 0) {
        const keyword = latin1(data.slice(0, split))
        const compressed = data[split + 1] === 1
        let cursor = split + 3
        const langEnd = data.indexOf(0, cursor)
        cursor = langEnd + 1
        const transEnd = data.indexOf(0, cursor)
        cursor = transEnd + 1
        const payload = data.slice(cursor)
        const textBytes = compressed ? await inflate(payload) : payload
        chunks.push({ keyword, text: new TextDecoder().decode(textBytes) })
      }
    }
  }
  return chunks
}

export function decodeBase64Json(text: string): unknown {
  const cleaned = text.trim().replace(/\s+/g, '')
  const json = atob(cleaned)
  return JSON.parse(json)
}

export async function extractCardPayloadFromPng(bytes: Uint8Array): Promise<{
  payload: unknown
  keyword: string
  avatarDataUrl: string
}> {
  const chunks = await readPngTextChunks(bytes)
  const preferred = ['ccv3', 'chara', 'marinara', 'persona']
  const found =
    preferred.map((key) => chunks.find((c) => c.keyword.toLowerCase() === key)).find(Boolean) ??
    chunks.find((c) => {
      try {
        decodeBase64Json(c.text)
        return true
      } catch {
        try {
          JSON.parse(c.text)
          return true
        } catch {
          return false
        }
      }
    })
  if (!found) throw new Error('No character card metadata found in PNG')
  let payload: unknown
  try {
    payload = decodeBase64Json(found.text)
  } catch {
    payload = JSON.parse(found.text)
  }
  const avatarDataUrl = `data:image/png;base64,${bytesToBase64(bytes)}`
  return { payload, keyword: found.keyword, avatarDataUrl }
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.slice(i, i + chunk))
  }
  return btoa(binary)
}
