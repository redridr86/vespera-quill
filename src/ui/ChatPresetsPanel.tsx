import { useMemo, useState } from 'react'
import { useAppStore } from '../store'
import { createChatPreset, exportChatPresetJson } from '../lib/chatPresets'
import { downloadJson } from '../lib/packs'
import { tokenCount } from '../lib/cardEditor'
import {
  createBlankChoice,
  createBlankGroup,
  createBlankSection,
  enabledStaticTokenCount,
  orderedSections,
} from '../lib/marinaraPreset'
import type { ChatPreset, ChatPresetScope, PresetChoiceBlock, PresetSection, WrapFormat } from '../types'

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
  const [openSection, setOpenSection] = useState<string | null>(null)
  const [openVar, setOpenVar] = useState<string | null>(null)
  const [groupsOpen, setGroupsOpen] = useState(false)
  const selected = presets.find((preset) => preset.id === selectedId) ?? presets[0]
  const sections = selected ? orderedSections(selected) : []
  const groups = selected?.groups ?? []
  const variables = selected?.choiceBlocks ?? []
  const staticTokens = useMemo(() => selected ? enabledStaticTokenCount(selected) : 0, [selected])

  function patch(next: Partial<ChatPreset>) {
    if (!selected) return
    upsert({ ...selected, ...next })
  }

  function moveSection(id: string, direction: -1 | 1) {
    if (!selected) return
    const order = [...(selected.sectionOrder ?? sections.map((section) => section.id))]
    const index = order.indexOf(id)
    const swap = index + direction
    if (index < 0 || swap < 0 || swap >= order.length) return
    ;[order[index], order[swap]] = [order[swap], order[index]]
    patch({ sectionOrder: order })
  }

  return (
    <div className="preset-editor">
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
        <div className="widget preset-sheet">
          <div className="section-label">Overview</div>
          <div className="grid-2">
            <label className="field">Name<input value={selected.name} onChange={(e) => patch({ name: e.target.value })} /></label>
            <label className="field">Author<input value={selected.author ?? ''} onChange={(e) => patch({ author: e.target.value })} /></label>
          </div>
          <label className="field">Description<textarea rows={3} value={selected.description ?? ''} onChange={(e) => patch({ description: e.target.value })} /></label>
          <div className="grid-2">
            <label className="field">Picture
              <input value={selected.imagePath ?? ''} placeholder="Avatar / thumbnail path" onChange={(e) => patch({ imagePath: e.target.value || null })} />
            </label>
            <div className="field">Wrap Format
              <div className="pill-row">
                {([['xml', '</> XML'], ['markdown', '# MARKDOWN'], ['none', 'T NONE']] as Array<[WrapFormat, string]>).map(([id, label]) => (
                  <button key={id} className={`chip ${ (selected.wrapFormat ?? 'xml') === id ? 'active' : ''}`} onClick={() => patch({ wrapFormat: id })}>{label}</button>
                ))}
              </div>
              <span className="small muted">Sections wrapped in &lt;xml_tags&gt;. Groups become parent tags.</span>
            </div>
          </div>
          <div className="preset-count-tiles">
            <div className="widget"><b>{sections.length}</b><div className="small muted">Sections</div></div>
            <div className="widget"><b>{groups.length}</b><div className="small muted">Groups</div></div>
          </div>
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

          <div className="section-label">Parameters</div>
          <label className="small"><input type="checkbox" checked={Boolean(selected.overrideGeneration)} onChange={(e) => patch({ overrideGeneration: e.target.checked })} /> Override generation settings for this preset</label>
          <p className="small muted">Leave generation settings to each model/chat when unset.</p>
          {selected.overrideGeneration && (
            <div className="grid-2">
              <label className="field">Temperature<input type="number" step="0.05" value={selected.temperature} onChange={(e) => patch({ temperature: Number(e.target.value) })} /></label>
              <label className="field">Top-p<input type="number" step="0.05" value={selected.topP} onChange={(e) => patch({ topP: Number(e.target.value) })} /></label>
              <label className="field">Max tokens<input type="number" value={selected.maxTokens} onChange={(e) => patch({ maxTokens: Number(e.target.value) })} /></label>
              <label className="field">Context budget<input type="number" value={selected.contextBudget} onChange={(e) => patch({ contextBudget: Number(e.target.value) })} /></label>
            </div>
          )}

          <div className="toolbar" style={{ justifyContent: 'space-between', marginTop: 12 }}>
            <div className="section-label">Sections ({sections.length})</div>
            <span className="small muted">Enabled static preset: ~{staticTokens} tokens</span>
          </div>
          <div className="toolbar">
            <button className="chip" onClick={() => {
              const section = createBlankSection(selected.id, sections.length)
              patch({ sections: [...(selected.sections ?? []), section], sectionOrder: [...(selected.sectionOrder ?? []), section.id] })
            }}>+ Add Section</button>
            <button className="chip" onClick={() => setGroupsOpen((value) => !value)}>Groups ({groups.length})</button>
          </div>
          {groupsOpen && (
            <div className="widget">
              {groups.map((group) => (
                <div key={group.id} className="toolbar">
                  <input className="search" value={group.name} onChange={(e) => patch({ groups: groups.map((item) => item.id === group.id ? { ...item, name: e.target.value } : item) })} />
                  <label className="small"><input type="checkbox" checked={group.enabled} onChange={(e) => patch({ groups: groups.map((item) => item.id === group.id ? { ...item, enabled: e.target.checked } : item) })} /> Enabled</label>
                </div>
              ))}
              <button className="chip" onClick={() => {
                const group = createBlankGroup(selected.id, groups.length)
                patch({ groups: [...groups, group], groupOrder: [...(selected.groupOrder ?? []), group.id] })
              }}>+ Add Group</button>
            </div>
          )}
          {sections.map((section) => (
            <SectionRow
              key={section.id}
              section={section}
              groups={groups}
              open={openSection === section.id}
              onToggle={() => setOpenSection(openSection === section.id ? null : section.id)}
              onMove={(direction) => moveSection(section.id, direction)}
              onChange={(next) => patch({ sections: (selected.sections ?? []).map((item) => item.id === section.id ? next : item) })}
              onDuplicate={() => {
                const copy = { ...section, id: crypto.randomUUID(), name: `${section.name} copy` }
                patch({ sections: [...(selected.sections ?? []), copy], sectionOrder: [...(selected.sectionOrder ?? []), copy.id] })
              }}
              onDelete={() => patch({
                sections: (selected.sections ?? []).filter((item) => item.id !== section.id),
                sectionOrder: (selected.sectionOrder ?? []).filter((id) => id !== section.id),
              })}
            />
          ))}

          <div className="toolbar" style={{ justifyContent: 'space-between', marginTop: 12 }}>
            <div className="section-label">Preset Variables ({variables.length})</div>
            <button className="chip" onClick={() => patch({ choiceBlocks: [...variables, createBlankChoice(selected.id, variables.length)] })}>+ Add Variable</button>
          </div>
          <p className="small muted">Define variables that users select when assigning this preset to a chat. Use {'{{variable_name}}'} in any section to insert the selected value.</p>
          {variables.map((block) => (
            <VariableRow
              key={block.id}
              block={block}
              open={openVar === block.id}
              onToggle={() => setOpenVar(openVar === block.id ? null : block.id)}
              onChange={(next) => patch({ choiceBlocks: variables.map((item) => item.id === block.id ? next : item) })}
              onDelete={() => patch({ choiceBlocks: variables.filter((item) => item.id !== block.id) })}
            />
          ))}

          <div className="section-label">Prompts</div>
          <PromptBox label="Conversation Mode" value={selected.conversationPrompt ?? ''} onChange={(conversationPrompt) => patch({ conversationPrompt })} />
          <div className="widget"><b>Roleplay Mode</b><p className="small muted">Uses the assembled prompt from Sections.</p></div>
          <PromptBox label="Game Mode" value={selected.gamePrompt ?? ''} onChange={(gamePrompt) => patch({ gamePrompt })} />
          <label className="small"><input type="checkbox" checked={Boolean(selected.gameStorySettings)} onChange={(e) => patch({ gameStorySettings: e.target.checked ? 'Bring story settings to games that use this preset' : '' })} /> Bring story settings to games that use this preset</label>

          <div className="toolbar" style={{ marginTop: 12 }}>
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

function PromptBox({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const [preview, setPreview] = useState(false)
  return (
    <div className="story-field">
      <div className="toolbar" style={{ justifyContent: 'space-between' }}>
        <b>{label}</b>
        <button className="icon-btn" onClick={() => setPreview((v) => !v)}>👁</button>
      </div>
      {preview ? <div className="greeting-preview">{value}</div> : <textarea rows={5} value={value} onChange={(e) => onChange(e.target.value)} />}
      <div className="small muted" style={{ textAlign: 'right' }}>~{tokenCount(value)} tokens</div>
    </div>
  )
}

function SectionRow({
  section, groups, open, onToggle, onMove, onChange, onDuplicate, onDelete,
}: {
  section: PresetSection
  groups: ChatPreset['groups']
  open: boolean
  onToggle: () => void
  onMove: (direction: -1 | 1) => void
  onChange: (section: PresetSection) => void
  onDuplicate: () => void
  onDelete: () => void
}) {
  const group = groups?.find((item) => item.id === section.groupId)
  return (
    <div className="preset-section-row" draggable onDragStart={(e) => e.dataTransfer.setData('text/plain', section.id)}>
      <div className="toolbar" style={{ justifyContent: 'space-between' }}>
        <div className="toolbar">
          <span title="Drag">⋮⋮</span>
          <button className="icon-btn" onClick={() => onMove(-1)}>↑</button>
          <button className="icon-btn" onClick={() => onMove(1)}>↓</button>
          <button className="icon-btn" onClick={onToggle}>{open ? '˅' : '>'}</button>
          <b>{section.name}</b>
          {section.isMarker && <span className="status-pill">MARKER</span>}
          {group && <span className="status-pill">{group.name}</span>}
          <span className="small muted">{section.role}</span>
          <span className="small muted">{section.isMarker ? 'Dynamic' : `~${tokenCount(section.content)} tokens`}</span>
        </div>
        <div className="toolbar">
          <button className="icon-btn" title="Duplicate" onClick={onDuplicate}>⧉</button>
          <button className="icon-btn" title="Enable" onClick={() => onChange({ ...section, enabled: !section.enabled })}>{section.enabled ? '👁' : '🚫'}</button>
          <button className="icon-btn" title="Delete" onClick={onDelete}>🗑</button>
        </div>
      </div>
      {open && (
        <div className="widget">
          <label className="field">Name<input value={section.name} onChange={(e) => onChange({ ...section, name: e.target.value })} /></label>
          <label className="field">Role
            <select value={section.role} onChange={(e) => onChange({ ...section, role: e.target.value })}>
              <option value="system">system</option>
              <option value="user">user</option>
              <option value="assistant">assistant</option>
            </select>
          </label>
          <label className="field">Content<textarea rows={5} value={section.content} onChange={(e) => onChange({ ...section, content: e.target.value })} /></label>
          <label className="field">Group
            <select value={section.groupId ?? ''} onChange={(e) => onChange({ ...section, groupId: e.target.value || null })}>
              <option value="">None</option>
              {(groups ?? []).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <label className="small"><input type="checkbox" checked={section.isMarker} onChange={(e) => onChange({ ...section, isMarker: e.target.checked })} /> Marker</label>
          <label className="field">Injection position<input value={section.injectionPosition} onChange={(e) => onChange({ ...section, injectionPosition: e.target.value })} /></label>
          <div className="grid-2">
            <label className="field">Depth<input type="number" value={section.injectionDepth} onChange={(e) => onChange({ ...section, injectionDepth: Number(e.target.value) })} /></label>
            <label className="field">Order<input type="number" value={section.injectionOrder} onChange={(e) => onChange({ ...section, injectionOrder: Number(e.target.value) })} /></label>
          </div>
          <label className="small"><input type="checkbox" checked={section.wrapInXml} onChange={(e) => onChange({ ...section, wrapInXml: e.target.checked })} /> Wrap in XML</label>
          <label className="field">XML tag<input value={section.xmlTagName} onChange={(e) => onChange({ ...section, xmlTagName: e.target.value })} /></label>
          <label className="small"><input type="checkbox" checked={section.skipWrap} onChange={(e) => onChange({ ...section, skipWrap: e.target.checked })} /> Skip wrap</label>
        </div>
      )}
    </div>
  )
}

function VariableRow({
  block, open, onToggle, onChange, onDelete,
}: {
  block: PresetChoiceBlock
  open: boolean
  onToggle: () => void
  onChange: (block: PresetChoiceBlock) => void
  onDelete: () => void
}) {
  return (
    <div className="preset-section-row">
      <div className="toolbar" style={{ justifyContent: 'space-between' }}>
        <button className="ghost" onClick={onToggle}><b># {block.variableName}</b></button>
        <div className="toolbar">
          <span className="status-pill">{block.options.length} options</span>
          <code>{`{{${block.variableName}}}`}</code>
          <button className="icon-btn" onClick={onDelete}>🗑</button>
        </div>
      </div>
      {open && (
        <div className="widget">
          <label className="field">Variable name<input value={block.variableName} onChange={(e) => onChange({ ...block, variableName: e.target.value })} /></label>
          <label className="field">Question<input value={block.question} onChange={(e) => onChange({ ...block, question: e.target.value })} /></label>
          <label className="field">Display mode
            <select value={block.displayMode} onChange={(e) => onChange({ ...block, displayMode: e.target.value })}>
              <option value="buttons">buttons</option>
              <option value="dropdown">dropdown</option>
              <option value="listbox">listbox</option>
              {!['buttons', 'dropdown', 'listbox'].includes(block.displayMode) && <option value={block.displayMode}>{block.displayMode}</option>}
            </select>
          </label>
          <label className="small"><input type="checkbox" checked={block.multiSelect} onChange={(e) => onChange({ ...block, multiSelect: e.target.checked })} /> Multi-select</label>
          <label className="field">Separator<input value={block.separator} onChange={(e) => onChange({ ...block, separator: e.target.value })} /></label>
          <label className="small"><input type="checkbox" checked={block.randomPick} onChange={(e) => onChange({ ...block, randomPick: e.target.checked })} /> Random pick</label>
          {block.options.map((option) => (
            <div key={option.id} className="grid-2">
              <input className="search" value={option.label} onChange={(e) => onChange({ ...block, options: block.options.map((item) => item.id === option.id ? { ...item, label: e.target.value } : item) })} />
              <input className="search" value={option.value} onChange={(e) => onChange({ ...block, options: block.options.map((item) => item.id === option.id ? { ...item, value: e.target.value } : item) })} />
            </div>
          ))}
          <button className="chip" onClick={() => onChange({ ...block, options: [...block.options, { id: crypto.randomUUID(), label: 'New option', value: 'New option' }] })}>+ Option</button>
        </div>
      )}
    </div>
  )
}
