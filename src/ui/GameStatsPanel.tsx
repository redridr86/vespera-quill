import { useMemo, useState } from 'react'
import type { GameStats, Persona, Character, SheetRulesetId } from '../types'
import { detectTreeFromDescription, ensureGameStats, initialsFor, RPG_TRAITS, RPG_TREES } from '../lib/gameStats'
import { createBlankSheet, sheetFromCharacter, sheetFromPersona } from '../lib/sheets'
import { useAppStore } from '../store'
import { FiveESheetEditor } from './FiveESheet'
import { ZoomableImage } from './Lightbox'

export function GameStatsPanel({
  kind,
  owner,
  onChange,
}: {
  kind: 'character' | 'persona'
  owner: Character | Persona
  onChange: (stats: GameStats) => void
}) {
  const stats = ensureGameStats(owner.gameStats)
  const saveStartingSheet = useAppStore((s) => s.saveStartingSheet)
  const [step, setStep] = useState(0)
  const [editingSheet, setEditingSheet] = useState<SheetRulesetId | null>(null)
  const detected = detectTreeFromDescription(`${owner.description} ${'appearance' in owner ? owner.appearance : ''} ${owner.name}`)
  const detectedName = RPG_TREES.find((tree) => tree.id === detected)?.name ?? 'Blade'

  function patch(next: Partial<GameStats>) {
    onChange({ ...stats, ...next })
  }

  const steps = ['Tree', 'Strong in', 'Weak in', 'Review']

  return (
    <div className="game-stats">
      <div className="game-stats-head">
        <div>
          <b>Game stats</b>
          <span className={`status-pill ${stats.enabled ? 'on' : ''}`}>{stats.enabled ? 'On' : 'Off'}</span>
        </div>
      </div>
      <div className="widget toggle-row">
        <div>
          <b>Enable Roleplay Stats</b>
          <div className="small muted">Stats will be injected into the prompt and tracked by the Character Tracker agent.</div>
        </div>
        <button className={`switch ${stats.enabled ? 'on' : ''}`} onClick={() => patch({ enabled: !stats.enabled })} aria-pressed={stats.enabled}>
          <span />
        </button>
      </div>

      <div className="grid-2">
        <div className="widget">
          <b>Game Mode Icon</b>
          <div className="small muted">The picture on this token in Game Mode fights. A token with no picture shows the initials.</div>
          <div className="token-row">
            <div className="token-preview">
              {stats.iconMode === 'custom' && stats.customIcon ? <ZoomableImage src={stats.customIcon} alt="" title={owner.name} /> : stats.iconMode === 'initials' ? initialsFor(owner.name) : (owner.portrait ? <ZoomableImage src={owner.portrait} alt="" title={owner.name} /> : initialsFor(owner.name))}
            </div>
            <div className="pill-row">
              {(['avatar', 'custom', 'initials'] as const).map((mode) => (
                <button key={mode} className={`chip ${stats.iconMode === mode ? 'active' : ''}`} onClick={() => patch({ iconMode: mode })}>
                  {mode === 'avatar' ? 'Avatar' : mode === 'custom' ? 'Custom image' : 'Initials'}
                </button>
              ))}
            </div>
          </div>
          {stats.iconMode === 'custom' && (
            <label className="field">Custom token
              <input type="file" accept="image/*" onChange={(e) => {
                const file = e.target.files?.[0]
                if (!file) return
                const reader = new FileReader()
                reader.onload = () => patch({ customIcon: String(reader.result ?? '') })
                reader.readAsDataURL(file)
              }} />
            </label>
          )}
        </div>
        <div className="widget">
          <div className="toolbar" style={{ justifyContent: 'space-between' }}>
            <b>Tracker Custom Fields</b>
            <button className="chip" onClick={() => patch({ trackerFields: [...stats.trackerFields, { id: crypto.randomUUID(), key: 'Field', value: '' }] })}>+ Add</button>
          </div>
          <div className="small muted">Define text fields and starting values to copy into each new Roleplay chat. Once copied, that chat owns its values.</div>
          {stats.trackerFields.length === 0 && <div className="empty-note">No character-specific Tracker fields yet.</div>}
          {stats.trackerFields.map((field) => (
            <div key={field.id} className="grid-2" style={{ marginTop: 8 }}>
              <input className="search" value={field.key} onChange={(e) => patch({ trackerFields: stats.trackerFields.map((item) => item.id === field.id ? { ...item, key: e.target.value } : item) })} />
              <input className="search" value={field.value} onChange={(e) => patch({ trackerFields: stats.trackerFields.map((item) => item.id === field.id ? { ...item, value: e.target.value } : item) })} />
            </div>
          ))}
        </div>
      </div>

      <div className="grid-2">
        <div className="widget">
          <div className="small" style={{ color: 'var(--violet-2)' }}>MRPG · for games on MRPG classes</div>
          <div className="wizard-tabs">
            {steps.map((label, index) => (
              <button key={label} className={`wizard-tab ${step === index ? 'active' : ''}`} onClick={() => setStep(index)}>
                {label}
                <span>{index === 0 ? (stats.tree === 'auto' ? 'Auto' : RPG_TREES.find((t) => t.id === stats.tree)?.name) : index === 1 ? (stats.strongIn.join(', ') || 'None') : index === 2 ? (stats.weakIn.join(', ') || 'None') : ''}</span>
              </button>
            ))}
          </div>
          {step === 0 && (
            <>
              <b>Which tree do they start in?</b>
              <div className="small muted">Their first class and their place in the line. Auto reads it from the Description.</div>
              <button className={`tree-card auto ${stats.tree === 'auto' ? 'active' : ''}`} onClick={() => patch({ tree: 'auto' })}>
                <div><b>Auto</b><div className="small muted">reads {detectedName} from the Description</div></div>
                {stats.tree === 'auto' && <span>✓</span>}
              </button>
              <div className="tree-grid">
                {RPG_TREES.map((tree) => (
                  <button key={tree.id} className={`tree-card ${stats.tree === tree.id ? 'active' : ''}`} onClick={() => patch({ tree: tree.id })}>
                    <b>{tree.name}</b>
                    <div className="small muted">{tree.blurb}</div>
                  </button>
                ))}
              </div>
            </>
          )}
          {step === 1 && <TraitPicker title="What are they strong in?" selected={stats.strongIn} onChange={(strongIn) => patch({ strongIn })} />}
          {step === 2 && <TraitPicker title="What are they weak in?" selected={stats.weakIn} onChange={(weakIn) => patch({ weakIn })} />}
          {step === 3 && (
            <div className="widget" style={{ marginTop: 10 }}>
              <b>Review</b>
              <div className="small">Tree: {stats.tree === 'auto' ? `Auto (${detectedName})` : RPG_TREES.find((t) => t.id === stats.tree)?.name}</div>
              <div className="small">Strong in: {stats.strongIn.join(', ') || 'None'}</div>
              <div className="small">Weak in: {stats.weakIn.join(', ') || 'None'}</div>
            </div>
          )}
          <div className="toolbar" style={{ justifyContent: 'space-between', marginTop: 12 }}>
            <button className="ghost" disabled={step === 0} onClick={() => setStep((value) => Math.max(0, value - 1))}>‹ Back</button>
            <span className="small muted">Step {step + 1} of 4</span>
            <button className="violet-btn" onClick={() => setStep((value) => Math.min(3, value + 1))}>{step === 3 ? 'Saved' : 'Next ›'}</button>
          </div>
        </div>

        <div className="widget">
          <b>Ruleset sheets</b>
          <div className="small muted">Starting builds for Game Mode rulesets. A new game copies the sheet for its ruleset, and changes made in a game never come back here.</div>
          {(['dnd-5.2.1', 'dnd-5.1'] as const).map((ruleset) => {
            const sheet = stats.startingSheets[ruleset]
            return (
              <div key={ruleset} className="sheet-row">
                <span>{ruleset === 'dnd-5.2.1' ? '5e (SRD 5.2.1)' : '5e (SRD 5.1)'}</span>
                <div className="toolbar">
                  <span className="small muted">{sheet ? 'Starting sheet ready' : 'No sheet'}</span>
                  <button className="chip" onClick={() => {
                    const created = sheet ?? (kind === 'character' ? sheetFromCharacter(owner as Character, ruleset) : sheetFromPersona(owner as Persona, ruleset))
                    saveStartingSheet(kind, owner.id, ruleset, created)
                    setEditingSheet(ruleset)
                  }}>{sheet ? 'Edit' : 'Create'}</button>
                  {sheet && <button className="chip" onClick={() => {
                    const copy = { ...sheet, id: crypto.randomUUID(), name: `${sheet.name} copy` }
                    saveStartingSheet(kind, owner.id, ruleset, copy)
                  }}>Duplicate</button>}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {editingSheet && (
        <div className="widget" style={{ marginTop: 12 }}>
          <div className="toolbar" style={{ justifyContent: 'space-between' }}>
            <b>Starting {editingSheet === 'dnd-5.2.1' ? 'SRD 5.2.1' : 'SRD 5.1'} sheet</b>
            <button className="chip" onClick={() => setEditingSheet(null)}>Close</button>
          </div>
          <FiveESheetEditor
            sheet={stats.startingSheets[editingSheet] ?? createBlankSheet({ ownerId: owner.id, ownerKind: kind, name: owner.name, ruleset: editingSheet })}
            onChange={(sheet) => saveStartingSheet(kind, owner.id, editingSheet, sheet)}
          />
        </div>
      )}
    </div>
  )
}

function TraitPicker({ title, selected, onChange }: { title: string; selected: string[]; onChange: (value: string[]) => void }) {
  const options = useMemo(() => [...RPG_TRAITS], [])
  return (
    <>
      <b>{title}</b>
      <div className="tree-grid">
        {options.map((trait) => {
          const active = selected.includes(trait)
          return (
            <button key={trait} className={`tree-card ${active ? 'active' : ''}`} onClick={() => onChange(active ? selected.filter((item) => item !== trait) : [...selected, trait])}>
              <b>{trait}</b>
            </button>
          )
        })}
      </div>
    </>
  )
}
