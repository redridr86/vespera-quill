import { useMemo, useState } from 'react'
import { useAppStore } from '../store'
import { loadSrdCompendium } from '../lib/srd'
import { listSrdEntries, searchCatalog, SRD_COLLECTIONS, type SrdCatalogEntry } from '../lib/srdCatalog'
import type { SrdCollection } from '../types'
import { ArtPlate } from './ArtPlate'
import { generateImage, saveGeneratedImage } from '../lib/imageGen'
import { ensureImageSettings } from '../lib/imageSettings'
import { findDiceExpressions } from '../lib/dice'

const STYLE_CHIPS = ['Monster Portrait', 'Action Scene', 'Tactical Token', 'Item Plate', 'Anime/NovelAI', 'Dark Fantasy Oil']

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
  const [collection, setCollection] = useState<SrdCollection>('monsters')
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<SrdCatalogEntry | null>(null)
  const [prompt, setPrompt] = useState('')
  const [style, setStyle] = useState(STYLE_CHIPS[0])
  const [busy, setBusy] = useState(false)
  const [hover, setHover] = useState<string | null>(null)

  const entries = query.trim() ? searchCatalog(query, overrides, 60) : listSrdEntries(collection, overrides)
  const current = selected
  const artKey = current ? `${current.collection}:${current.id}` : ''
  const gallery = artKey ? art[artKey] : undefined
  const cover = gallery?.images.find((image) => image.id === gallery.coverId) ?? gallery?.images[0]

  function open(entry: SrdCatalogEntry) {
    setSelected(entry)
    setPrompt(artPrompt(entry, style))
  }

  async function generateArt() {
    if (!current) return
    const connector = useAppStore.getState().connectors.find((item) => item.kind === 'image')
    if (!connector) return
    setBusy(true)
    try {
      const settings = ensureImageSettings(connector)
      const result = await generateImage({ prompt: `${prompt}, ${style}`, negative: settings.negativePrefix, connector, characterCount: 1 })
      const saved = await saveGeneratedImage(result, `${current.name} art`, prompt)
      useAppStore.getState().saveCompendiumArt(artKey, { id: saved.id, url: result.dataUrl || saved.url, prompt, createdAt: Date.now() })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={`compendium-dock ${docked ? 'docked' : ''}`}>
      <div className="compendium-hero">
        <div>
          <div className="small" style={{ color: 'var(--gold)' }}>SRD 5.2.1 FIELD GUIDE</div>
          <h2>Vespera Compendium</h2>
          <p className="small muted">{data.meta.attribution}</p>
        </div>
        {docked && <button className="chip" onClick={() => setCompendiumDock(false)}>Close dock</button>}
      </div>
      <input className="search" placeholder="Search monsters, spells, magic items, rules…" value={query} onChange={(e) => setQuery(e.target.value)} />
      <div className="pill-row" style={{ margin: '10px 0' }}>
        {SRD_COLLECTIONS.map((item) => (
          <button key={item.id} className={`chip ${collection === item.id && !query ? 'active' : ''}`} onClick={() => { setCollection(item.id); setQuery(''); setSelected(null) }}>{item.label}</button>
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
          {entries.map((entry) => (
            <button key={`${entry.collection}-${entry.id}`} className={`compendium-card ${current?.id === entry.id ? 'active' : ''}`} onClick={() => open(entry)}>
              <ArtPlate title={entry.name} kind={entry.collection} subtitle={String(entry.cr ? `CR ${entry.cr}` : entry.school ?? entry.rarity ?? entry.collection)} />
              <b>{entry.name}</b>
            </button>
          ))}
        </div>
        <div className="widget compendium-detail">
          {current ? (
            <>
              {cover ? <img className="library-hero" src={cover.url} alt="" /> : <ArtPlate title={current.name} kind={current.collection} />}
              <h3>{current.name}</h3>
              <LinkedText text={current.description ?? ''} glossary={data.glossary} conditions={data.conditions} onHover={setHover} />
              {hover && <div className="hover-pop">{hover}</div>}
              <div className="toolbar">
                <button className="gold-btn" onClick={() => setPrompt(artPrompt(current, style))}>Generate Art / Send to Image Gen</button>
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
                <b>Art prompt</b>
                <textarea rows={4} value={prompt} onChange={(e) => setPrompt(e.target.value)} />
                <div className="pill-row">{STYLE_CHIPS.map((chip) => <button key={chip} className={`chip ${style === chip ? 'active' : ''}`} onClick={() => { setStyle(chip); setPrompt(artPrompt(current, chip)) }}>{chip}</button>)}</div>
                <button className="violet-btn" disabled={busy} onClick={() => void generateArt()}>{busy ? 'Generating…' : 'Generate and save to entry'}</button>
                <button className="chip" onClick={() => navigator.clipboard.writeText(prompt)}>Copy Prompt</button>
              </div>
              {gallery?.images.map((image) => (
                <div key={image.id} className="toolbar">
                  <img src={image.url} alt="" className="library-thumb" />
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

function artPrompt(entry: SrdCatalogEntry, style: string): string {
  return `${style}, illustrated fantasy field-guide plate of ${entry.name}, ${entry.collection}, ${(entry.description ?? '').slice(0, 220)}, ornate border, dramatic lighting`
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
