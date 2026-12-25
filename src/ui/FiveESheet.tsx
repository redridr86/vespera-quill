import { useAppStore } from '../store'
import type { AbilityScores, FiveESheet } from '../types'
import { abilityModifier, formatModifier, rollAttack, rollDice } from '../lib/dice'
import { ABILITIES, ALIGNMENTS, proficiencyForLevel, SKILLS, saveModifier, skillModifier } from '../lib/sheets'
import { listSrdEntries } from '../lib/srdCatalog'

export function FiveESheetEditor({
  sheet,
  onChange,
  liveRolls = false,
}: {
  sheet: FiveESheet
  onChange: (sheet: FiveESheet) => void
  liveRolls?: boolean
}) {
  const srdOverrides = useAppStore((s) => s.srdOverrides)
  const rollExpression = useAppStore((s) => s.rollExpression)
  const species = listSrdEntries('species', srdOverrides)
  const classes = listSrdEntries('classes', srdOverrides)
  const subclasses = listSrdEntries('subclasses', srdOverrides)
  const backgrounds = listSrdEntries('backgrounds', srdOverrides)

  function patch(next: Partial<FiveESheet>) {
    const merged = { ...sheet, ...next }
    if (next.level != null) merged.proficiency = proficiencyForLevel(next.level)
    if (next.abilities) merged.initiative = abilityModifier(merged.abilities.dex)
    onChange(merged)
  }

  function roll(expression: string, label: string) {
    if (liveRolls) rollExpression(expression, label)
  }

  return (
    <div className="fivee-sheet">
      <div className="grid-2">
        <label className="field">Name<input value={sheet.name} onChange={(e) => patch({ name: e.target.value })} /></label>
        <label className="field">Alignment
          <select value={sheet.alignment} onChange={(e) => patch({ alignment: e.target.value })}>
            {ALIGNMENTS.map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
        <label className="field">Species / Race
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

      <div className="stats">
        {ABILITIES.map((ability) => (
          <div key={ability} className="stat">
            {ability.toUpperCase()}
            <input type="number" value={sheet.abilities[ability]} onChange={(e) => patch({ abilities: { ...sheet.abilities, [ability]: Number(e.target.value) } })} />
            <b>{formatModifier(sheet.abilities[ability])}</b>
            <button className="chip" onClick={() => roll(`1d20${signed(abilityModifier(sheet.abilities[ability]))}`, `${sheet.name} ${ability.toUpperCase()}`)}>Check</button>
            <label className="small"><input type="checkbox" checked={sheet.saveProficiencies.includes(ability)} onChange={(e) => patch({ saveProficiencies: e.target.checked ? [...sheet.saveProficiencies, ability] : sheet.saveProficiencies.filter((item) => item !== ability) })} /> Save {signed(saveModifier(sheet, ability))}</label>
            <button className="chip" onClick={() => roll(`1d20${signed(saveModifier(sheet, ability))}`, `${sheet.name} ${ability.toUpperCase()} save`)}>Save</button>
          </div>
        ))}
      </div>

      <div className="grid-2" style={{ marginTop: 10 }}>
        <label className="field">AC<input type="number" value={sheet.ac} onChange={(e) => patch({ ac: Number(e.target.value) })} /></label>
        <label className="field">Initiative<input type="number" value={sheet.initiative} onChange={(e) => patch({ initiative: Number(e.target.value) })} /></label>
        <label className="field">HP<input type="number" value={sheet.hp} onChange={(e) => patch({ hp: Number(e.target.value) })} /></label>
        <label className="field">Max HP<input type="number" value={sheet.maxHp} onChange={(e) => patch({ maxHp: Number(e.target.value) })} /></label>
        <label className="field">Temp HP<input type="number" value={sheet.tempHp} onChange={(e) => patch({ tempHp: Number(e.target.value) })} /></label>
        <label className="field">Speed<input type="number" value={sheet.speed} onChange={(e) => patch({ speed: Number(e.target.value) })} /></label>
        <label className="field">Gold<input type="number" value={sheet.gold} onChange={(e) => patch({ gold: Number(e.target.value) })} /></label>
      </div>

      <div className="section-label">Skills</div>
      {SKILLS.map((skill) => {
        const proficient = sheet.skillProficiencies.includes(skill.id)
        const mod = skillModifier(sheet, skill.id)
        return (
          <div key={skill.id} className="skill-row">
            <label><input type="checkbox" checked={proficient} onChange={(e) => patch({ skillProficiencies: e.target.checked ? [...sheet.skillProficiencies, skill.id] : sheet.skillProficiencies.filter((id) => id !== skill.id) })} /> {skill.name}</label>
            <span className="small muted">{skill.ability.toUpperCase()} {signed(mod)}</span>
            <button className="chip" onClick={() => roll(`1d20${signed(mod)}`, `${sheet.name} ${skill.name}`)}>Roll</button>
          </div>
        )
      })}

      <div className="section-label">Attacks & Actions</div>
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
            useAppStore.getState().rollExpression(`1d20${signed(attack.bonus)}`, `${attack.name} ${result.hit ? 'Hit' : 'Miss'}${dmg ? ` · ${dmg.total} ${attack.damageType}` : ''}`)
          }}>Attack</button>
        </div>
      ))}
      <button className="chip" onClick={() => patch({ attacks: [...sheet.attacks, { id: crypto.randomUUID(), name: 'New attack', bonus: sheet.proficiency, damage: '1d8', damageType: 'slashing' }] })}>+ Attack</button>

      <div className="section-label">Spells & Spell Slots</div>
      {sheet.spellSlots.map((slot) => (
        <div key={slot.level} className="skill-row">
          <span>Level {slot.level}</span>
          <input type="number" value={slot.used} onChange={(e) => patch({ spellSlots: sheet.spellSlots.map((item) => item.level === slot.level ? { ...item, used: Number(e.target.value) } : item) })} />
          <span>/ {slot.max}</span>
        </div>
      ))}
      <button className="chip" onClick={() => patch({ spellSlots: [...sheet.spellSlots, { level: sheet.spellSlots.length + 1, max: 2, used: 0 }] })}>+ Slot level</button>
      {sheet.spells.map((spell) => (
        <div key={spell.id} className="small">{spell.name} · L{spell.level}</div>
      ))}

      <div className="section-label">Features & Traits</div>
      {sheet.features.map((feature) => <div key={feature} className="small">{feature}</div>)}

      <div className="section-label">Equipment / Inventory</div>
      {sheet.inventory.map((item) => (
        <div key={item.id} className="skill-row">
          <span>{item.name} ×{item.qty}</span>
          <label className="small"><input type="checkbox" checked={Boolean(item.equipped)} onChange={(e) => patch({ inventory: sheet.inventory.map((entry) => entry.id === item.id ? { ...entry, equipped: e.target.checked } : entry) })} /> equipped</label>
        </div>
      ))}

      <div className="section-label">Conditions</div>
      <input className="search" value={sheet.conditions.join(', ')} onChange={(e) => patch({ conditions: e.target.value.split(',').map((item) => item.trim()).filter(Boolean) })} />

      <div className="section-label">Tracker Custom Fields</div>
      {sheet.trackerFields.map((field) => (
        <div key={field.id} className="grid-2">
          <input className="search" value={field.key} onChange={(e) => patch({ trackerFields: sheet.trackerFields.map((item) => item.id === field.id ? { ...item, key: e.target.value } : item) })} />
          <input className="search" value={field.value} onChange={(e) => patch({ trackerFields: sheet.trackerFields.map((item) => item.id === field.id ? { ...item, value: e.target.value } : item) })} />
        </div>
      ))}

      <label className="field">Notes<textarea rows={4} value={sheet.notes} onChange={(e) => patch({ notes: e.target.value })} /></label>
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
