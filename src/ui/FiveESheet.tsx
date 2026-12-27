import { useMemo, useState } from 'react'
import { useAppStore } from '../store'
import type { AbilityScores, FiveESheet, InventoryBag, PdfSheetLayout, SrdCollection } from '../types'
import { abilityModifier, formatModifier, rollAttack, rollDice } from '../lib/dice'
import { ABILITIES, ALIGNMENTS, proficiencyForLevel, SKILLS, saveModifier, skillModifier } from '../lib/sheets'
import { listSrdEntries } from '../lib/srdCatalog'
import { fetchDndBeyondSheet, sheetFromDndBeyondJson, sheetFromUnknown } from '../lib/sheetImport'
import { parseCardFile } from '../lib/cards'
import { downloadPdf, exportFillableSheetPdf } from '../lib/pdfExport'

const BAGS: InventoryBag[] = ['equipment', 'backpack', 'party']

export function FiveESheetEditor({
  sheet,
  onChange,
  liveRolls = false,
  layout = 'card',
}: {
  sheet: FiveESheet
  onChange: (sheet: FiveESheet) => void
  liveRolls?: boolean
  layout?: 'card' | 'game'
}) {
  const srdOverrides = useAppStore((s) => s.srdOverrides)
  const rollExpression = useAppStore((s) => s.rollExpression)
  const openCompendiumEntry = useAppStore((s) => s.openCompendiumEntry)
  const setSheetFullView = useAppStore((s) => s.setSheetFullView)
  const sheetFullView = useAppStore((s) => s.sheetFullView)
  const [tab, setTab] = useState<'sheet' | 'wizard' | 'level' | 'import' | 'pdf'>('sheet')
  const [pendingRoll, setPendingRoll] = useState<string | null>(null)
  const species = listSrdEntries('species', srdOverrides)
  const classes = listSrdEntries('classes', srdOverrides)
  const subclasses = listSrdEntries('subclasses', srdOverrides)
  const backgrounds = listSrdEntries('backgrounds', srdOverrides)
  const parchment = Boolean(sheet.parchment)
  const rollMode = sheet.rollMode ?? 'auto-chat'

  function patch(next: Partial<FiveESheet>) {
    const merged = { ...sheet, ...next }
    if (next.level != null) merged.proficiency = proficiencyForLevel(next.level)
    if (next.abilities) merged.initiative = abilityModifier(merged.abilities.dex)
    onChange(merged)
  }

  function postRoll(expression: string, label: string) {
    if (!liveRolls) return
    if (rollMode === 'auto-chat') rollExpression(expression, label)
    else setPendingRoll(`${label}: ${rollDice(expression).detail}`)
  }

  function openEntry(collection: SrdCollection, name: string) {
    const hit = listSrdEntries(collection, srdOverrides).find((entry) => entry.name.toLowerCase() === name.toLowerCase())
    if (hit) openCompendiumEntry(collection, hit.id)
  }

  const senses = sheet.senses ?? { darkvision: 0, blindsight: 0, tremorsense: 0, truesight: 0 }
  const death = sheet.deathSaves ?? { successes: 0, failures: 0 }
  const currency = sheet.currency ?? { cp: 0, sp: 0, ep: 0, gp: sheet.gold, pp: 0 }
  const attunement = sheet.attunement ?? ['', '', '']
  const passive = 10 + skillModifier({ ...sheet, skillProficiencies: sheet.skillProficiencies }, 'perception')

  return (
    <div className={`fivee-sheet native-sheet ${parchment ? 'parchment-sheet' : ''} ${layout === 'game' ? 'game-sheet' : ''}`}>
      <div className="toolbar sheet-toolbar">
        <button className={`chip ${tab === 'sheet' ? 'active' : ''}`} onClick={() => setTab('sheet')}>Sheet</button>
        <button className={`chip ${tab === 'wizard' ? 'active' : ''}`} onClick={() => setTab('wizard')}>Create</button>
        <button className={`chip ${tab === 'level' ? 'active' : ''}`} onClick={() => setTab('level')}>Level-Up</button>
        <button className={`chip ${tab === 'import' ? 'active' : ''}`} onClick={() => setTab('import')}>Importer</button>
        <button className={`chip ${tab === 'pdf' ? 'active' : ''}`} onClick={() => setTab('pdf')}>PDF</button>
        <label className="small"><input type="checkbox" checked={parchment} onChange={(e) => patch({ parchment: e.target.checked })} /> Classic parchment</label>
        <label className="small">
          Rolls
          <select value={rollMode} onChange={(e) => patch({ rollMode: e.target.value as FiveESheet['rollMode'] })}>
            <option value="auto-chat">Always auto-post rolls to chat</option>
            <option value="local">Roll locally, then Send to chat</option>
          </select>
        </label>
        {layout === 'game' && <button className="chip" onClick={() => setSheetFullView(!sheetFullView)}>{sheetFullView ? 'Exit Full View' : 'Full View'}</button>}
      </div>
      {pendingRoll && (
        <div className="widget">
          <div>{pendingRoll}</div>
          <button className="chip" onClick={() => { rollExpression('1d20', pendingRoll); setPendingRoll(null) }}>Send to chat</button>
        </div>
      )}
      {tab === 'wizard' && <CreateWizard sheet={sheet} onChange={onChange} />}
      {tab === 'level' && <LevelUpFlow sheet={sheet} onChange={onChange} />}
      {tab === 'import' && <SheetImporter sheet={sheet} onChange={onChange} />}
      {tab === 'pdf' && <PdfPanel sheet={sheet} />}
      {tab === 'sheet' && (
        <>
          <div className="sheet-hero">
            <div>
              <div className="small muted">Overview</div>
              <div className="grid-2">
                <label className="field">Name<input value={sheet.name} onChange={(e) => patch({ name: e.target.value })} /></label>
                <label className="field">Alignment
                  <select value={sheet.alignment} onChange={(e) => patch({ alignment: e.target.value })}>
                    {ALIGNMENTS.map((item) => <option key={item}>{item}</option>)}
                  </select>
                </label>
                <label className="field">Species
                  <select value={sheet.species} onChange={(e) => patch({ species: e.target.value })}>
                    <option value="">Custom / unset</option>
                    {species.map((item) => <option key={item.id} value={item.name}>{item.name}</option>)}
                  </select>
                </label>
                <label className="field">Class
                  <select value={sheet.className} onChange={(e) => patch({ className: e.target.value })}>
                    <option value="">Custom / unset</option>
                    {classes.map((item) => <option key={item.id} value={item.name}>{item.name}</option>)}
                  </select>
                </label>
                <label className="field">Subclass
                  <select value={sheet.subclass} onChange={(e) => patch({ subclass: e.target.value })}>
                    <option value="">None</option>
                    {subclasses.filter((item) => !sheet.className || String(item.parentClass ?? '') === sheet.className).map((item) => (
                      <option key={item.id} value={item.name}>{item.name}</option>
                    ))}
                  </select>
                </label>
                <label className="field">Background
                  <select value={sheet.background} onChange={(e) => patch({ background: e.target.value })}>
                    <option value="">Custom / unset</option>
                    {backgrounds.map((item) => <option key={item.id} value={item.name}>{item.name}</option>)}
                  </select>
                </label>
                <label className="field">Level<input type="number" value={sheet.level} onChange={(e) => patch({ level: Number(e.target.value) })} /></label>
                <label className="field">Proficiency Bonus<input type="number" value={sheet.proficiency} onChange={(e) => patch({ proficiency: Number(e.target.value) })} /></label>
              </div>
            </div>
            <div className="sheet-vitals">
              <label className="field">AC<input type="number" value={sheet.ac} onChange={(e) => patch({ ac: Number(e.target.value) })} /></label>
              <label className="field">HP<input type="number" value={sheet.hp} onChange={(e) => patch({ hp: Number(e.target.value) })} /></label>
              <label className="field">Max HP<input type="number" value={sheet.maxHp} onChange={(e) => patch({ maxHp: Number(e.target.value) })} /></label>
              <label className="field">Temp HP<input type="number" value={sheet.tempHp} onChange={(e) => patch({ tempHp: Number(e.target.value) })} /></label>
              <label className="field">Speed<input type="number" value={sheet.speed} onChange={(e) => patch({ speed: Number(e.target.value) })} /></label>
              <div className="small">Death Saves ✓ {death.successes} / ✕ {death.failures}</div>
              <div className="toolbar">
                <button className="chip" onClick={() => patch({ deathSaves: { ...death, successes: Math.min(3, death.successes + 1) } })}>+ Success</button>
                <button className="chip" onClick={() => patch({ deathSaves: { ...death, failures: Math.min(3, death.failures + 1) } })}>+ Fail</button>
                <button className="chip" onClick={() => patch({ deathSaves: { successes: 0, failures: 0 } })}>Reset</button>
              </div>
            </div>
          </div>

          <div className="stats">
            {ABILITIES.map((ability) => (
              <div key={ability} className="stat">
                {ability.toUpperCase()}
                <input type="number" value={sheet.abilities[ability]} onChange={(e) => patch({ abilities: { ...sheet.abilities, [ability]: Number(e.target.value) } })} />
                <b>{formatModifier(sheet.abilities[ability])}</b>
                <button className="chip" onClick={() => postRoll(`1d20${signed(abilityModifier(sheet.abilities[ability]))}`, `${sheet.name} ${ability.toUpperCase()}`)}>Check</button>
                <label className="small"><input type="checkbox" checked={sheet.saveProficiencies.includes(ability)} onChange={(e) => patch({ saveProficiencies: e.target.checked ? [...sheet.saveProficiencies, ability] : sheet.saveProficiencies.filter((item) => item !== ability) })} /> Save {signed(saveModifier(sheet, ability))}</label>
                <button className="chip" onClick={() => postRoll(`1d20${signed(saveModifier(sheet, ability))}`, `${sheet.name} ${ability.toUpperCase()} save`)}>Save</button>
              </div>
            ))}
          </div>

          <div className="section-label">Skills</div>
          {SKILLS.map((skill) => {
            const proficient = sheet.skillProficiencies.includes(skill.id)
            const mod = skillModifier(sheet, skill.id)
            return (
              <div key={skill.id} className="skill-row" onClick={() => postRoll(`1d20${signed(mod)}`, `${sheet.name} ${skill.name}`)}>
                <label><input type="checkbox" checked={proficient} onChange={(e) => patch({ skillProficiencies: e.target.checked ? [...sheet.skillProficiencies, skill.id] : sheet.skillProficiencies.filter((id) => id !== skill.id) })} /> {skill.name}</label>
                <span className="small muted">{skill.ability.toUpperCase()} {signed(mod)}</span>
                <button className="chip" onClick={(e) => { e.stopPropagation(); postRoll(`1d20${signed(mod)}`, `${sheet.name} ${skill.name}`) }}>Roll</button>
              </div>
            )
          })}

          <div className="section-label">Senses</div>
          <div className="grid-2">
            <label className="field">Passive Perception<input type="number" value={senses.passivePerception ?? passive} readOnly /></label>
            {(['darkvision', 'blindsight', 'tremorsense', 'truesight'] as const).map((key) => (
              <label key={key} className="field">{key}<input type="number" value={senses[key]} onChange={(e) => patch({ senses: { ...senses, [key]: Number(e.target.value) } })} /></label>
            ))}
          </div>

          <div className="section-label">Defenses / Conditions</div>
          <input className="search" value={sheet.conditions.join(', ')} onChange={(e) => patch({ conditions: e.target.value.split(',').map((item) => item.trim()).filter(Boolean) })} />

          <div className="section-label">Actions</div>
          {sheet.attacks.map((attack) => (
            <div key={attack.id} className="grid-2">
              <input className="search" value={attack.name} onChange={(e) => patch({ attacks: sheet.attacks.map((item) => item.id === attack.id ? { ...item, name: e.target.value } : item) })} />
              <input className="search" type="number" value={attack.bonus} onChange={(e) => patch({ attacks: sheet.attacks.map((item) => item.id === attack.id ? { ...item, bonus: Number(e.target.value) } : item) })} />
              <input className="search" value={attack.damage} onChange={(e) => patch({ attacks: sheet.attacks.map((item) => item.id === attack.id ? { ...item, damage: e.target.value } : item) })} />
              <button className="chip" onClick={() => {
                if (!liveRolls) return
                const target = useAppStore.getState().combat.order.find((c) => c.enemy)
                const result = rollAttack(attack.bonus, target?.ac ?? 10)
                const dmg = result.hit ? rollDice(`${attack.damage}${signed(abilityModifier(sheet.abilities.str))}`) : null
                postRoll(`1d20${signed(attack.bonus)}`, `${attack.name} ${result.hit ? 'Hit' : 'Miss'}${dmg ? ` · ${dmg.total} ${attack.damageType}` : ''}`)
              }}>Attack</button>
            </div>
          ))}
          <button className="chip" onClick={() => patch({ attacks: [...sheet.attacks, { id: crypto.randomUUID(), name: 'New attack', bonus: sheet.proficiency, damage: '1d8', damageType: 'slashing' }] })}>+ Attack</button>
          {sheet.inventory.filter((item) => item.equipped).map((item) => (
            <button key={item.id} className="chip" onClick={() => openEntry('equipment', item.name)}>{item.name}</button>
          ))}
          {sheet.spells.filter((spell) => spell.level === 0 || /bolt|blast|touch|sword/i.test(spell.name)).map((spell) => (
            <button key={spell.id} className="chip" onClick={() => openEntry('spells', spell.name)}>{spell.name}</button>
          ))}

          <div className="section-label">Spells</div>
          {sheet.spellSlots.map((slot) => (
            <div key={slot.level} className="skill-row">
              <span>Level {slot.level}</span>
              <input type="number" value={slot.used} onChange={(e) => patch({ spellSlots: sheet.spellSlots.map((item) => item.level === slot.level ? { ...item, used: Number(e.target.value) } : item) })} />
              <span>/ {slot.max}</span>
            </div>
          ))}
          {sheet.spells.map((spell) => (
            <button key={spell.id} className="list-card" onClick={() => openEntry('spells', spell.name)}>{spell.name} · L{spell.level}</button>
          ))}

          <div className="section-label">Inventory</div>
          {BAGS.map((bag) => (
            <div key={bag}>
              <div className="small muted">{bag}</div>
              {sheet.inventory.filter((item) => (item.bag ?? 'equipment') === bag).map((item) => (
                <div key={item.id} className="skill-row">
                  <button className="ghost" onClick={() => openEntry(item.name ? 'equipment' : 'magicItems', item.name)}>{item.name} ×{item.qty}</button>
                  <span className="small muted">{item.weight ?? 0} lb</span>
                  <label className="small"><input type="checkbox" checked={Boolean(item.equipped)} onChange={(e) => patch({ inventory: sheet.inventory.map((entry) => entry.id === item.id ? { ...entry, equipped: e.target.checked } : entry) })} /> equipped</label>
                </div>
              ))}
            </div>
          ))}
          <div className="grid-2">
            {(['cp', 'sp', 'ep', 'gp', 'pp'] as const).map((coin) => (
              <label key={coin} className="field">{coin.toUpperCase()}<input type="number" value={currency[coin]} onChange={(e) => patch({ currency: { ...currency, [coin]: Number(e.target.value) }, gold: coin === 'gp' ? Number(e.target.value) : sheet.gold })} /></label>
            ))}
          </div>
          <div className="section-label">Attunement</div>
          {attunement.map((slot, index) => (
            <input key={index} className="search" value={slot} placeholder={`Attunement slot ${index + 1}`} onChange={(e) => {
              const next = [...attunement] as [string, string, string]
              next[index] = e.target.value
              patch({ attunement: next })
            }} />
          ))}

          <div className="section-label">Features</div>
          {sheet.features.map((feature) => <button key={feature} className="list-card" onClick={() => openEntry('feats', feature)}>{feature}</button>)}

          <div className="section-label">Custom sheet visual</div>
          <input type="file" accept="application/pdf,image/*" onChange={(e) => {
            const file = e.target.files?.[0]
            if (!file) return
            const reader = new FileReader()
            reader.onload = () => patch({ customVisual: String(reader.result ?? '') })
            reader.readAsDataURL(file)
          }} />
          {sheet.customVisual?.startsWith('data:image') && <img src={sheet.customVisual} alt="Custom sheet" style={{ width: '100%', borderRadius: 12 }} />}
          {sheet.customVisual?.startsWith('data:application/pdf') && <iframe title="Custom sheet PDF" src={sheet.customVisual} style={{ width: '100%', height: 320, border: 0 }} />}

          <label className="field">Notes<textarea rows={4} value={sheet.notes} onChange={(e) => patch({ notes: e.target.value })} /></label>
        </>
      )}
    </div>
  )
}

function CreateWizard({ sheet, onChange }: { sheet: FiveESheet; onChange: (sheet: FiveESheet) => void }) {
  const overrides = useAppStore((s) => s.srdOverrides)
  const species = listSrdEntries('species', overrides)
  const classes = listSrdEntries('classes', overrides)
  const backgrounds = listSrdEntries('backgrounds', overrides)
  const [languages, setLanguages] = useState((sheet.languages ?? []).join(', '))
  return (
    <div>
      <p className="small muted">2024-style creator. Pick Species and Class cards, a background, ability scores, and languages.</p>
      <button className="gold-btn" onClick={() => onChange({
        ...sheet,
        species: sheet.species || species[0]?.name || 'Human',
        className: sheet.className || classes[0]?.name || 'Fighter',
        background: sheet.background || backgrounds[0]?.name || 'Soldier',
        abilities: { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 },
        languages: ['Common'],
        hp: 12, maxHp: 12, level: 1, proficiency: 2,
      })}>For Beginners</button>
      <div className="tree-grid">
        {species.map((item) => (
          <button key={item.id} className={`tree-card ${sheet.species === item.name ? 'active' : ''}`} onClick={() => onChange({ ...sheet, species: item.name })}>
            <b>{item.name}</b>
          </button>
        ))}
      </div>
      <div className="tree-grid">
        {classes.map((item) => (
          <button key={item.id} className={`tree-card ${sheet.className === item.name ? 'active' : ''}`} onClick={() => onChange({ ...sheet, className: item.name })}>
            <b>{item.name}</b>
          </button>
        ))}
      </div>
      <label className="field">Background
        <select value={sheet.background} onChange={(e) => onChange({ ...sheet, background: e.target.value })}>
          <option value="">Choose</option>
          {backgrounds.map((item) => <option key={item.id}>{item.name}</option>)}
        </select>
      </label>
      <div className="pill-row">
        <button className="chip" onClick={() => onChange({ ...sheet, abilities: { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 } })}>Standard Array</button>
        <button className="chip" onClick={() => onChange({ ...sheet, abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 } })}>Point Buy start</button>
        <button className="chip" onClick={() => onChange({ ...sheet, abilities: rollAbilities() })}>Roll 4d6 drop lowest</button>
      </div>
      <label className="field">Languages<input value={languages} onChange={(e) => { setLanguages(e.target.value); onChange({ ...sheet, languages: e.target.value.split(',').map((item) => item.trim()).filter(Boolean) }) }} /></label>
    </div>
  )
}

function rollAbilities(): AbilityScores {
  const roll = () => {
    const dice = Array.from({ length: 4 }, () => 1 + Math.floor(Math.random() * 6)).sort((a, b) => a - b)
    return dice[1] + dice[2] + dice[3]
  }
  return { str: roll(), dex: roll(), con: roll(), int: roll(), wis: roll(), cha: roll() }
}

function LevelUpFlow({ sheet, onChange }: { sheet: FiveESheet; onChange: (sheet: FiveESheet) => void }) {
  const feats = listSrdEntries('feats', useAppStore.getState().srdOverrides)
  const [feat, setFeat] = useState(feats[0]?.name ?? '')
  return (
    <div>
      <p>Advance {sheet.name} from level {sheet.level} to {sheet.level + 1}.</p>
      <button className="gold-btn" onClick={() => onChange({ ...sheet, level: sheet.level + 1, proficiency: proficiencyForLevel(sheet.level + 1), maxHp: sheet.maxHp + 6, hp: sheet.hp + 6 })}>Level up with average HP</button>
      <div className="section-label">ASI / Feat</div>
      <div className="pill-row">
        {ABILITIES.map((ability) => (
          <button key={ability} className="chip" onClick={() => onChange({ ...sheet, abilities: { ...sheet.abilities, [ability]: sheet.abilities[ability] + 1 } })}>+1 {ability.toUpperCase()}</button>
        ))}
      </div>
      <label className="field">Feat
        <select value={feat} onChange={(e) => setFeat(e.target.value)}>
          {feats.map((item) => <option key={item.id}>{item.name}</option>)}
        </select>
      </label>
      <button className="chip" onClick={() => onChange({ ...sheet, features: sheet.features.includes(feat) ? sheet.features : [...sheet.features, feat] })}>Take feat</button>
    </div>
  )
}

function SheetImporter({ sheet, onChange }: { sheet: FiveESheet; onChange: (sheet: FiveESheet) => void }) {
  const [url, setUrl] = useState('')
  const [error, setError] = useState<string | null>(null)
  return (
    <div>
      <label className="field">D&D Beyond URL or ID
        <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://www.dndbeyond.com/characters/123456" />
      </label>
      <button className="chip" onClick={() => void fetchDndBeyondSheet(url).then((next) => onChange({ ...next, id: sheet.id, ownerId: sheet.ownerId, ownerKind: sheet.ownerKind })).catch((err: unknown) => setError(err instanceof Error ? err.message : 'Import failed'))}>Fetch D&D Beyond</button>
      <label className="chip">Upload D&D Beyond JSON
        <input type="file" hidden accept=".json" onChange={async (e) => {
          const file = e.target.files?.[0]
          if (!file) return
          onChange({ ...sheetFromDndBeyondJson(JSON.parse(await file.text()), sheet.name), id: sheet.id, ownerId: sheet.ownerId, ownerKind: sheet.ownerKind })
        }} />
      </label>
      <label className="chip">Import Marinara PNG / JSON
        <input type="file" hidden accept=".json,.png" onChange={async (e) => {
          const file = e.target.files?.[0]
          if (!file) return
          const parsed = parseCardFile(new Uint8Array(await file.arrayBuffer()), file.name)
          if (parsed.sheet) onChange({ ...parsed.sheet, id: sheet.id, ownerId: sheet.ownerId, ownerKind: sheet.ownerKind })
          else onChange(sheetFromUnknown(parsed.raw, parsed.name, sheet.ownerId, sheet.ownerKind))
        }} />
      </label>
      {error && <p style={{ color: 'var(--danger)' }}>{error}</p>}
    </div>
  )
}

function PdfPanel({ sheet }: { sheet: FiveESheet }) {
  const [layout, setLayout] = useState<PdfSheetLayout>('2014')
  const preview = useMemo(() => `${sheet.name} · ${sheet.className} ${sheet.level} · AC ${sheet.ac} · HP ${sheet.hp}/${sheet.maxHp}`, [sheet])
  return (
    <div>
      <div className="widget">{preview}</div>
      <select value={layout} onChange={(e) => setLayout(e.target.value as PdfSheetLayout)}>
        <option value="2014">2014-style fillable sheet</option>
        <option value="deloaf-2">Deloaf 2-page sheet</option>
        <option value="deloaf-3">Deloaf 3-page sheet</option>
      </select>
      <button className="gold-btn" onClick={() => void exportFillableSheetPdf(sheet, layout).then((bytes) => downloadPdf(`${sheet.name}.pdf`, bytes))}>Export fillable PDF</button>
    </div>
  )
}

function signed(value: number): string {
  return value >= 0 ? `+${value}` : String(value)
}

export function participantLabel(id: string): string {
  const state = useAppStore.getState()
  return state.personas.find((persona) => persona.id === id)?.name
    ?? state.characters.find((character) => character.id === id)?.name
    ?? id
}

export type { AbilityScores }
