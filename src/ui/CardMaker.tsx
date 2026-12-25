import { useEffect, useMemo, useState } from 'react'
import { useAppStore } from '../store'
import type { CardEditorTab, Character, Persona } from '../types'
import { emptyGameStats, ensureGameStats } from '../lib/gameStats'
import { defaultPersona } from '../lib/migrate'
import { GameStatsPanel } from './GameStatsPanel'

export function CardMaker() {
  const editingCard = useAppStore((s) => s.editingCard)
  const characters = useAppStore((s) => s.characters)
  const personas = useAppStore((s) => s.personas)
  const cards = useAppStore((s) => s.cards)
  const updateCharacter = useAppStore((s) => s.updateCharacter)
  const updatePersona = useAppStore((s) => s.updatePersona)
  const upsertPersona = useAppStore((s) => s.upsertPersona)
  const setModal = useAppStore((s) => s.setModal)
  const [tab, setTab] = useState<CardEditorTab>('profile')

  const character = editingCard?.kind === 'character' ? characters.find((item) => item.id === editingCard.id) : undefined
  const persona = editingCard?.kind === 'persona' ? personas.find((item) => item.id === editingCard.id) : undefined
  const owner = character ?? persona

  useEffect(() => { setTab('profile') }, [editingCard?.id])

  const loreOptions = useMemo(() => cards.filter((card) => card.kind === 'lore'), [cards])
  if (!editingCard || !owner) return <p>Select a character or persona to edit.</p>

  function saveCharacter(patch: Partial<Character>) {
    if (character) updateCharacter(character.id, patch)
  }
  function savePersona(patch: Partial<Persona>) {
    if (persona) updatePersona(persona.id, patch)
    else if (editingCard?.kind === 'persona') upsertPersona({ ...defaultPersona(editingCard.id, 'New persona'), ...patch })
  }

  return (
    <div className="card-maker">
      <div className="pill-row" style={{ marginBottom: 12 }}>
        <button className={`chip ${tab === 'profile' ? 'active' : ''}`} onClick={() => setTab('profile')}>Profile / Identity</button>
        <button className={`chip ${tab === 'game-stats' ? 'active' : ''}`} onClick={() => setTab('game-stats')}>Game Stats</button>
        <button className={`chip ${tab === 'sheets' ? 'active' : ''}`} onClick={() => setTab('sheets')}>Ruleset Sheets</button>
      </div>

      {tab === 'profile' && (
        <div className="grid-2">
          <div>
            <div className="token-preview large">
              {owner.portrait ? <img src={owner.portrait} alt="" /> : owner.name[0]}
            </div>
            <label className="field">Avatar / portrait
              <input type="file" accept="image/*" onChange={(e) => {
                const file = e.target.files?.[0]
                if (!file) return
                const reader = new FileReader()
                reader.onload = () => {
                  const portrait = String(reader.result ?? '')
                  if (character) saveCharacter({ portrait })
                  else savePersona({ portrait })
                }
                reader.readAsDataURL(file)
              }} />
            </label>
            <label className="field">Name<input value={owner.name} onChange={(e) => character ? saveCharacter({ name: e.target.value }) : savePersona({ name: e.target.value })} /></label>
            <label className="field">Title / Role<input value={owner.title} onChange={(e) => character ? saveCharacter({ title: e.target.value }) : savePersona({ title: e.target.value })} /></label>
            <label className="field">Tags<input value={owner.tags.join(', ')} onChange={(e) => {
              const tags = e.target.value.split(',').map((tag) => tag.trim()).filter(Boolean)
              if (character) saveCharacter({ tags })
              else savePersona({ tags })
            }} /></label>
          </div>
          <div>
            <label className="field">Description<textarea rows={4} value={owner.description} onChange={(e) => character ? saveCharacter({ description: e.target.value }) : savePersona({ description: e.target.value })} /></label>
            <label className="field">Personality<textarea rows={3} value={owner.personality} onChange={(e) => character ? saveCharacter({ personality: e.target.value }) : savePersona({ personality: e.target.value })} /></label>
            <label className="field">Appearance<textarea rows={3} value={owner.appearance} onChange={(e) => character ? saveCharacter({ appearance: e.target.value }) : savePersona({ appearance: e.target.value })} /></label>
            <label className="field">First Message / Greeting<textarea rows={3} value={owner.greeting} onChange={(e) => character ? saveCharacter({ greeting: e.target.value }) : savePersona({ greeting: e.target.value })} /></label>
            <label className="field">Alternate Greetings<textarea rows={2} value={(owner.alternateGreetings ?? []).join('\n')} onChange={(e) => {
              const alternateGreetings = e.target.value.split('\n').map((line) => line.trim()).filter(Boolean)
              if (character) saveCharacter({ alternateGreetings })
              else savePersona({ alternateGreetings })
            }} /></label>
            <label className="field">Example Dialogue<textarea rows={3} value={owner.exampleDialogue} onChange={(e) => character ? saveCharacter({ exampleDialogue: e.target.value }) : savePersona({ exampleDialogue: e.target.value })} /></label>
            <label className="field">System Prompt / Author's Note<textarea rows={3} value={owner.systemPrompt} onChange={(e) => character ? saveCharacter({ systemPrompt: e.target.value }) : savePersona({ systemPrompt: e.target.value })} /></label>
            <div className="section-label">Linked Lorebook entries</div>
            {loreOptions.map((card) => {
              const linked = (owner.loreIds ?? []).includes(card.id)
              return (
                <label key={card.id} className="small" style={{ display: 'flex', gap: 6 }}>
                  <input type="checkbox" checked={linked} onChange={(e) => {
                    const loreIds = e.target.checked ? [...(owner.loreIds ?? []), card.id] : (owner.loreIds ?? []).filter((id) => id !== card.id)
                    if (character) saveCharacter({ loreIds })
                    else savePersona({ loreIds })
                  }} />
                  {card.title}
                </label>
              )
            })}
            <label className="field">Outfits / Gallery images
              <input type="file" accept="image/*" multiple onChange={(e) => {
                const files = Array.from(e.target.files ?? [])
                void Promise.all(files.map((file) => new Promise<string>((resolve) => {
                  const reader = new FileReader()
                  reader.onload = () => resolve(String(reader.result ?? ''))
                  reader.readAsDataURL(file)
                }))).then((outfits) => {
                  if (character) saveCharacter({ outfits: [...(character.outfits ?? []), ...outfits] })
                  else savePersona({ outfits: [...(persona?.outfits ?? []), ...outfits] })
                })
              }} />
            </label>
            <div className="pill-row">
              {(owner.outfits ?? []).map((src) => <img key={src.slice(0, 24)} src={src} alt="" className="library-thumb" />)}
            </div>
          </div>
        </div>
      )}

      {(tab === 'game-stats' || tab === 'sheets') && (
        <GameStatsPanel
          kind={editingCard.kind}
          owner={{ ...owner, gameStats: ensureGameStats(owner.gameStats ?? emptyGameStats()) }}
          onChange={(gameStats) => character ? saveCharacter({ gameStats }) : savePersona({ gameStats })}
        />
      )}

      <div className="toolbar" style={{ marginTop: 12 }}>
        <button className="gold-btn" onClick={() => setModal(null)}>Done</button>
      </div>
    </div>
  )
}
