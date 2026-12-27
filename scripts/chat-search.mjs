import { printErrorBlock, redactSecrets } from './error-log.mjs'

const UA = 'VesperaQuill/0.0.6'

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

function domainFromUrl(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}

function hit(title, snippet, url, source) {
  return {
    title: String(title || url || 'Result'),
    snippet: String(snippet || '').replace(/\s+/g, ' ').trim().slice(0, 420),
    url: String(url || ''),
    source,
    domain: domainFromUrl(url),
  }
}

function decodeHtml(value) {
  return String(value || '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function stripHtml(value) {
  return decodeHtml(value)
}

export function isSponsoredSearchHit(url, block = '') {
  const haystack = `${url} ${block}`.toLowerCase()
  return /duckduckgo\.com\/y\.js/.test(haystack)
    || /[?&]ad_domain=/.test(haystack)
    || /[?&]ad_provider=/.test(haystack)
    || /result--ad|results--ads|badge--ad|sponsored/.test(haystack)
}

export function parseDuckDuckGoHtml(html) {
  const hits = []
  const blocks = String(html).split(/class="result__body"|class="result /i).slice(1)
  for (const block of blocks) {
    if (isSponsoredSearchHit('', block)) continue
    const link = block.match(/class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i)
      || block.match(/href="([^"]+)"[^>]*class="result__a"[^>]*>([\s\S]*?)<\/a>/i)
    if (!link) continue
    let url = decodeHtml(link[1])
    const uddg = url.match(/[?&]uddg=([^&]+)/)
    if (uddg) url = decodeURIComponent(uddg[1])
    if (isSponsoredSearchHit(url, block)) continue
    const snippetMatch = block.match(/class="result__snippet"[^>]*>([\s\S]*?)<\/(?:a|div|span)>/i)
    hits.push(hit(decodeHtml(link[2]), decodeHtml(snippetMatch?.[1] || ''), url, 'DuckDuckGo'))
    if (hits.length >= 8) break
  }
  return hits.filter((item) => item.url.startsWith('http') && !isSponsoredSearchHit(item.url))
}

function queryTokens(query) {
  return String(query || '').toLowerCase().split(/[^a-z0-9]+/).filter((token) => token.length > 2)
}

export function isWeakWikipediaHit(hit, query) {
  const tokens = queryTokens(query)
  if (!tokens.length) return false
  const haystack = `${hit.title} ${hit.snippet}`.toLowerCase()
  return !tokens.every((token) => haystack.includes(token))
}

export function mergeChatSearchHits(ddgHits, wikiHits, query) {
  const organic = (ddgHits ?? []).filter((item) => item?.url && !isSponsoredSearchHit(item.url))
  const strongWeb = organic.filter((item) => item.snippet && item.snippet.length >= 40)
  const wiki = (wikiHits ?? []).filter((item) => {
    if (!item?.url) return false
    if (strongWeb.length && isWeakWikipediaHit(item, query)) return false
    return true
  })
  return [...organic, ...wiki]
}

export function wikipediaSnippet(extract, searchSnippet) {
  const intro = stripHtml(extract)
  if (intro) return intro
  return stripHtml(searchSnippet)
}

async function fetchText(url, headers = {}) {
  const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'text/html,application/json', ...headers } })
  if (!res.ok) throw new Error(`Search HTTP ${res.status}`)
  return res
}

async function searchDuckDuckGo(query) {
  const hits = []
  try {
    const htmlRes = await fetchText(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`)
    hits.push(...parseDuckDuckGoHtml(await htmlRes.text()))
  } catch (error) {
    printErrorBlock({ source: 'chat-search', message: error instanceof Error ? error.message : 'DuckDuckGo HTML search failed' })
  }
  try {
    const json = await (await fetchText(`https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`)).json()
    if (json.AbstractText) hits.unshift(hit(json.Heading || query, json.AbstractText, json.AbstractURL || `https://duckduckgo.com/?q=${encodeURIComponent(query)}`, 'DuckDuckGo'))
    for (const topic of json.RelatedTopics ?? []) {
      if (topic.Text && hits.length < 8) hits.push(hit(topic.Text.split(' - ')[0], topic.Text, topic.FirstURL, 'DuckDuckGo'))
    }
  } catch (error) {
    printErrorBlock({ source: 'chat-search', message: error instanceof Error ? error.message : 'DuckDuckGo instant answer failed' })
  }
  return hits
}

async function searchWikipedia(query) {
  const hits = []
  try {
    const listed = await (await fetchText(`https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&srlimit=5&format=json`)).json()
    const results = Array.isArray(listed?.query?.search) ? listed.query.search : []
    for (const result of results) {
      const title = result.title
      const pageUrl = `https://en.wikipedia.org/wiki/${encodeURIComponent(String(title).replace(/ /g, '_'))}`
      try {
        const extract = await (await fetchText(`https://en.wikipedia.org/w/api.php?action=query&prop=extracts&exintro=1&explaintext=1&titles=${encodeURIComponent(title)}&format=json`)).json()
        const page = Object.values(extract.query?.pages ?? {})[0]
        hits.push(hit(page?.title || title, wikipediaSnippet(page?.extract, result.snippet), pageUrl, 'Wikipedia'))
      } catch {
        hits.push(hit(title, wikipediaSnippet('', result.snippet), pageUrl, 'Wikipedia'))
      }
    }
    if (!hits.length) {
      const search = await (await fetchText(`https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(query)}&limit=5&namespace=0&format=json`)).json()
      const titles = Array.isArray(search?.[1]) ? search[1] : []
      const urls = Array.isArray(search?.[3]) ? search[3] : []
      for (let i = 0; i < titles.length; i += 1) {
        hits.push(hit(titles[i], wikipediaSnippet('', search?.[2]?.[i] || ''), urls[i] || '', 'Wikipedia'))
      }
    }
  } catch (error) {
    printErrorBlock({ source: 'chat-search', message: error instanceof Error ? error.message : 'Wikipedia search failed' })
  }
  return hits.filter((item) => item.snippet)
}

async function searchTavily(query, apiKey) {
  const res = await fetch('https://api.tavily.com/search', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'User-Agent': UA },
    body: JSON.stringify({ api_key: apiKey, query, max_results: 8 }),
  })
  if (!res.ok) throw new Error(`Tavily HTTP ${res.status}`)
  const json = await res.json()
  return (json.results ?? []).map((item) => hit(item.title, item.content, item.url, 'Tavily'))
}

async function searchBrave(query, apiKey) {
  const res = await fetch(`https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(query)}`, {
    headers: { Accept: 'application/json', 'X-Subscription-Token': apiKey, 'User-Agent': UA },
  })
  if (!res.ok) throw new Error(`Brave HTTP ${res.status}`)
  const json = await res.json()
  return (json.web?.results ?? []).map((item) => hit(item.title, item.description, item.url, 'Brave'))
}

async function searchSearxng(query, baseUrl) {
  const root = String(baseUrl || '').replace(/\/$/, '')
  if (!root) throw new Error('SearXNG base URL is required')
  const res = await fetch(`${root}/search?q=${encodeURIComponent(query)}&format=json`, {
    headers: { Accept: 'application/json', 'User-Agent': UA },
  })
  if (!res.ok) throw new Error(`SearXNG HTTP ${res.status}`)
  const json = await res.json()
  return (json.results ?? []).slice(0, 8).map((item) => hit(item.title, item.content || item.snippet, item.url, 'SearXNG'))
}

export function selectSearchProvider(body = {}) {
  const provider = String(body.provider || 'auto')
  if (provider === 'tavily' && body.tavilyKey) return 'tavily'
  if (provider === 'brave' && body.braveKey) return 'brave'
  if (provider === 'searxng' && body.searxngUrl) return 'searxng'
  if (provider === 'wikipedia' || provider === 'duckduckgo') return provider
  if (provider === 'auto') {
    if (body.tavilyKey) return 'tavily'
    if (body.braveKey) return 'brave'
    if (body.searxngUrl) return 'searxng'
    return 'auto'
  }
  return 'auto'
}

export async function runChatSearch(body = {}) {
  const query = String(body.query || '').trim()
  if (!query) throw new Error('Missing search query')
  const provider = selectSearchProvider(body)
  let hits = []
  try {
    if (provider === 'tavily') hits = await searchTavily(query, body.tavilyKey)
    else if (provider === 'brave') hits = await searchBrave(query, body.braveKey)
    else if (provider === 'searxng') hits = await searchSearxng(query, body.searxngUrl)
    else if (provider === 'wikipedia') hits = await searchWikipedia(query)
    else if (provider === 'duckduckgo') hits = await searchDuckDuckGo(query)
    else {
      const [ddg, wiki] = await Promise.all([searchDuckDuckGo(query), searchWikipedia(query)])
      hits = mergeChatSearchHits(ddg, wiki, query)
    }
  } catch (error) {
    printErrorBlock({
      source: 'chat-search',
      message: error instanceof Error ? error.message : 'Chat search failed',
      details: redactSecrets({ provider, query }),
      stack: error instanceof Error ? error.stack : '',
    })
  }
  const unique = []
  const seen = new Set()
  for (const item of hits) {
    if (!item.url || seen.has(item.url) || isSponsoredSearchHit(item.url)) continue
    if (!String(item.snippet || '').trim()) continue
    seen.add(item.url)
    unique.push(item)
  }
  return {
    query,
    provider,
    hits: unique.slice(0, 8),
    offline: unique.length === 0,
  }
}

export async function handleChatSearchRequest(req, res) {
  const url = new URL(req.url ?? '/', 'http://127.0.0.1')
  if (url.pathname !== '/api/chat-search') return false
  try {
    const body = req.method === 'GET'
      ? {
          query: url.searchParams.get('q') || '',
          provider: url.searchParams.get('provider') || 'auto',
          searxngUrl: url.searchParams.get('searxngUrl') || '',
        }
      : await readBody(req)
    sendJson(res, 200, await runChatSearch(body))
    return true
  } catch (error) {
    printErrorBlock({
      source: 'chat-search',
      message: error instanceof Error ? error.message : 'Chat search failed',
      details: redactSecrets({ url: req.url }),
      stack: error instanceof Error ? error.stack : '',
    })
    sendJson(res, 200, { query: '', provider: 'auto', hits: [], offline: true })
    return true
  }
}
