import { createServer } from 'node:http'
import { deflateRawSync } from 'node:zlib'

const port = Number(process.env.MOCK_AI_PORT || 8787)
const hits = []

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
)

function crc32(buf) {
  let crc = ~0
  for (const byte of buf) {
    crc ^= byte
    for (let i = 0; i < 8; i += 1) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1))
  }
  return ~crc >>> 0
}

function storedZip(name, data) {
  const nameBytes = Buffer.from(name)
  const local = Buffer.alloc(30 + nameBytes.length + data.length)
  local.writeUInt32LE(0x04034b50, 0)
  local.writeUInt16LE(0, 8)
  local.writeUInt32LE(crc32(data), 14)
  local.writeUInt32LE(data.length, 18)
  local.writeUInt32LE(data.length, 22)
  local.writeUInt16LE(nameBytes.length, 26)
  nameBytes.copy(local, 30)
  data.copy(local, 30 + nameBytes.length)

  const central = Buffer.alloc(46 + nameBytes.length)
  central.writeUInt32LE(0x02014b50, 0)
  central.writeUInt16LE(0, 10)
  central.writeUInt32LE(crc32(data), 16)
  central.writeUInt32LE(data.length, 20)
  central.writeUInt32LE(data.length, 24)
  central.writeUInt16LE(nameBytes.length, 28)
  central.writeUInt32LE(0, 42)
  nameBytes.copy(central, 46)

  const eocd = Buffer.alloc(22)
  eocd.writeUInt32LE(0x06054b50, 0)
  eocd.writeUInt16LE(1, 8)
  eocd.writeUInt16LE(1, 10)
  eocd.writeUInt32LE(central.length, 12)
  eocd.writeUInt32LE(local.length, 16)
  return Buffer.concat([local, central, eocd])
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    req.on('data', (chunk) => chunks.push(chunk))
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

function send(res, status, body, type = 'application/json') {
  const payload = Buffer.isBuffer(body) ? body : Buffer.from(typeof body === 'string' ? body : JSON.stringify(body))
  res.writeHead(status, { 'content-type': type, 'access-control-allow-origin': '*' })
  res.end(payload)
}

const writerJson = {
  prompt: 'Cinematic corridor scene, adult students, Mizuki kneeling in spilled rice, Akari holding a sketchbook',
  negativePrompt: 'text, watermark, logo, signature, blurry',
  style: 'Cinematic naturalistic realism, grounded contemporary drama',
  characters: ['Mizuki'],
  aspectRatio: 'landscape',
  reason: 'Mizuki kneels in the corridor while the sketchbook is opened.',
}

const server = createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'access-control-allow-origin': '*',
      'access-control-allow-headers': '*',
      'access-control-allow-methods': 'GET,POST,OPTIONS',
    })
    res.end()
    return
  }
  const url = new URL(req.url || '/', `http://127.0.0.1:${port}`)
  const body = req.method === 'POST' ? await readBody(req) : ''
  hits.push({ method: req.method, path: url.pathname, body })

  if (url.pathname === '/hits') {
    send(res, 200, hits)
    return
  }
  if (url.pathname === '/v1/models' || url.pathname === '/models') {
    send(res, 200, { data: [{ id: 'grok-4.7' }, { id: 'grok-imagine-image' }] })
    return
  }
  if (url.pathname.endsWith('/chat/completions')) {
    send(res, 200, { choices: [{ message: { content: JSON.stringify(writerJson) } }] })
    return
  }
  if (url.pathname.endsWith('/images/generations')) {
    send(res, 200, { data: [{ b64_json: PNG.toString('base64') }] })
    return
  }
  if (url.pathname.endsWith('/ai/generate-image')) {
    send(res, 200, storedZip('image_0.png', PNG), 'application/zip')
    return
  }
  send(res, 404, { error: `No mock route for ${url.pathname}` })
})

server.listen(port, '127.0.0.1', () => {
  console.log(`Mock AI server listening on http://127.0.0.1:${port}`)
})

void deflateRawSync
