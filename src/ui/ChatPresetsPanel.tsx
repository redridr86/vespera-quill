import { useState } from 'react'
import { useAppStore } from '../store'
import { createChatPreset, exportChatPresetJson } from '../lib/chatPresets'
import { downloadJson } from '../lib/packs'
import type { ChatPreset, ChatPresetScope } from '../types'

export function ChatPresetsPanel() {
  const presets = useAppStore((s) => s.chatPresets)
  const activeId = useAppStore((s) => s.activeChatPresetId)
  const upsert = useAppStore((s) => s.upsertChatPreset)
  const remove = useAppStore((s) => s.deleteChatPreset)
  const apply = useAppStore((s) => s.applyChatPreset)
  const importJson = useAppStore((s) => s.importChatPresetJson)
  const powerUser = useAppStore((s) => s.powerUser)
  const worldId = useAppStore((s) => s.activeWorldId)
  const chatId = useAppStore((s) => s.activeChatId)
  const [selectedId, setSelectedId] = useState(activeId || presets[0]?.id || '')
  const selected = presets.find((preset) => preset.id === selectedId) ?? presets[0]

  function patch(next: Partial<ChatPreset>) {
    if (!selected) return
    upsert({ ...selected, ...next })
  }

  return (
    <div>
      <div className="toolbar">
        <button className="chip" onClick={() => { const preset = createChatPreset('New Chat Preset', powerUser); upsert(preset); setSelectedId(preset.id) }}>+ Preset</button>
        <label className="chip">Upload
          <input type="file" hidden accept=".json" onChange={async (e) => { const file = e.target.files?.[0]; if (file) importJson(await file.text()) }} />
        </label>
      </div>
      {presets.map((preset) => (
        <button key={preset.id} className={`list-card ${selected?.id === preset.id ? 'active' : ''}`} onClick={() => setSelectedId(preset.id)}>
          <div>
            <b>{preset.name}</b>
            <div className="small muted">{preset.scope} · {preset.sourceFormat}{preset.id === activeId ? ' · active' : ''}</div>
          </div>
        </button>
      ))}
      {selected && (
        <div className="widget" style={{ marginTop: 10 }}>
          <input className="search" value={selected.name} onChange={(e) => patch({ name: e.target.value })} />
          <label className="field">Scope
            <select value={selected.scope} onChange={(e) => patch({
              scope: e.target.value as ChatPresetScope,
              worldId: e.target.value === 'world' ? worldId : undefined,
              chatId: e.target.value === 'chat' ? chatId : undefined,
            })}>
              <option value="global">Global default</option>
              <option value="world">World override</option>
              <option value="chat">Chat override</option>
            </select>
          </label>
          <label className="field">Temperature<input type="number" step="0.05" value={selected.temperature} onChange={(e) => patch({ temperature: Number(e.target.value) })} /></label>
          <label className="field">Top-p<input type="number" step="0.05" value={selected.topP} onChange={(e) => patch({ topP: Number(e.target.value) })} /></label>
          <label className="field">Max tokens<input type="number" value={selected.maxTokens} onChange={(e) => patch({ maxTokens: Number(e.target.value) })} /></label>
          <label className="field">System prompt<textarea rows={3} value={selected.systemPrompt} onChange={(e) => patch({ systemPrompt: e.target.value })} /></label>
          <div className="section-label">Toggles</div>
          {Object.keys(selected.toggles).length === 0 && <div className="small muted">No imported toggles yet. Upload a SillyTavern or Marinara preset to preserve its switches.</div>}
          {Object.entries(selected.toggles).map(([key, value]) => (
            <label key={key} className="small" style={{ display: 'flex', gap: 8 }}>
              <input type="checkbox" checked={value} onChange={(e) => patch({ toggles: { ...selected.toggles, [key]: e.target.checked } })} />
              {key}
            </label>
          ))}
          <div className="section-label">Dropdowns</div>
          {Object.keys(selected.dropdowns).length === 0 && <div className="small muted">No imported dropdowns yet. Upload a preset JSON to preserve selectors.</div>}
          {Object.entries(selected.dropdowns).map(([key, value]) => (
            <label key={key} className="field">{key}
              <input value={value} onChange={(e) => patch({ dropdowns: { ...selected.dropdowns, [key]: e.target.value } })} />
            </label>
          ))}
          <div className="toolbar">
            <button className="gold-btn" onClick={() => apply(selected.id)}>Switch to this preset</button>
            <button className="chip" onClick={() => { const copy = { ...selected, id: crypto.randomUUID(), name: `${selected.name} copy` }; upsert(copy); setSelectedId(copy.id) }}>Duplicate</button>
            <button className="chip" onClick={() => downloadJson(`${selected.name}.json`, exportChatPresetJson(selected))}>Export</button>
            <button className="chip" onClick={() => remove(selected.id)}>Delete</button>
          </div>
        </div>
      )}
    </div>
  )
}
