import { useState } from 'react'
import { useAppStore } from '../store'
import type { RulesetId, ViewMode } from '../types'
import { RULESET_PRESETS } from '../lib/srd'
import { PresetVariablePickers } from './PresetVariablePickers'
import type { ChatPlayMode } from '../types'
import { resolvePresetChoices } from '../lib/marinaraPreset'

export function CreateChatModal() {
  const personas = useAppStore((s) => s.personas)
  const characters = useAppStore((s) => s.characters)
  const createChat = useAppStore((s) => s.createChat)
  const activePersonaId = useAppStore((s) => s.activePersonaId)
  const [mode, setMode] = useState<ViewMode>('novel')
  const [title, setTitle] = useState('')
  const [premise, setPremise] = useState('')
  const [personaId, setPersonaId] = useState(activePersonaId)
  const [characterIds, setCharacterIds] = useState<string[]>(characters.filter((c) => c.inScene).map((c) => c.id))
  const [ruleset, setRuleset] = useState<RulesetId>('dnd-5.2.1')
  const presets = useAppStore((s) => s.chatPresets)
  const activeChatPresetId = useAppStore((s) => s.activeChatPresetId)
  const [playMode, setPlayMode] = useState<ChatPlayMode>('roleplay')
  const [presetId, setPresetId] = useState(activeChatPresetId || presets[0]?.id || '')
  const preset = presets.find((item) => item.id === presetId) ?? presets[0]
  const [presetChoices, setPresetChoices] = useState<Record<string, string>>(preset ? resolvePresetChoices(preset, preset.defaultChoices) : {})
  const [webSearchEnabled, setWebSearchEnabled] = useState(false)

  return (
    <div className="create-chat">
      <div className="section-label">Mode</div>
      <div className="pill-row">
        {([
          ['novel', 'Novel'],
          ['visual', 'Visual Novel'],
          ['messenger', 'Messenger'],
        ] as const).map(([id, label]) => (
          <button key={id} className={`chip ${mode === id ? 'active' : ''}`} onClick={() => setMode(id)}>{label}</button>
        ))}
      </div>
      <label className="field">Title<input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Name this story or chat" /></label>
      <label className="field">Opening scene / premise<textarea rows={4} value={premise} onChange={(e) => setPremise(e.target.value)} placeholder="Optional opening scene" /></label>
      <label className="field">Your Persona
        <select value={personaId} onChange={(e) => setPersonaId(e.target.value)}>
          {personas.map((persona) => <option key={persona.id} value={persona.id}>{persona.name}</option>)}
        </select>
      </label>
      <div className="section-label">Cast / Characters</div>
      {characters.map((character) => (
        <label key={character.id} className="small" style={{ display: 'flex', gap: 8, marginBottom: 6 }}>
          <input
            type="checkbox"
            checked={characterIds.includes(character.id)}
            onChange={(e) => setCharacterIds(e.target.checked ? [...characterIds, character.id] : characterIds.filter((id) => id !== character.id))}
          />
          {character.name} · {character.title}
        </label>
      ))}
      <div className="section-label">Chat mode</div>
      <div className="pill-row">
        {([['roleplay', 'Roleplay Mode'], ['conversation', 'Conversation Mode'], ['game', 'Game Mode']] as const).map(([id, label]) => (
          <button key={id} className={`chip ${playMode === id ? 'active' : ''}`} onClick={() => setPlayMode(id)}>{label}</button>
        ))}
      </div>
      <label className="field">Preset
        <select value={presetId} onChange={(e) => {
          setPresetId(e.target.value)
          const next = presets.find((item) => item.id === e.target.value)
          setPresetChoices(next ? resolvePresetChoices(next, next.defaultChoices) : {})
        }}>
          {presets.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>
      <PresetVariablePickers preset={preset} values={presetChoices} onChange={setPresetChoices} />
      <label className="small"><input type="checkbox" checked={webSearchEnabled} onChange={(e) => setWebSearchEnabled(e.target.checked)} /> Enable web search for this chat</label>
      <label className="field">Ruleset
        <select value={ruleset} onChange={(e) => setRuleset(e.target.value as RulesetId)}>
          {RULESET_PRESETS.map((preset) => <option key={preset.id} value={preset.id}>{preset.name}</option>)}
        </select>
      </label>
      <p className="small muted">Creating the chat copies each character and persona starting 5e sheet and Tracker Custom Fields into this session.</p>
      <button className="gold-btn" onClick={() => createChat({ title, mode, premise, personaId, characterIds, ruleset, playMode, chatPresetId: presetId, presetChoices, webSearchEnabled })}>Create chat</button>
    </div>
  )
}
