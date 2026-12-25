const PNG_SIG = [137, 80, 78, 71, 13, 10, 26, 10]

export interface PngTextChunk {
  keyword: string
  text: string
}

function readU32(bytes: Uint8Array, offset: number): number {
  return ((bytes[offset] << 24) | (bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | bytes[offset + 3]) >>> 0
}

function latin1(bytes: Uint8Array): string {
  let out = ''
  for (const b of bytes) out += String.fromCharCode(b)
  return out
}

function decodeUtf8(bytes: Uint8Array): string {
  return new TextDecoder('utf-8').decode(bytes)
}

export function isPng(bytes: Uint8Array): boolean {
  return PNG_SIG.every((value, index) => bytes[index] === value)
}

export function readPngTextChunks(bytes: Uint8Array): PngTextChunk[] {
  if (!isPng(bytes)) throw new Error('File is not a PNG image')
  const chunks: PngTextChunk[] = []
  let offset = 8
  while (offset + 12 <= bytes.length) {
    const length = readU32(bytes, offset)
    const type = latin1(bytes.slice(offset + 4, offset + 8))
    const dataStart = offset + 8
    const dataEnd = dataStart + length
    if (dataEnd + 4 > bytes.length) break
    const data = bytes.slice(dataStart, dataEnd)
    if (type === 'tEXt') {
      const split = data.indexOf(0)
      if (split >= 0) {
        chunks.push({
          keyword: latin1(data.slice(0, split)),
          text: latin1(data.slice(split + 1)),
        })
      }
    } else if (type === 'iTXt') {
      const split = data.indexOf(0)
      if (split >= 0) {
        const keyword = latin1(data.slice(0, split))
        let cursor = split + 1
        const compressed = data[cursor]
        cursor += 2
        const langEnd = data.indexOf(0, cursor)
        cursor = langEnd + 1
        const translatedEnd = data.indexOf(0, cursor)
        cursor = translatedEnd + 1
        if (!compressed) {
          chunks.push({ keyword, text: decodeUtf8(data.slice(cursor)) })
        }
      }
    }
    offset = dataEnd + 4
    if (type === 'IEND') break
  }
  return chunks
}

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff
  for (const b of bytes) {
    crc ^= b
    for (let i = 0; i < 8; i += 1) {
      const mask = -(crc & 1)
      crc = (crc >>> 1) ^ (0xedb88320 & mask)
    }
  }
  return (crc ^ 0xffffffff) >>> 0
}

function u32(value: number): Uint8Array {
  return new Uint8Array([(value >>> 24) & 255, (value >>> 16) & 255, (value >>> 8) & 255, value & 255])
}

function concat(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0)
  const out = new Uint8Array(total)
  let offset = 0
  for (const part of parts) {
    out.set(part, offset)
    offset += part.length
  }
  return out
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const typeBytes = new TextEncoder().encode(type)
  const body = concat([typeBytes, data])
  return concat([u32(data.length), body, u32(crc32(body))])
}

/** Minimal 1x1 PNG used by tests and sample card exports. */
export function encodePngWithText(keyword: string, text: string): Uint8Array {
  const signature = new Uint8Array(PNG_SIG)
  const ihdr = chunk('IHDR', new Uint8Array([0, 0, 0, 1, 0, 0, 0, 1, 8, 2, 0, 0, 0]))
  const idat = chunk('IDAT', new Uint8Array([0x78, 0x9c, 0x63, 0x60, 0x60, 0x60, 0x00, 0x00, 0x00, 0x04, 0x00, 0x01]))
  const keywordBytes = new TextEncoder().encode(keyword)
  const textBytes = new TextEncoder().encode(text)
  const textData = concat([keywordBytes, new Uint8Array([0]), textBytes])
  const textChunk = chunk('tEXt', textData)
  const iend = chunk('IEND', new Uint8Array())
  return concat([signature, ihdr, textChunk, idat, iend])
}

export function decodeBase64Json(payload: string): unknown {
  const cleaned = payload.trim().replace(/\s+/g, '')
  const binary = atob(cleaned)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  return JSON.parse(new TextDecoder().decode(bytes))
}

export function encodeBase64Json(value: unknown): string {
  const json = JSON.stringify(value)
  const bytes = new TextEncoder().encode(json)
  let binary = ''
  for (const b of bytes) binary += String.fromCharCode(b)
  return btoa(binary)
}
