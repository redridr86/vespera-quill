import { printErrorBlock } from './error-log.mjs'
import { writeLibraryItem } from './library-fs.mjs'

function sendJson(res, status, body) {
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.end(JSON.stringify(body))
}

async function readBody(req) {
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  if (!chunks.length) return {}
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}

function extFrom(contentType, url) {
  const type = String(contentType || '').toLowerCase()
  if (type.includes('gif')) return 'gif'
  if (type.includes('png')) return 'png'
  if (type.includes('webp')) return 'webp'
  if (type.includes('avif')) return 'avif'
  if (type.includes('jpeg') || type.includes('jpg')) return 'jpg'
  if (type.includes('svg')) return 'svg'
  const match = String(url).toLowerCase().match(/\.(png|jpe?g|webp|gif|avif|bmp|svg)(?:$|[?#])/)
  return match ? match[1].replace('jpeg', 'jpg') : 'bin'
}

function magicExt(bytes) {
  if (bytes.length >= 6 && bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) return 'gif'
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'png'
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpg'
  if (bytes.length >= 12 && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) return 'webp'
  return ''
}

export function isAllowedRemoteImageUrl(value) {
  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}

export async function downloadRemoteImage(url) {
  if (!isAllowedRemoteImageUrl(url)) throw new Error('Only http(s) image URLs can be downloaded')
  const res = await fetch(url, { headers: { 'User-Agent': 'VesperaQuill/0.0.7', Accept: 'image/*,*/*' }, redirect: 'follow' })
  if (!res.ok) throw new Error(`Image download HTTP ${res.status}`)
  const bytes = Buffer.from(await res.arrayBuffer())
  if (!bytes.length) throw new Error('Image download returned no bytes')
  const ext = magicExt(bytes) || extFrom(res.headers.get('content-type'), url)
  return {
    bytes,
    ext,
    mime: res.headers.get('content-type') || `image/${ext === 'jpg' ? 'jpeg' : ext}`,
    animated: ext === 'gif',
  }
}

export async function handleFetchImageRequest(req, res, appRoot) {
  const url = new URL(req.url ?? '/', 'http://127.0.0.1')
  if (url.pathname !== '/api/library/fetch-image') return false
  try {
    const body = req.method === 'GET' ? { url: url.searchParams.get('url') } : await readBody(req)
    const remote = String(body.url || '')
    const downloaded = await downloadRemoteImage(remote)
    const id = String(body.id || `img-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`)
    const imageName = `image.${downloaded.ext}`
    const saved = await writeLibraryItem(appRoot, 'images', id, {
      meta: {
        name: body.name || imageName,
        imageKind: 'greeting',
        mime: downloaded.mime,
        sourceUrl: remote,
        characterId: body.characterId || '',
        characterName: body.characterName || '',
        animated: downloaded.animated,
        tags: body.characterName ? [body.characterName, 'greeting'] : ['greeting'],
      },
      imageBase64: downloaded.bytes.toString('base64'),
      imageName,
    })
    sendJson(res, 200, {
      id: saved.id,
      imageName,
      mime: downloaded.mime,
      animated: downloaded.animated,
      url: `/api/library/images/${saved.id}/image`,
      bytes: downloaded.bytes.length,
    })
    return true
  } catch (error) {
    printErrorBlock({
      source: 'fetch-image',
      message: error instanceof Error ? error.message : 'Image download failed',
      stack: error instanceof Error ? error.stack : '',
    })
    sendJson(res, 400, { error: error instanceof Error ? error.message : 'Image download failed' })
    return true
  }
}
