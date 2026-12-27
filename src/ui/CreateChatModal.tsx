import { useEffect, useMemo, useState } from 'react'
import { useAppStore } from '../store'
import type { ChatAgents, ChatPlayMode, RulesetId, ViewMode } from '../types'
import { RULESET_PRESETS } from '../lib/srd'
import { PresetVariablePickers } from './PresetVariablePickers'
import { resolvePresetChoices } from '../lib/marinaraPreset'
import { characterGreetingList, greetingPreview, greetingTitle } from '../lib/greetings'
import { castTagline } from '../lib/cardDisplay'
import { DEFAULT_CHAT_AGENTS } from '../lib/appSettings'
import { AgentsStep } from './AgentsStep'

type WizardStep = 'name' | 'preset' | 'variables' | 'cast' | 'lorebooks' | 'agents'

const STEPS: { id: WizardStep; title: string; body: string }[] = [
  { id: 'name', title: 'Name & Connection', body: 'Name the chat and choose which AI connection should answer.' },
  { id: 'preset', title: 'Preset and background', body: 'Pick a prompt preset and an optional opening scene.' },
  { id: 'variables', title: 'Preset variables', body: 'Choose values for the selected preset.' },
  { id: 'cast', title: 'Persona & Characters', body: 'Choose who you are and who joins the scene.' },
  { id: 'lorebooks', title: 'Lorebooks', body: 'Attach lorebooks or a lorebook set to this chat.' },
  { id: 'agents', title: 'Agents', body: 'Turn Illustrator and the other story agents on for this chat.' },
]

export function CreateChatModal() {
  const personas = useAppStore((s) => s.personas)
  const characters = useAppStore((s) => s.characters)
  const createChat = useAppStore((s) => s.createChat)
  const activePersonaId = useAppStore((s) => s.activePersonaId)
  const pending = useAppStore((s) => s.pendingNewChat)
  const lorebooks = useAppStore((s) => s.lorebooks)
  const lorebookSets = useAppStore((s) => s.lorebookSets)
  const connectors = useAppStore((s) => s.connectors)
  const presets = useAppStore((s) => s.chatPresets)
  const activeChatPresetId = useAppStore((s) => s.activeChatPresetId)

  const [phase, setPhase] = useState<'mode' | 'path' | 'quick' | 'advanced'>('mode')
  const [playMode, setPlayMode] = useState<ChatPlayMode>('roleplay')
  const [step, setStep] = useState(0)
  const [mode, setMode] = useState<ViewMode>('novel')
  const [title, setTitle] = useState(pending?.title ?? '')
  const [premise, setPremise] = useState('')
  const [personaId, setPersonaId] = useState(pending?.personaId ?? activePersonaId)
  const [characterIds, setCharacterIds] = useState<string[]>(pending?.characterIds?.length ? pending.characterIds : characters.filter((c) => c.inScene).map((c) => c.id))
  const [ruleset, setRuleset] = useState<RulesetId>('dnd-5.2.1')
  const [presetId, setPresetId] = useState(activeChatPresetId || presets[0]?.id || '')
  const preset = presets.find((item) => item.id === presetId) ?? presets[0]
  const [presetChoices, setPresetChoices] = useState<Record<string, string>>(preset ? resolvePresetChoices(preset, preset.defaultChoices) : {})
  const [webSearchEnabled, setWebSearchEnabled] = useState(false)
  const [greetingIndex, setGreetingIndex] = useState(0)
  const [lorebookIds, setLorebookIds] = useState<string[]>([])
  const [lorebookSetIds, setLorebookSetIds] = useState<string[]>([])
  const [connectorId, setConnectorId] = useState(connectors.find((item) => item.kind === 'text')?.id ?? '')
  const [agents, setAgents] = useState<ChatAgents>({ ...DEFAULT_CHAT_AGENTS })

  useEffect(() => {
    if (!pending) return
    if (pending.title) setTitle(pending.title)
    if (pending.personaId) setPersonaId(pending.personaId)
    if (pending.characterIds.length) setCharacterIds(pending.characterIds)
  }, [pending])

  const primary = characters.find((character) => characterIds.includes(character.id))
  const greetings = primary ? characterGreetingList(primary) : []

  const canCreate = characterIds.length > 0 || playMode === 'conversation'

  function finish() {
    createChat({
      title,
      mode,
      premise,
      personaId,
      characterIds,
      ruleset,
      playMode,
      chatPresetId: presetId,
      presetChoices,
      webSearchEnabled,
      greetingIndex,
      lorebookIds,
      lorebookSetIds,
      agents,
      textConnectorId: connectorId,
    })
    useAppStore.setState({ pendingNewChat: null })
  }

  if (phase === 'mode') {
    return (
      <div className="create-chat mode-dialog">
        <h2>Choose a chat mode</h2>
        <div className="mode-grid">
          {([
            ['conversation', 'Conversation', 'Conversational chatting with the characters via DMs or group chats.'],
            ['roleplay', 'Roleplay', 'Classic roleplay scenarios, supporting trackers for your adventures and various story-driving elements.'],
            ['game', 'Game', 'A cross between a Visual Novel and an RPG, with a Game Master hosting a game for you to play.'],
          ] as const).map(([id, label, body]) => (
            <button key={id} className={`mode-card ${playMode === id ? 'active' : ''}`} onClick={() => { setPlayMode(id); setPhase('path') }}>
              <b>{label}</b>
              <span className="small muted">{body}</span>
            </button>
          ))}
        </div>
      </div>
    )
  }

  if (phase === 'path') {
    return (
      <div className="create-chat">
        <h2>{playMode === 'conversation' ? 'Conversation' : playMode === 'game' ? 'Game' : 'Roleplay'}</h2>
        <p className="small muted">Quick start uses the current persona, selected cast, and default preset. Advanced setup walks through the Marinara-style steps.</p>
        <div className="toolbar">
          <button className="gold-btn" onClick={() => setPhase('quick')}>Quick start</button>
          <button className="chip" onClick={() => { setPhase('advanced'); setStep(0) }}>Advanced setup</button>
          <button className="ghost" onClick={() => setPhase('mode')}>Back</button>
        </div>
      </div>
    )
  }

  const greetingPicker = greetings.length > 0 && (
    <div className="field">
      Greeting
      <div className="pill-row">
        {greetings.map((text, index) => (
          <button key={index} className={`chip ${greetingIndex === index ? 'active' : ''}`} onClick={() => setGreetingIndex(index)}>
            {index + 1}. {greetingTitle(text, index)}
          </button>
        ))}
      </div>
      <p className="small muted">{greetingPreview(greetings[greetingIndex] ?? greetings[0] ?? '')}</p>
    </div>
  )

  if (phase === 'quick') {
    return (
      <div className="create-chat">
        <label className="field">Title<input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Name this story or chat" /></label>
        <CastPicker characters={characters} characterIds={characterIds} setCharacterIds={setCharacterIds} />
        {greetingPicker}
        <div className="toolbar">
          <button className="gold-btn" disabled={!canCreate} onClick={finish}>Start chat</button>
          <button className="ghost" onClick={() => setPhase('path')}>Back</button>
        </div>
      </div>
    )
  }

  const current = STEPS[step]
  return (
    <div className="create-chat wizard">
      <div className="wizard-steps">
        {STEPS.map((item, index) => (
          <button key={item.id} className={`chip ${index === step ? 'active' : ''}`} onClick={() => setStep(index)}>{index + 1}. {item.title}</button>
        ))}
      </div>
      <h2>{current.title}</h2>
      <p className="small muted">{current.body}</p>
      {current.id === 'name' && (
        <>
          <label className="field">Chat name<input value={title} onChange={(e) => setTitle(e.target.value)} /></label>
          <label className="field">AI connection
            <select value={connectorId} onChange={(e) => setConnectorId(e.target.value)}>
              {connectors.filter((item) => item.kind === 'text').map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
            </select>
          </label>
          <div className="pill-row">
            {([['novel', 'Novel'], ['visual', 'Visual Novel'], ['messenger', 'Messenger']] as const).map(([id, label]) => (
              <button key={id} className={`chip ${mode === id ? 'active' : ''}`} onClick={() => setMode(id)}>{label}</button>
            ))}
          </div>
        </>
      )}
      {current.id === 'preset' && (
        <>
          <label className="field">Preset
            <select value={presetId} onChange={(e) => {
              setPresetId(e.target.value)
              const next = presets.find((item) => item.id === e.target.value)
              setPresetChoices(next ? resolvePresetChoices(next, next.defaultChoices) : {})
            }}>
              {presets.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <label className="field">Opening scene / premise<textarea rows={4} value={premise} onChange={(e) => setPremise(e.target.value)} placeholder="Optional opening scene. If filled, it replaces the character greeting." /></label>
          <label className="field">Ruleset
            <select value={ruleset} onChange={(e) => setRuleset(e.target.value as RulesetId)}>
              {RULESET_PRESETS.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
        </>
      )}
      {current.id === 'variables' && <PresetVariablePickers preset={preset} values={presetChoices} onChange={setPresetChoices} />}
      {current.id === 'cast' && (
        <>
          <label className="field">Your Persona
            <select value={personaId} onChange={(e) => setPersonaId(e.target.value)}>
              {personas.map((persona) => <option key={persona.id} value={persona.id}>{persona.name}</option>)}
            </select>
          </label>
          <CastPicker characters={characters} characterIds={characterIds} setCharacterIds={setCharacterIds} />
          {greetingPicker}
        </>
      )}
      {current.id === 'lorebooks' && (
        <>
          {lorebooks.map((book) => (
            <label key={book.id} className="small" style={{ display: 'flex', gap: 8 }}>
              <input type="checkbox" checked={lorebookIds.includes(book.id)} onChange={(e) => setLorebookIds(e.target.checked ? [...lorebookIds, book.id] : lorebookIds.filter((id) => id !== book.id))} />
              {book.name} · {book.entries.length} entries
            </label>
          ))}
          <div className="section-label">Lorebook Sets</div>
          {lorebookSets.map((set) => (
            <label key={set.id} className="small" style={{ display: 'flex', gap: 8 }}>
              <input type="checkbox" checked={lorebookSetIds.includes(set.id)} onChange={(e) => setLorebookSetIds(e.target.checked ? [...lorebookSetIds, set.id] : lorebookSetIds.filter((id) => id !== set.id))} />
              {set.name}
            </label>
          ))}
        </>
      )}
      {current.id === 'agents' && <AgentsStep agents={agents} onChange={setAgents} />}
      <label className="small"><input type="checkbox" checked={webSearchEnabled} onChange={(e) => setWebSearchEnabled(e.target.checked)} /> Enable web search for this chat</label>
      <div className="toolbar">
        <button className="ghost" onClick={() => step === 0 ? setPhase('path') : setStep(step - 1)}>Back</button>
        {step < STEPS.length - 1
          ? <button className="gold-btn" onClick={() => setStep(step + 1)}>Next</button>
          : <button className="gold-btn" disabled={!canCreate} onClick={finish}>Create chat</button>}
      </div>
    </div>
  )
}

function CastPicker({
  characters, characterIds, setCharacterIds,
}: {
  characters: ReturnType<typeof useAppStore.getState>['characters']
  characterIds: string[]
  setCharacterIds: (ids: string[]) => void
}) {
  const sorted = useMemo(() => [...characters].sort((a, b) => a.name.localeCompare(b.name)), [characters])
  return (
    <>
      <div className="section-label">Cast / Characters</div>
      {sorted.map((character) => (
        <label key={character.id} className="small cast-pick">
          <input
            type="checkbox"
            checked={characterIds.includes(character.id)}
            onChange={(e) => setCharacterIds(e.target.checked ? [...characterIds, character.id] : characterIds.filter((id) => id !== character.id))}
          />
          <span>
            <b>{character.name}</b>
            <div className="small muted clamp-1">{castTagline(character)}</div>
          </span>
        </label>
      ))}
    </>
  )
}
