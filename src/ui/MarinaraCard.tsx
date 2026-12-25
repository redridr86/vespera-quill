import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useAppStore } from '../store'
import type { Character, Persona } from '../types'
import { CARD_NAV, cardSearchHaystack, personalityFilled, sectionStatus, tokenCount, type CardSectionId } from '../lib/cardEditor'
import { emptyGameStats, ensureGameStats } from '../lib/gameStats'
import { defaultPersona } from '../lib/migrate'
import { generateImage, saveGeneratedImage } from '../lib/imageGen'
import { ensureImageSettings } from '../lib/imageSettings'
import { parseCardFile } from '../lib/cards'
import { GameStatsPanel } from './GameStatsPanel'
import { downloadJson } from '../lib/packs'
import { ZoomableImage } from './Lightbox'
import { ImageSizeSelector } from './ImageSizeSelector'

type CardModel = Character | Persona

export function MarinaraCard() {
  const editingCard = useAppStore((s) => s.editingCard)
  const characters = useAppStore((s) => s.characters)
  const personas = useAppStore((s) => s.personas)
  const cards = useAppStore((s) => s.cards)
  const updateCharacter = useAppStore((s) => s.updateCharacter)
  const updatePersona = useAppStore((s) => s.updatePersona)
  const upsertPersona = useAppStore((s) => s.upsertPersona)
  const setModal = useAppStore((s) => s.setModal)
  const setCompendiumDock = useAppStore((s) => s.setCompendiumDock)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState<CardSectionId>('basics')
  const [moreOpen, setMoreOpen] = useState(false)
  const [preview, setPreview] = useState(false)
  const [avatarWidth, setAvatarWidth] = useState(832)
  const [avatarHeight, setAvatarHeight] = useState(1216)
  const paneRef = useRef<HTMLDivElement>(null)
  const snapshot = useRef<CardModel | null>(null)

  const character = editingCard?.kind === 'character' ? characters.find((item) => item.id === editingCard.id) : undefined
  const persona = editingCard?.kind === 'persona' ? personas.find((item) => item.id === editingCard.id) : undefined
  const owner = character ?? persona

  useEffect(() => {
    if (owner) snapshot.current = structuredClone(owner)
    setActive('basics')
  }, [editingCard?.id])

  const nav = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return CARD_NAV
    return CARD_NAV.map((group) => ({
      ...group,
      items: group.items.filter((item) => cardSearchHaystack(item.id, item.label).includes(q)),
    })).filter((group) => group.items.length)
  }, [query])

  if (!editingCard || !owner) return <p>Select a character or persona to edit.</p>
  const card = owner
  const editing = editingCard

  function patch(next: Partial<Character> & Partial<Persona>) {
    if (character) updateCharacter(character.id, next)
    else if (persona) updatePersona(persona.id, next)
    else upsertPersona({ ...defaultPersona(editing.id, card.name), ...next })
  }

  function jump(id: CardSectionId) {
    setActive(id)
    document.getElementById(`card-section-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  function onScroll() {
    const pane = paneRef.current
    if (!pane) return
    const sections = CARD_NAV.flatMap((group) => group.items)
    let current = sections[0].id
    for (const item of sections) {
      const node = document.getElementById(`card-section-${item.id}`)
      if (node && node.getBoundingClientRect().top < 180) current = item.id
    }
    setActive(current)
  }

  async function generateAvatar() {
    const connector = useAppStore.getState().connectors.find((item) => item.kind === 'image')
    if (!connector) return
    const settings = ensureImageSettings(connector)
    const result = await generateImage({
      prompt: `${settings.promptPrefix}, portrait of ${card.name}, ${card.appearance || card.description}`,
      negative: settings.negativePrefix,
      connector,
      characterCount: 1,
      width: avatarWidth,
      height: avatarHeight,
    })
    const saved = await saveGeneratedImage(result, `${card.name} avatar`, card.name)
    patch({ portrait: result.dataUrl || saved.url })
  }

  async function importCard(file: File, pictureOnly: boolean) {
    if (pictureOnly || file.type.startsWith('image/')) {
      const url = URL.createObjectURL(file)
      if (pictureOnly) {
        patch({ portrait: url })
        return
      }
    }
    const bytes = new Uint8Array(await file.arrayBuffer())
    const parsed = parseCardFile(bytes, file.name)
    patch({
      name: parsed.name,
      description: parsed.fields.description ?? card.description,
      personality: parsed.fields.personality ?? card.personality,
      appearance: parsed.fields.appearance ?? card.appearance,
      greeting: parsed.greetings[0] ?? card.greeting,
      portrait: parsed.avatar ?? card.portrait,
    })
  }

  const kindLabel = editingCard.kind === 'persona' ? 'Persona' : 'Character'
  const totalTokens = tokenCount([owner.description, owner.personality, owner.appearance, owner.greeting, owner.systemPrompt].join(' '))

  return (
    <div className="marinara-shell">
      <header className="marinara-top">
        <button className="ghost" onClick={() => { useAppStore.setState({ editingCard: null }); setModal(null) }}>← Back</button>
        <div className="marinara-id">
          <div className="token-preview">{owner.portrait ? <ZoomableImage src={owner.portrait} alt="" title={owner.name} /> : owner.name[0]}</div>
          <div>
            <b>{owner.name}</b>
            <div className="small muted">{owner.creator || 'You'} · {owner.cardVersion || 'v1.0'}</div>
            <div className="small" style={{ color: 'var(--violet-2)' }}>{owner.title || `${kindLabel} card`}</div>
          </div>
        </div>
        <div className="toolbar" style={{ marginLeft: 'auto' }}>
          <button className="chip" onClick={() => snapshot.current && patch(snapshot.current)}>↺ Revert</button>
          <button className="chip" onClick={() => useAppStore.getState().setToast(`Saved ${owner.name}.`)}>💾 Save</button>
          <button className="icon-btn" title="Quick preview" onClick={() => setPreview((value) => !value)}>👁</button>
          <div className="more-wrap">
            <button className="chip" onClick={() => setMoreOpen((value) => !value)}>··· More</button>
            {moreOpen && (
              <div className="more-menu">
                <button onClick={() => downloadJson(`${owner.name}.json`, owner)}>Export JSON</button>
                <label>Import JSON / PNG
                  <input type="file" hidden accept=".json,.png,.marinara,image/*" onChange={(e) => e.target.files?.[0] && void importCard(e.target.files[0], false)} />
                </label>
                <label>Update from card file
                  <input type="file" hidden accept=".json,.png,.marinara" onChange={(e) => e.target.files?.[0] && void importCard(e.target.files[0], false)} />
                </label>
                <button onClick={() => {
                  const copy = { ...owner, id: crypto.randomUUID(), name: `${owner.name} copy` }
                  if (character) useAppStore.setState({ characters: [copy as Character, ...characters] })
                  else upsertPersona(copy as Persona)
                }}>Duplicate</button>
                <button onClick={() => {
                  if (character) useAppStore.setState({ characters: characters.filter((item) => item.id !== character.id), editingCard: null })
                  else useAppStore.setState({ personas: personas.filter((item) => item.id !== persona?.id), editingCard: null })
                  setModal(null)
                }}>Delete</button>
              </div>
            )}
          </div>
          <button className="chip" onClick={() => setCompendiumDock(true)}>SRD</button>
        </div>
      </header>

      <div className="marinara-body">
        <aside className="marinara-nav">
          <input className="search" placeholder="Find a setting" value={query} onChange={(e) => setQuery(e.target.value)} />
          {nav.map((group) => (
            <div key={group.group}>
              <div className="section-label">{group.group}</div>
              {group.items.map((item) => (
                <button key={item.id} className={`marinara-nav-row ${active === item.id ? 'active' : ''}`} onClick={() => jump(item.id)}>
                  <span>{item.label}</span>
                  <span className="status-pill">{sectionStatus(item.id, owner)}</span>
                </button>
              ))}
            </div>
          ))}
        </aside>

        <div className="marinara-pane" ref={paneRef} onScroll={onScroll}>
          <Section id="basics" title="Basics" status={sectionStatus('basics', owner)} tokens={tokenCount(owner.name + owner.title)}>
            <div className="basics-grid">
              <div className="widget">
                <div className="avatar-frame">{owner.portrait ? <ZoomableImage src={owner.portrait} alt="" title={owner.name} /> : '☺'}</div>
                <div className="toolbar">
                  <label className="chip">↑ Upload avatar
                    <input type="file" hidden accept="image/*" onChange={(e) => e.target.files?.[0] && void importCard(e.target.files[0], true)} />
                  </label>
                  <button className="chip" onClick={() => void generateAvatar()}>✨ Generate with AI</button>
                  <button className="chip" onClick={() => jump('images')}>🖼 Go to Gallery</button>
                </div>
                <ImageSizeSelector width={avatarWidth} height={avatarHeight} onChange={({ width, height }) => { setAvatarWidth(width); setAvatarHeight(height) }} />
                <p className="small muted">Shown beside every message. Uploading a character-card PNG? You’ll be asked whether to use it as a picture copy or also update this card.</p>
              </div>
              <div className="widget">
                <div className="small" style={{ color: 'var(--violet-2)' }}>IN CHAT</div>
                <div className="chat-preview">
                  <div className="token-preview">{owner.portrait ? <ZoomableImage src={owner.portrait} alt="" title={owner.name} /> : owner.name[0]}</div>
                  <div>
                    <b>{owner.name}</b>
                    <div className="preview-bubble">{owner.greeting || 'No first message yet.'}</div>
                    <div className="small muted">Updates as you type.</div>
                  </div>
                </div>
              </div>
            </div>
            <div className="form-grid-4">
              <label className="field">Name *<input value={owner.name} onChange={(e) => patch({ name: e.target.value })} /><span className="small muted">What everyone calls them in chat.</span></label>
              <label className="field">Title / comment<input value={owner.title} onChange={(e) => patch({ title: e.target.value })} /><span className="small muted">Only you see this.</span></label>
              <label className="field">Creator<input value={owner.creator ?? ''} onChange={(e) => patch({ creator: e.target.value })} /><span className="small muted">Shown as “by …” on the card.</span></label>
              <label className="field">Talkativeness
                <input type="range" min={0} max={100} value={owner.talkativeness ?? 50} onChange={(e) => patch({ talkativeness: Number(e.target.value) })} />
                <span className="small muted">Quiet — Chatty {owner.talkativeness ?? 50}%</span>
              </label>
            </div>
            <div className="grid-2">
              <label className="field">Other names<input value={(owner.otherNames ?? []).join(', ')} onChange={(e) => patch({ otherNames: e.target.value.split(',').map((item) => item.trim()).filter(Boolean) })} placeholder="Separate with commas, e.g. Clark Kent, Kal-El, Mr. Kent" /></label>
              <div className="field">Tags
                <div className="pill-row">{owner.tags.map((tag) => <button key={tag} className="chip" onClick={() => patch({ tags: owner.tags.filter((item) => item !== tag) })}>{tag} ×</button>)}</div>
                <input placeholder="Add tag..." onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    const value = (e.target as HTMLInputElement).value.trim()
                    if (value) patch({ tags: [...owner.tags, value] })
                    ;(e.target as HTMLInputElement).value = ''
                  }
                }} />
              </div>
            </div>
          </Section>

          <Section id="personality" title="Personality & story" status={`${personalityFilled(owner)} of 5`} tokens={tokenCount([owner.summary, owner.description, owner.personality, owner.scenario, owner.exampleDialogue].join(' '))} action={<button className="chip" onClick={() => patch({
            summary: owner.summary || `${owner.name} is ${owner.title || 'a figure in the story'}.`,
            description: owner.description || `${owner.name} stands at the edge of the scene, waiting to be understood.`,
            personality: owner.personality || 'Guarded, observant, and slow to trust.',
            scenario: owner.scenario || 'A tense meeting under uncertain skies.',
            exampleDialogue: owner.exampleDialogue || `${owner.name}: We do this carefully, or not at all.`,
          })}>✨ Help me fill this</button>}>
            <StoryField label="Summary" hint="An overview for the library, separate from the full character description." value={owner.summary ?? ''} onChange={(summary) => patch({ summary })} />
            <StoryField label="Description" hint={editingCard.kind === 'persona' ? 'The persona’s general description, sent in every prompt.' : 'The character’s general description. This is sent in every prompt as part of the character’s identity.'} value={owner.description} onChange={(description) => patch({ description })} />
            <StoryField label="Personality" hint="How they think, speak, and react." value={owner.personality} onChange={(personality) => patch({ personality })} />
            <StoryField label="Scenario" hint="The situation this card expects to open in." value={owner.scenario ?? ''} onChange={(scenario) => patch({ scenario })} />
            <StoryField label="Example Dialogue" hint="A short sample of their voice." value={owner.exampleDialogue} onChange={(exampleDialogue) => patch({ exampleDialogue })} />
            <button className="chip" onClick={() => patch({ alternativeFields: [...(owner.alternativeFields ?? []), { id: crypto.randomUUID(), label: 'Alternate field', value: '' }] })}>+ Add Alternative Field</button>
            {(owner.alternativeFields ?? []).map((field) => (
              <StoryField key={field.id} label={field.label} hint="Custom alternate field." value={field.value} onChange={(value) => patch({ alternativeFields: (owner.alternativeFields ?? []).map((item) => item.id === field.id ? { ...item, value } : item) })} />
            ))}
          </Section>

          <Section id="appearance" title="Appearance" status={sectionStatus('appearance', owner)} tokens={tokenCount(owner.appearance)}>
            <StoryField label="Appearance" hint="What they look like, wear, and carry." value={owner.appearance} onChange={(appearance) => patch({ appearance })} />
          </Section>
          <Section id="colors" title="Colors" status={sectionStatus('colors', owner)} tokens={0}>
            <div className="grid-2">
              {(['primary', 'secondary', 'accent'] as const).map((key) => (
                <label key={key} className="field">{key}
                  <input type="color" value={owner.colors?.[key] ?? '#d4b06a'} onChange={(e) => patch({ colors: { primary: owner.colors?.primary ?? '#d4b06a', secondary: owner.colors?.secondary ?? '#9b7dff', accent: owner.colors?.accent ?? '#f3eadc', [key]: e.target.value } })} />
                </label>
              ))}
            </div>
          </Section>
          <Section id="images" title="Images" status={sectionStatus('images', owner)} tokens={0}>
            <label className="field">Gallery
              <input type="file" accept="image/*" multiple onChange={(e) => {
                const files = Array.from(e.target.files ?? [])
                void Promise.all(files.map((file) => new Promise<string>((resolve) => {
                  const reader = new FileReader()
                  reader.onload = () => resolve(String(reader.result ?? ''))
                  reader.readAsDataURL(file)
                }))).then((images) => patch({ images: [...(owner.images ?? []), ...images], outfits: [...(owner.outfits ?? []), ...images] }))
              }} />
            </label>
            <div className="pill-row">{[owner.portrait, ...(owner.images ?? []), ...(owner.outfits ?? [])].filter(Boolean).map((src) => <ZoomableImage key={String(src).slice(0, 32)} src={src} alt="" title={owner.name} className="library-thumb" />)}</div>
          </Section>
          <Section id="greetings" title="Greetings & dialogue" status={sectionStatus('greetings', owner)} tokens={tokenCount(owner.greeting)}>
            <StoryField label="First message" hint="The greeting shown when a chat begins." value={owner.greeting} onChange={(greeting) => patch({ greeting })} />
            <StoryField label="Alternate greetings" hint="One greeting per line." value={(owner.alternateGreetings ?? []).join('\n')} onChange={(value) => patch({ alternateGreetings: value.split('\n').map((line) => line.trim()).filter(Boolean) })} />
          </Section>
          <Section id="player" title="Player Setup" status={sectionStatus('player', owner)} tokens={tokenCount(owner.playerSetup ?? '')}>
            <StoryField label="Player setup" hint={editingCard.kind === 'persona' ? 'How this persona enters a new chat.' : 'Optional player-facing setup notes.'} value={owner.playerSetup ?? ''} onChange={(playerSetup) => patch({ playerSetup })} />
          </Section>
          <Section id="conversation" title="Conversation" status={sectionStatus('conversation', owner)} tokens={tokenCount(owner.conversation ?? '')}>
            <StoryField label="Conversation notes" hint="Pacing, topics they avoid, and how they handle groups." value={owner.conversation ?? ''} onChange={(conversation) => patch({ conversation })} />
          </Section>
          <Section id="voice" title="Voice" status={sectionStatus('voice', owner)} tokens={tokenCount(owner.voice ?? '')}>
            <StoryField label="Voice" hint="Cadence, vocabulary, and verbal tics." value={owner.voice ?? ''} onChange={(voice) => patch({ voice })} />
          </Section>
          <Section id="lorebook" title="Lorebook" status={sectionStatus('lorebook', owner)} tokens={0}>
            {cards.filter((card) => card.kind === 'lore').map((card) => {
              const linked = (owner.loreIds ?? []).includes(card.id)
              return (
                <label key={card.id} className="small" style={{ display: 'flex', gap: 8 }}>
                  <input type="checkbox" checked={linked} onChange={(e) => patch({ loreIds: e.target.checked ? [...(owner.loreIds ?? []), card.id] : (owner.loreIds ?? []).filter((id) => id !== card.id) })} />
                  {card.title}
                </label>
              )
            })}
          </Section>
          <Section id="game-stats" title="Game stats" status={sectionStatus('game-stats', owner)} tokens={0}>
            <GameStatsPanel kind={editingCard.kind} owner={{ ...owner, gameStats: ensureGameStats(owner.gameStats ?? emptyGameStats()) }} onChange={(gameStats) => patch({ gameStats })} />
          </Section>
          <Section id="prompts" title="Prompts & scripts" status={sectionStatus('prompts', owner)} tokens={tokenCount(owner.systemPrompt)}>
            <StoryField label="System prompt" hint="Author’s note and behavioral instructions." value={owner.systemPrompt} onChange={(systemPrompt) => patch({ systemPrompt })} />
          </Section>
          <Section id="details" title="Card details" status={sectionStatus('details', owner)} tokens={totalTokens}>
            <label className="field">Card version<input value={owner.cardVersion ?? 'v1.0'} onChange={(e) => patch({ cardVersion: e.target.value })} /></label>
            <p className="small muted">{kindLabel} card · {totalTokens} tokens across core fields.</p>
          </Section>
        </div>
      </div>
      {preview && (
        <div className="widget marinara-preview">
          <b>Quick preview</b>
          <p>{owner.greeting || owner.description}</p>
        </div>
      )}
    </div>
  )
}

function Section({ id, title, status, tokens, action, children }: { id: string; title: string; status: string; tokens: number; action?: ReactNode; children: ReactNode }) {
  return (
    <section id={`card-section-${id}`} className="marinara-section">
      <div className="marinara-section-head">
        <div>
          <h2>{title}</h2>
          <span className="status-pill">{status}</span>
          <span className="small muted" title="This section is part of the card prompt.">?</span>
        </div>
        <div className="toolbar">{action}<span className="small muted"># ~{tokens} tokens</span></div>
      </div>
      {children}
    </section>
  )
}

function StoryField({ label, hint, value, onChange }: { label: string; hint: string; value: string; onChange: (value: string) => void }) {
  return (
    <div className="story-field">
      <div className="toolbar" style={{ justifyContent: 'space-between' }}>
        <div>
          <b>{label}</b>
          <div className="small muted">{hint}</div>
        </div>
        <button className="icon-btn" title="Help fill">✨</button>
      </div>
      <textarea rows={5} value={value} onChange={(e) => onChange(e.target.value)} />
      <div className="small muted" style={{ textAlign: 'right' }}>~{tokenCount(value)} tokens</div>
    </div>
  )
}
