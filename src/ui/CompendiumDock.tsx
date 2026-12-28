import { useEffect, useMemo, useState } from 'react'
import { useAppStore } from '../store'
import { loadSrdCompendium } from '../lib/srd'
import { listSrdEntries, searchCatalog, SRD_COLLECTIONS, type SrdCatalogEntry } from '../lib/srdCatalog'
import type { SrdCollection } from '../types'
import { ArtPlate } from './ArtPlate'
import { generateImage, saveGeneratedImage } from '../lib/imageGen'
import { ensureImageSettings } from '../lib/imageSettings'
import { findDiceExpressions } from '../lib/dice'
import { ZoomableImage } from './Lightbox'
import { ImageSizeSelector } from './ImageSizeSelector'
import { buildVisualPrompt, fetchVisualSearch, visualNotesFromEntry, visualSearchQuery, type WebSearchResult } from '../lib/webSearch'
import { SEARCH_ENGINES, lilRequestBrief, searchEngineUrl } from '../lib/searchEngines'
import { loadPreinstalledArtManifest, resolveCompendiumArt, type PreinstalledArtManifest } from '../lib/compendiumArt'
import { composePrompt, defaultPromptFor, promptEntryFor, type CompendiumStyleKey } from '../lib/compendiumPrompts'
import { completeChat } from '../lib/ai'
import { proxyFetch } from '../lib/http'

const STYLE_CHIPS: Array<{ id: CompendiumStyleKey; label: string }> = [
  { id: 'dark_fantasy_anime', label: 'Dark Fantasy Anime' },
  { id: 'fantasy_anime', label: 'Fantasy Anime' },
]

export function CompendiumDock({ docked = false }: { docked?: boolean }) {
  const data = useMemo(() => loadSrdCompendium(), [])
  const overrides = useAppStore((s) => s.srdOverrides)
  const art = useAppStore((s) => s.compendiumArt)
  const saveSrdOverride = useAppStore((s) => s.saveSrdOverride)
  const applySrdToSheet = useAppStore((s) => s.applySrdToSheet)
  const addMonsterToCombat = useAppStore((s) => s.addMonsterToCombat)
  const rollExpression = useAppStore((s) => s.rollExpression)
  const setSceneImage = useAppStore((s) => s.setSceneImage)
  const setCompendiumDock = useAppStore((s) => s.setCompendiumDock)
  const fullView = useAppStore((s) => s.compendiumFullView)
  const setCompendiumFullView = useAppStore((s) => s.setCompendiumFullView)
  const searchSettings = useAppStore((s) => s.compendiumSearch)
  const setCompendiumSearch = useAppStore((s) => s.setCompendiumSearch)
  const [collection, setCollection] = useState<SrdCollection>('monsters')
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<SrdCatalogEntry | null>(null)
  const [prompt, setPrompt] = useState('')
  const [style, setStyle] = useState<CompendiumStyleKey>('dark_fantasy_anime')
  const [manifest, setManifest] = useState<PreinstalledArtManifest>({ version: 1, count: 0, files: {} })
  const [busy, setBusy] = useState(false)
  const [hover, setHover] = useState<string | null>(null)
  const [searchBusy, setSearchBusy] = useState(false)
  const [web, setWeb] = useState<WebSearchResult | null>(null)
  const [artWidth, setArtWidth] = useState(832)
  const [artHeight, setArtHeight] = useState(1216)
  const [lilOpen, setLilOpen] = useState(false)
  const [lilPaste, setLilPaste] = useState('')
  const [lilBusy, setLilBusy] = useState(false)
  const [lilStatus, setLilStatus] = useState('')

  const entries = query.trim() ? searchCatalog(query, overrides, 60) : listSrdEntries(collection, overrides)
  const current = selected
  const artKey = current ? `${current.collection}:${current.id}` : ''
  const gallery = artKey ? art[artKey] : undefined
  const resolved = current ? resolveCompendiumArt(current.collection, current.id, gallery, manifest) : { source: 'fallback' as const }
  const coverUrl = resolved.url

  const focus = useAppStore((s) => s.compendiumFocus)
  useEffect(() => {
    void loadPreinstalledArtManifest().then(setManifest)
  }, [])

  function open(entry: SrdCatalogEntry) {
    const defaults = defaultPromptFor(entry.collection, entry.id, entry.name)
    setSelected(entry)
    setStyle(defaults.styleKey)
    setPrompt(defaults.prompt)
    setWeb(null)
  }

  useEffect(() => {
    if (!focus) return
    const hit = listSrdEntries(focus.collection, overrides).find((entry) => entry.id === focus.id)
    if (hit) open(hit)
  }, [focus, overrides])

  async function searchWeb() {
    if (!current) return
    setSearchBusy(true)
    try {
      const result = await fetchVisualSearch(visualSearchQuery(current.name, current.collection), current.name, searchSettings)
      if (!result.hits.length || result.offline || result.visualNotes.length < 80) {
        result.visualNotes = visualNotesFromEntry(current)
      }
      setWeb(result)
    } finally {
      setSearchBusy(false)
    }
  }

  function useVisualPrompt() {
    if (!current) return
    const notes = web?.visualNotes || visualNotesFromEntry(current)
    setPrompt(buildVisualPrompt({ name: current.name, collection: current.collection, style: style === 'dark_fantasy_anime' ? 'Dark Fantasy Anime' : 'Fantasy Anime', visualNotes: notes }))
  }

  useEffect(() => {
    if (!artKey) return
    const poll = async () => {
      try {
        const res = await fetch(`/api/compendium/incoming-prompt/${encodeURIComponent(artKey)}?consume=1`)
        if (!res.ok) return
        const data = await res.json() as { prompt?: string }
        if (data.prompt) {
          setPrompt(data.prompt)
          setLilPaste(data.prompt)
          setLilStatus('Lil prompt applied from the local bridge.')
        }
      } catch {
        // Bridge is optional.
      }
    }
    void poll()
    const id = window.setInterval(() => void poll(), 2000)
    return () => window.clearInterval(id)
  }, [artKey])

  function lilBrief() {
    if (!current) return ''
    return lilRequestBrief({
      name: current.name,
      category: current.collection,
      style,
      width: artWidth,
      height: artHeight,
      summary: visualNotesFromEntry(current),
    })
  }

  async function copyLilRequest() {
    await navigator.clipboard.writeText(lilBrief())
    setLilStatus('Copied a compact brief for Lil.')
  }

  function applyLilPrompt(next = lilPaste) {
    const cleaned = next.trim()
    if (!cleaned) return
    setPrompt(cleaned)
    setLilStatus('Applied Lil’s prompt to image gen.')
  }

  async function applyAndGenerate() {
    const cleaned = lilPaste.trim()
    if (cleaned) setPrompt(cleaned)
    await generateArt(cleaned || prompt)
  }

  async function sendLilBridge() {
    if (!current) return
    setLilBusy(true)
    setLilStatus('Asking Lil…')
    try {
      const payload = {
        entryId: artKey,
        entryName: current.name,
        category: current.collection,
        summary: visualNotesFromEntry(current),
        style,
        searchEngine: searchSettings.engine,
        size: { width: artWidth, height: artHeight },
      }
      if (searchSettings.lilWebhookUrl.trim()) {
        const res = await proxyFetch(searchSettings.lilWebhookUrl.trim(), {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(payload),
        })
        const text = await res.text()
        let promptText = text
        try {
          const json = JSON.parse(text) as { prompt?: string; text?: string }
          promptText = json.prompt || json.text || text
        } catch { /* plain text reply */ }
        applyLilPrompt(promptText)
        return
      }
      if (searchSettings.lilUseTextConnector) {
        const connector = useAppStore.getState().connectors.find((item) => item.kind === 'text')
        if (!connector) throw new Error('No text connector is available.')
        const reply = await completeChat({
          connector,
          system: 'Return only one clean image-generation prompt. No commentary.',
          messages: [{ role: 'user', content: lilBrief() }],
          temperature: 0.7,
          topP: 0.9,
          maxTokens: 300,
        })
        applyLilPrompt(reply)
        return
      }
      setLilStatus('Copy the brief to Lil, or set a webhook / text connector in Settings.')
    } catch (error) {
      setLilStatus(error instanceof Error ? error.message : 'Lil bridge failed.')
    } finally {
      setLilBusy(false)
    }
  }

  async function generateArt(promptOverride?: string) {
    if (!current) return
    const connector = useAppStore.getState().connectors.find((item) => item.kind === 'image')
    if (!connector) return
    setBusy(true)
    try {
      const settings = ensureImageSettings(connector)
      const usedPrompt = promptOverride ?? prompt
      const packed = defaultPromptFor(current.collection, current.id, current.name)
      const result = await generateImage({
        prompt: usedPrompt,
        negative: packed.negative || settings.negativePrefix,
        connector,
        characterCount: 1,
        width: artWidth,
        height: artHeight,
        demoMode: useAppStore.getState().demoMode,
      })
      const saved = await saveGeneratedImage(result, `${current.name} art`, prompt)
      useAppStore.getState().saveCompendiumArt(artKey, { id: saved.id, url: result.dataUrl || saved.url, prompt: usedPrompt, createdAt: Date.now() })
    } catch (error) {
      useAppStore.getState().setToast(error instanceof Error ? error.message : 'Compendium art generation failed.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={`compendium-dock ${docked ? 'docked' : ''} ${fullView ? 'full' : ''}`}>
      <div className="compendium-hero">
        <div>
          <div className="small" style={{ color: 'var(--gold)' }}>SRD 5.2.1 FIELD GUIDE</div>
          <h2>Vespera Compendium</h2>
          <p className="small muted">{data.meta.attribution}</p>
        </div>
        <div className="toolbar">
          <button className="chip" onClick={() => setCompendiumFullView(!fullView)}>{fullView ? (docked ? 'Exit Full View / Dock' : 'Exit Full View') : 'Full View'}</button>
          {docked && <button className="chip" onClick={() => { setCompendiumFullView(false); setCompendiumDock(false) }}>Close dock</button>}
        </div>
      </div>
      <input className="search" placeholder="Search monsters, spells, magic items, rules…" value={query} onChange={(e) => setQuery(e.target.value)} />
      <div className="pill-row" style={{ margin: '10px 0' }}>
        {SRD_COLLECTIONS.map((item) => (
          <button key={item.id} className={`chip ${collection === item.id && !query ? 'active' : ''}`} onClick={() => { setCollection(item.id); setQuery(''); setSelected(null); setWeb(null) }}>{item.label}</button>
        ))}
        <button className="chip" onClick={() => {
          const name = window.prompt('Homebrew name')
          if (!name) return
          const id = `homebrew-${Date.now()}`
          saveSrdOverride(collection, id, { id, name, description: 'Custom homebrew entry.' }, true)
        }}>+ Homebrew</button>
      </div>
      <div className="compendium-layout">
        <div className="compendium-cards">
          {entries.map((entry) => {
            const thumb = resolveCompendiumArt(entry.collection, entry.id, art[`${entry.collection}:${entry.id}`], manifest).url
            return (
              <button key={`${entry.collection}-${entry.id}`} className={`compendium-card ${current?.id === entry.id ? 'active' : ''}`} onClick={() => open(entry)}>
                {thumb
                  ? <img className="compendium-thumb" src={thumb} alt="" />
                  : <ArtPlate title={entry.name} kind={entry.collection} enlarge={false} subtitle={String(entry.cr ? `CR ${entry.cr}` : entry.school ?? entry.rarity ?? entry.collection)} />}
                <b>{entry.name}</b>
              </button>
            )
          })}
        </div>
        <div className="widget compendium-detail">
          {current ? (
            <>
              {coverUrl ? <ZoomableImage className="library-hero" src={coverUrl} alt="" title={current.name} /> : <ArtPlate title={current.name} kind={current.collection} />}
              {resolved.source === 'preinstalled' && <div className="small muted">Showing preinstalled compendium art.</div>}
              {resolved.source === 'user' && resolved.preinstalledUrl && (
                <div className="toolbar">
                  <span className="small muted">Using your custom cover.</span>
                  <button className="chip" onClick={() => useAppStore.getState().preferPreinstalledCompendiumArt(artKey)}>Use preinstalled art</button>
                </div>
              )}
              <div className="toolbar" style={{ alignItems: 'center' }}>
                <h3 style={{ margin: 0 }}>{current.name}</h3>
                <button className="chip" disabled={searchBusy} onClick={() => void searchWeb()}>{searchBusy ? 'Searching…' : 'Search Web'}</button>
                <select className="chip" value={searchSettings.engine} onChange={(e) => setCompendiumSearch({ engine: e.target.value as typeof searchSettings.engine })} title="Search engine">
                  {SEARCH_ENGINES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
                </select>
                <button className="chip" onClick={() => setLilOpen((value) => !value)}>Send to Lil</button>
              </div>
              {web && (
                <div className="web-search-panel">
                  <div className="toolbar">
                    <b>Visual reference notes</b>
                    <label className="small">Search engine
                      <select value={searchSettings.engine} onChange={(e) => setCompendiumSearch({ engine: e.target.value as typeof searchSettings.engine })}>
                        {SEARCH_ENGINES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
                      </select>
                    </label>
                  </div>
                  {searchSettings.engine === 'custom' && (
                    <label className="field">Custom URL template
                      <input value={searchSettings.customUrl} onChange={(e) => setCompendiumSearch({ customUrl: e.target.value })} placeholder="https://example.com/search?q={query}" />
                    </label>
                  )}
                  <p className="small">{web.visualNotes || 'No summary came back. Open the web search to browse reference art.'}</p>
                  {web.hits.slice(0, 3).map((hit) => (
                    <div key={hit.url + hit.title} className="small muted">{hit.source}: {hit.title}</div>
                  ))}
                  <div className="toolbar">
                    <button className="gold-btn" onClick={useVisualPrompt}>Use as Image Prompt</button>
                    <a className="chip" href={web.fallbackUrl || searchEngineUrl(`${current.name} fantasy art reference`, searchSettings)} target="_blank" rel="noreferrer">Open in Browser</a>
                  </div>
                </div>
              )}
              {lilOpen && (
                <div className="lil-panel">
                  <b>Send to Lil</b>
                  <p className="small muted">Copy a compact brief, paste Lil’s prompt back, or use the optional webhook / text connector bridge.</p>
                  <div className="toolbar">
                    <button className="gold-btn" onClick={() => void copyLilRequest()}>Copy Request for Lil</button>
                    <button className="chip" disabled={lilBusy} onClick={() => void sendLilBridge()}>{lilBusy ? 'Waiting…' : 'Auto-roundtrip'}</button>
                  </div>
                  <label className="field">Paste Lil's Prompt
                    <textarea rows={3} value={lilPaste} onChange={(e) => setLilPaste(e.target.value)} placeholder="Paste the prompt Lil sent back…" />
                  </label>
                  <div className="toolbar">
                    <button className="chip" onClick={() => applyLilPrompt()}>Apply to Image Gen</button>
                    <button className="violet-btn" disabled={busy} onClick={() => void applyAndGenerate()}>Apply & Generate</button>
                  </div>
                  {lilStatus && <div className="small muted">{lilStatus}</div>}
                </div>
              )}
              <LinkedText text={current.description ?? ''} glossary={data.glossary} conditions={data.conditions} onHover={setHover} />
              {hover && <div className="hover-pop">{hover}</div>}
              <div className="toolbar">
                <button className="gold-btn" onClick={() => setPrompt(defaultPromptFor(current.collection, current.id, current.name).prompt)}>Generate Art / Send to Image Gen</button>
                <button className="chip" onClick={() => applySrdToSheet(current)}>Apply to Sheet</button>
                {current.collection === 'spells' && <button className="chip" onClick={() => applySrdToSheet(current)}>Add Spell</button>}
                {(current.collection === 'equipment' || current.collection === 'magicItems') && <button className="chip" onClick={() => applySrdToSheet(current)}>Equip Item</button>}
                {current.collection === 'monsters' && <button className="chip" onClick={() => addMonsterToCombat(current)}>Spawn in Combat</button>}
                <button className="chip" onClick={() => {
                  const expr = findDiceExpressions(current.description ?? '')[0] || (current.collection === 'monsters' ? '1d20' : '1d20')
                  rollExpression(expr, current.name)
                }}>Roll dice</button>
                <button className="chip" onClick={() => useAppStore.getState().sendMessage(`Compendium: ${current.name}. ${(current.description ?? '').slice(0, 280)}`)}>Insert into chat</button>
              </div>
              <div className="widget" style={{ marginTop: 10 }}>
                <div className="toolbar">
                  <b>Art prompt</b>
                  <button className="chip" disabled={searchBusy} onClick={() => void searchWeb()}>{searchBusy ? 'Searching…' : 'Search Web'}</button>
                  <button className="chip" onClick={() => setLilOpen(true)}>Send to Lil</button>
                </div>
                <textarea rows={8} value={prompt} onChange={(e) => setPrompt(e.target.value)} />
                <div className="pill-row">{STYLE_CHIPS.map((chip) => <button key={chip.id} className={`chip ${style === chip.id ? 'active' : ''}`} onClick={() => {
                  setStyle(chip.id)
                  const packed = promptEntryFor(current.collection, current.id)
                  setPrompt(packed ? composePrompt(packed, chip.id) : defaultPromptFor(current.collection, current.id, current.name).prompt)
                }}>{chip.label}</button>)}</div>
                <div className="small muted">Default prompt comes from the editable pack in src/data/compendium-prompts.json. You can still edit it, Search Web, or Send to Lil.</div>
                <ImageSizeSelector width={artWidth} height={artHeight} onChange={({ width, height }) => { setArtWidth(width); setArtHeight(height) }} />
                <button className="violet-btn" disabled={busy} onClick={() => void generateArt()}>{busy ? 'Generating…' : 'Generate and save to entry'}</button>
                <button className="chip" onClick={() => navigator.clipboard.writeText(prompt)}>Copy Prompt</button>
              </div>
              {resolved.source === 'preinstalled' && coverUrl && (
                <div className="toolbar">
                  <ZoomableImage src={coverUrl} alt="" title={current.name} className="library-thumb" />
                  <button className="chip" onClick={() => setSceneImage('backdrop', coverUrl)}>Send to Chat Scene</button>
                  <button className="chip" onClick={() => setSceneImage('portrait', coverUrl)}>Use as VN Portrait</button>
                  <button className="chip" onClick={() => setSceneImage('backdrop', coverUrl)}>VN Backdrop</button>
                </div>
              )}
              {gallery?.images.map((image) => (
                <div key={image.id} className="toolbar">
                  <ZoomableImage src={image.url} alt="" title={current.name} className="library-thumb" />
                  <button className="chip" onClick={() => useAppStore.getState().setCompendiumCover(artKey, image.id)}>Set cover</button>
                  <button className="chip" onClick={() => setSceneImage('backdrop', image.url)}>Send to Chat Scene</button>
                  <button className="chip" onClick={() => setSceneImage('portrait', image.url)}>Use as VN Portrait</button>
                  <button className="chip" onClick={() => setSceneImage('backdrop', image.url)}>VN Backdrop</button>
                  <button className="chip" onClick={() => addMonsterToCombat({ ...current, name: current.name })}>Spawn as Combat Token</button>
                  <button className="chip" onClick={() => {
                    const owner = useAppStore.getState().selectedSheetOwnerId
                    const character = useAppStore.getState().characters.find((item) => item.id === owner)
                    if (character) useAppStore.getState().updateCharacter(character.id, { portrait: image.url })
                  }}>Attach to Character/Persona</button>
                </div>
              ))}
              <details>
                <summary>Edit entry</summary>
                <textarea rows={8} defaultValue={JSON.stringify(current, null, 2)} onBlur={(e) => {
                  try { saveSrdOverride(current.collection, current.id, JSON.parse(e.target.value), Boolean(current.custom)) } catch { /* keep typing */ }
                }} />
              </details>
            </>
          ) : (
            <div>
              <ArtPlate title="Open a page" kind="rules" subtitle="Illustrated SRD 5.2.1" />
              <p className="small muted">Choose any entry to read the exact SRD text, roll its dice, generate art, or send it into the scene.</p>
              <div className="cheat-grid">
                <div className="widget"><b>D20 Test</b><div className="small">Roll 1d20 + modifier vs DC.</div></div>
                <div className="widget"><b>Advantage</b><div className="small">Roll twice, keep the higher.</div></div>
                <div className="widget"><b>Attack</b><div className="small">Beat AC to hit, then roll damage.</div></div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function LinkedText({ text, glossary, conditions, onHover }: { text: string; glossary: Array<{ name: string; description?: string }>; conditions: Array<{ name: string; description?: string }>; onHover: (value: string | null) => void }) {
  const terms = [...conditions, ...glossary].slice(0, 80)
  const parts = text.split(new RegExp(`\\b(${terms.map((item) => item.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\b`, 'g'))
  return (
    <p className="linked-text">
      {parts.map((part, index) => {
        const hit = terms.find((item) => item.name === part)
        if (!hit) return <span key={index}>{part}</span>
        return <button key={index} className="term-link" onMouseEnter={() => onHover(`${hit.name}: ${(hit.description ?? '').slice(0, 180)}`)} onMouseLeave={() => onHover(null)}>{part}</button>
      })}
    </p>
  )
}

export function CompendiumModal() {
  return <CompendiumDock />
}
