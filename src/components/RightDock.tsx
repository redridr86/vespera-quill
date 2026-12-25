import { useState } from 'react'
import { useActiveWorld, useStudio } from '../store/studio'
import { formatMod } from '../lib/ids'
import type { ContentBoundary, GmStyleId, RulesetId } from '../types'

export function RightDock({ mobileOpen = false }: { mobileOpen?: boolean }) {
  const world = useActiveWorld()
  const layout = useStudio((s) => s.layout)
  const setRightTab = useStudio((s) => s.setRightTab)
  const selectedId = useStudio((s) => s.selectedCharacterId)
  const updateCharacter = useStudio((s) => s.updateCharacter)
  const roll = useStudio((s) => s.rollExpression)
  const nextTurn = useStudio((s) => s.nextTurn)
  const toggleOoc = useStudio((s) => s.toggleOoc)
  const applyDamage = useStudio((s) => s.applyDamage)
  const updateDials = useStudio((s) => s.updateDials)
  const power = useStudio((s) => s.power)
  const updatePower = useStudio((s) => s.updatePower)
  const autoDirector = useStudio((s) => s.autoDirector)
  const setAutoDirector = useStudio((s) => s.setAutoDirector)
  const cue = useStudio((s) => s.cueCharacter)
  const setGmStyle = useStudio((s) => s.setGmStyle)
  const setRuleset = useStudio((s) => s.setRuleset)
  const presets = useStudio((s) => s.presets)
  const savePreset = useStudio((s) => s.savePreset)
  const applyPreset = useStudio((s) => s.applyPreset)
  const exportPresets = useStudio((s) => s.exportPresets)
  const importPresets = useStudio((s) => s.importPresets)
  const addHomebrew = useStudio((s) => s.addHomebrew)
  const [expr, setExpr] = useState('1d20+5')
  const [powerOpen, setPowerOpen] = useState(false)
  const [hbName, setHbName] = useState('')
  const character = world.characters.find((c) => c.id === selectedId) ?? world.characters[0]!

  if (layout.rightCollapsed && !mobileOpen) return null

  return (
    <aside className={`dock right ${mobileOpen ? 'right-open' : ''}`}>
      <div className="dock-head"><span>Widget Dock</span></div>
      <div className="dock-tabs">
        {(['sheet', 'combat', 'director', 'dials'] as const).map((tab) => (
          <button key={tab} className={`chip ${layout.rightTab === tab ? 'active' : ''}`} onClick={() => setRightTab(tab)}>
            {tab === 'sheet' ? 'Sheet' : tab === 'combat' ? 'Combat' : tab === 'director' ? 'Director' : 'Dials'}
          </button>
        ))}
      </div>
      <div className="dock-body">
        {layout.rightTab === 'sheet' && (
          <>
            <div className="widget" style={{ marginBottom: 10 }}>
              <div className="meta">Character Sheet</div>
              <strong>{character.name}</strong>
              <div className="meta">Level {character.level} {character.species} {character.className}</div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8 }}>
                <span>HP {character.hp}/{character.maxHp}</span>
                <span>AC {character.ac}</span>
              </div>
              <div className="hp" style={{ marginTop: 6 }}><span style={{ width: `${(character.hp / character.maxHp) * 100}%` }} /></div>
              <div className="stat-grid" style={{ marginTop: 10 }}>
                {(['str', 'dex', 'con', 'int', 'wis', 'cha'] as const).map((key) => (
                  <label key={key} className="stat">
                    {key.toUpperCase()}
                    <input
                      type="number"
                      value={character.abilities[key]}
                      onChange={(e) => updateCharacter(character.id, { abilities: { ...character.abilities, [key]: Number(e.target.value) } })}
                      style={{ width: '100%', background: 'transparent', border: 'none', textAlign: 'center' }}
                    />
                    <b>{formatMod(character.abilities[key])}</b>
                  </label>
                ))}
              </div>
              <div className="grid-2" style={{ marginTop: 8 }}>
                <label className="field">HP<input type="number" value={character.hp} onChange={(e) => updateCharacter(character.id, { hp: Number(e.target.value) })} /></label>
                <label className="field">Temp HP<input type="number" value={character.tempHp} onChange={(e) => updateCharacter(character.id, { tempHp: Number(e.target.value) })} /></label>
                <label className="field">AC<input type="number" value={character.ac} onChange={(e) => updateCharacter(character.id, { ac: Number(e.target.value) })} /></label>
                <label className="field">Init<input type="number" value={character.initiativeBonus} onChange={(e) => updateCharacter(character.id, { initiativeBonus: Number(e.target.value) })} /></label>
              </div>
              {character.spellSlots.map((slot) => (
                <div key={slot.level} className="meta">Level {slot.level} slots: {slot.max - slot.used}/{slot.max}</div>
              ))}
              <div className="meta">Conditions: {character.conditions.join(', ') || 'none'}</div>
            </div>
            <div className="widget">
              <div className="meta">Inventory</div>
              {character.inventory.map((item) => (
                <div key={item.id} className="list-item">
                  <div>
                    <div>{item.name} ×{item.qty}</div>
                    <div className="meta">{item.notes}</div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {layout.rightTab === 'combat' && (
          <>
            <div className="widget" style={{ marginBottom: 10 }}>
              <div className="meta">Honest Dice Roller</div>
              <input className="search" value={expr} onChange={(e) => setExpr(e.target.value)} />
              <div className="pills">
                <button className="gold-btn" onClick={() => roll(expr, 'Manual roll')}>Roll</button>
                <button className="chip" onClick={() => roll('1d20 adv', 'Advantage')}>Adv</button>
                <button className="chip" onClick={() => roll('1d20 dis', 'Disadvantage')}>Dis</button>
                <button className="chip" onClick={() => roll(`1d20${character.initiativeBonus >= 0 ? '+' : ''}${character.initiativeBonus}`, 'Attack', world.combat.order.find((c) => c.isEnemy)?.ac)}>
                  Attack
                </button>
              </div>
            </div>
            {world.combat.active ? (
              <div className="widget" style={{ marginBottom: 10 }}>
                <div className="meta">Round {world.combat.round}</div>
                {world.combat.order.map((c) => (
                  <div key={c.id} className="list-item">
                    <div style={{ flex: 1 }}>
                      <div>{c.name}</div>
                      <div className="hp"><span style={{ width: `${(c.hp / c.maxHp) * 100}%`, background: c.isEnemy ? 'linear-gradient(90deg,#a33,#e07a6a)' : undefined }} /></div>
                      <div className="meta">HP {c.hp}/{c.maxHp} · AC {c.ac}</div>
                    </div>
                    {c.isEnemy ? <button className="chip" onClick={() => applyDamage(c.id, 5)}>-5</button> : null}
                  </div>
                ))}
                <div className="pills">
                  <button className="gold-btn" onClick={nextTurn}>Next turn</button>
                  <button className={`chip ${world.combat.oocWhisper ? 'active' : ''}`} onClick={toggleOoc}>OOC Whisper</button>
                </div>
              </div>
            ) : <div className="meta">Start Combat from the top bar to track initiative.</div>}
          </>
        )}

        {layout.rightTab === 'director' && (
          <div className="widget">
            <label className="list-item">
              <input type="checkbox" checked={autoDirector} onChange={(e) => setAutoDirector(e.target.checked)} />
              Auto-Director
            </label>
            <div className="meta">Tap a character to cue who speaks or acts next.</div>
            {world.characters.filter((c) => c.activeInScene).map((c) => (
              <button key={c.id} className="list-item" onClick={() => cue(c.id)}>
                <div>
                  <div>{c.name}</div>
                  <div className="meta">{c.title}</div>
                </div>
              </button>
            ))}
            <label className="field">GM Style
              <select value={world.gmStyle} onChange={(e) => setGmStyle(e.target.value as GmStyleId)}>
                <option value="cinematic">Cinematic Storyteller</option>
                <option value="gritty">Gritty Tactician</option>
                <option value="classic">Classic Tabletop Referee</option>
                <option value="whimsical">Whimsical Bard</option>
              </select>
            </label>
            <label className="field">Ruleset
              <select value={world.ruleset} onChange={(e) => setRuleset(e.target.value as RulesetId)}>
                <option value="story-light">Story-Light</option>
                <option value="dnd-5.2.1">D&D 5.2.1</option>
                <option value="custom">Custom</option>
              </select>
            </label>
          </div>
        )}

        {layout.rightTab === 'dials' && (
          <>
            <div className="widget" style={{ marginBottom: 10 }}>
              {([
                ['pacing', 'Pacing'],
                ['proseRichness', 'Prose Richness'],
                ['gmStrictness', 'GM Strictness'],
                ['drama', 'Drama / Intensity'],
                ['replyLength', 'Reply Length'],
                ['narrationVsDialogue', 'Narration vs Dialogue'],
              ] as const).map(([key, label]) => (
                <label key={key} className="field">{label} · {world.dials[key]}
                  <input className="slider" type="range" min={0} max={100} value={world.dials[key]} onChange={(e) => updateDials({ [key]: Number(e.target.value) })} />
                </label>
              ))}
              <label className="field">Content Boundary
                <select value={world.dials.contentBoundary} onChange={(e) => updateDials({ contentBoundary: e.target.value as ContentBoundary })}>
                  <option value="safe">Safe</option>
                  <option value="standard">Standard</option>
                  <option value="mature">Mature</option>
                  <option value="unfiltered">Unfiltered</option>
                </select>
              </label>
            </div>
            <button className="ghost" onClick={() => setPowerOpen((v) => !v)}>{powerOpen ? 'Hide' : 'Show'} Power-User Drawer</button>
            {powerOpen ? (
              <div className="widget" style={{ marginTop: 8 }}>
                <label className="field">Temperature<input type="number" step="0.05" value={power.temperature} onChange={(e) => updatePower({ temperature: Number(e.target.value) })} /></label>
                <label className="field">Top-p<input type="number" step="0.05" value={power.topP} onChange={(e) => updatePower({ topP: Number(e.target.value) })} /></label>
                <label className="field">Max tokens<input type="number" value={power.maxTokens} onChange={(e) => updatePower({ maxTokens: Number(e.target.value) })} /></label>
                <label className="field">Context budget<input type="number" value={power.contextBudget} onChange={(e) => updatePower({ contextBudget: Number(e.target.value) })} /></label>
                <label className="field">System prompt override<textarea value={power.systemPromptOverride} onChange={(e) => updatePower({ systemPromptOverride: e.target.value })} /></label>
              </div>
            ) : null}
            <div className="widget" style={{ marginTop: 10 }}>
              <div className="meta">Layout Presets</div>
              <div className="pills">
                <button className="chip" onClick={() => savePreset(`Preset ${presets.length + 1}`)}>Save</button>
                <button className="chip" onClick={() => {
                  const blob = new Blob([JSON.stringify(exportPresets(), null, 2)], { type: 'application/json' })
                  const url = URL.createObjectURL(blob)
                  const a = document.createElement('a')
                  a.href = url
                  a.download = 'vespera-layout-presets.json'
                  a.click()
                }}>Export</button>
                <label className="chip">Import
                  <input type="file" hidden accept="application/json" onChange={async (e) => {
                    const file = e.target.files?.[0]
                    if (!file) return
                    importPresets(JSON.parse(await file.text()))
                  }} />
                </label>
              </div>
              {presets.map((p) => (
                <button key={p.id} className="list-item" onClick={() => applyPreset(p.id)}>{p.name}</button>
              ))}
            </div>
            <div className="widget" style={{ marginTop: 10 }}>
              <div className="meta">Homebrew Creator</div>
              <input className="search" placeholder="Custom species, class, spell, item, or monster" value={hbName} onChange={(e) => setHbName(e.target.value)} />
              <button className="gold-btn" style={{ marginTop: 8 }} onClick={() => {
                if (!hbName.trim()) return
                addHomebrew({ kind: 'item', name: hbName.trim(), summary: 'Custom homebrew', body: hbName.trim() })
                setHbName('')
              }}>Save to world</button>
              {world.homebrew.map((h) => <div key={h.id} className="meta">{h.kind}: {h.name}</div>)}
            </div>
          </>
        )}
      </div>
    </aside>
  )
}
