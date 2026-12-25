import { printErrorBlock } from './error-log.mjs'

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

function fallbackUrl(query) {
  return `https://duckduckgo.com/?q=${encodeURIComponent(query)}`
}

async function fetchJson(url) {
  const res = await fetch(url, { headers: { Accept: 'application/json', 'User-Agent': 'VesperaQuill/0.0.2' } })
  if (!res.ok) throw new Error(`Search HTTP ${res.status}`)
  return res.json()
}

export async function searchVisualReferences(query, name = '') {
  const hits = []
  const wikiTitle = (name || query).trim()
  const ddgQuery = name ? `${name} Dungeons and Dragons` : query
  try {
    const ddg = await fetchJson(`https://api.duckduckgo.com/?q=${encodeURIComponent(ddgQuery)}&format=json&no_html=1&skip_disambig=1`)
    if (ddg.AbstractText) {
      hits.push({
        title: ddg.Heading || query,
        snippet: ddg.AbstractText,
        url: ddg.AbstractURL || fallbackUrl(query),
        source: 'DuckDuckGo',
      })
    }
    for (const topic of ddg.RelatedTopics ?? []) {
      if (topic.Text && hits.length < 5) {
        hits.push({ title: topic.Text.split(' - ')[0], snippet: topic.Text, url: topic.FirstURL || fallbackUrl(query), source: 'DuckDuckGo' })
      }
    }
  } catch (error) {
    printErrorBlock({ source: 'web-search', message: error instanceof Error ? error.message : 'DuckDuckGo search failed' })
  }

  try {
    const wiki = await fetchJson(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(wikiTitle)}`)
    const wikiTitleText = String(wiki.title || '')
    const nameMatch = !wikiTitle || wikiTitleText.toLowerCase().includes(wikiTitle.toLowerCase())
    if (wiki.extract && nameMatch && !/may refer to:?$/i.test(wiki.extract.trim())) {
      hits.unshift({
        title: wiki.title || wikiTitle,
        snippet: wiki.extract,
        url: wiki.content_urls?.desktop?.page || `https://en.wikipedia.org/wiki/${encodeURIComponent(wikiTitle)}`,
        source: 'Wikipedia',
      })
    }
  } catch {
    // Wikipedia miss is fine.
  }

  if (!hits.some((hit) => hit.title.toLowerCase().includes(wikiTitle.toLowerCase()) && hit.snippet.length > 80)) {
    try {
      let search = await fetchJson(`https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(`${wikiTitle} Dungeons and Dragons`)}&limit=1&namespace=0&format=json`)
      let page = Array.isArray(search?.[1]) ? search[1][0] : ''
      if (!page) {
        search = await fetchJson(`https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(wikiTitle)}&limit=1&namespace=0&format=json`)
        page = Array.isArray(search?.[1]) ? search[1][0] : ''
      }
      if (page) {
        const extract = await fetchJson(`https://en.wikipedia.org/w/api.php?action=query&prop=extracts&exintro=1&explaintext=1&titles=${encodeURIComponent(page)}&format=json`)
        const first = Object.values(extract.query?.pages ?? {})[0]
        if (first?.extract && !/may refer to:?$/i.test(String(first.extract).trim())) {
          hits.unshift({
            title: first.title || page,
            snippet: first.extract,
            url: `https://en.wikipedia.org/wiki/${encodeURIComponent(page)}`,
            source: 'Wikipedia',
          })
        }
      }
    } catch {
      // Search fallback is optional.
    }
  }

  hits.sort((a, b) => Number(b.title.toLowerCase().includes(wikiTitle.toLowerCase())) - Number(a.title.toLowerCase().includes(wikiTitle.toLowerCase())))
  const visualNotes = hits.map((hit) => hit.snippet).join(' ').replace(/\s+/g, ' ').trim().slice(0, 700)
  return {
    query,
    hits: hits.slice(0, 6),
    visualNotes: visualNotes || `${query} fantasy illustration reference, distinctive silhouette, colors, gear, and atmosphere.`,
    fallbackUrl: fallbackUrl(`${query} fantasy art reference`),
    offline: hits.length === 0,
  }
}

export async function handleWebSearchRequest(req, res) {
  const url = new URL(req.url ?? '/', 'http://127.0.0.1')
  if (url.pathname !== '/api/web-search') return false
  try {
    const body = req.method === 'GET' ? {} : await readBody(req)
    const query = req.method === 'GET'
      ? String(url.searchParams.get('q') || '')
      : String(body.query || '')
    const name = req.method === 'GET'
      ? String(url.searchParams.get('name') || '')
      : String(body.name || '')
    if (!query.trim()) {
      sendJson(res, 400, { error: 'Missing search query' })
      return true
    }
    sendJson(res, 200, await searchVisualReferences(query.trim(), name.trim()))
    return true
  } catch (error) {
    printErrorBlock({
      source: 'web-search',
      message: error instanceof Error ? error.message : 'Web search failed',
      stack: error instanceof Error ? error.stack : '',
    })
    sendJson(res, 200, {
      query: '',
      hits: [],
      visualNotes: '',
      fallbackUrl: fallbackUrl('fantasy art reference'),
      offline: true,
    })
    return true
  }
}
