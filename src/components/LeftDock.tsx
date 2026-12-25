import { useStudio, useActiveWorld } from '../store/studio'
import { Avatar } from './Avatar'
import { downloadJson } from '../lib/packs'
import type { BibleCardState, BibleCardType } from '../types'

export function LeftDock({ mobileOpen = false }: { mobileOpen?: boolean }) {
  const world = useActiveWorld()
  const layout = useStudio((s) => s.layout)
  const setLeftTab = useStudio((s) => s.setLeftTab)
  const campaigns = useStudio((s) => s.campaigns)
  const selected = useStudio((s) => s.selectedCharacterId)
  const setSelected = useStudio((s) => s.setSelectedCharacter)
  const cue = useStudio((s) => s.cueCharacter)
  const toggleScene = useStudio((s) => s.toggleScene)
  const updateBible = useStudio((s) => s.updateBible)
  const addBible = useStudio((s) => s.addBibleCard)
  const packs = useStudio((s) => s.packs)
  const activatePack = useStudio((s) => s.activatePack)
  const exportPack = useStudio((s) => s.exportActivePack)
  const importPack = useStudio((s) => s.importPack)

  if (layout.leftCollapsed && !mobileOpen) return null

  return (
    <aside className={`dock ${mobileOpen ? 'left-open' : ''}`}>
      <div className="dock-head">
        <span>Worlds</span>
        <span className="meta">{world.name}</span>
      </div>
      <div className="dock-meta">
        <div className="card" style={{ marginBottom: 12 }}>
          <strong>{world.name}</strong>
          <div className="meta">{world.tagline} · {world.ruleset}</div>
        </div>
        <div className="panel-title" style={{ paddingLeft: 0 }}>Campaigns</div>
        {campaigns.map((c) => (
          <div key={c.id} className="campaign-row">
            <span>{c.name}</span>
            <span className="meta">{c.status}</span>
          </div>
        ))}
      </div>
      <div className="dock-tabs">
        {(['cast', 'bible', 'packs'] as const).map((tab) => (
          <button key={tab} className={`chip ${layout.leftTab === tab ? 'active' : ''}`} onClick={() => setLeftTab(tab)}>
            {tab === 'cast' ? 'Cast' : tab === 'bible' ? 'Story Bible' : 'World Packs'}
          </button>
        ))}
      </div>
      <div className="dock-body">
        {layout.leftTab === 'cast' && world.characters.map((character) => (
          <button
            key={character.id}
            className={`list-item ${selected === character.id ? 'active' : ''}`}
            onClick={() => {
              setSelected(character.id)
              cue(character.id)
            }}
          >
            <Avatar character={character} />
            <div style={{ flex: 1 }}>
              <div>{character.name}</div>
              <div className="meta">{character.title}</div>
            </div>
            <span
              className="meta"
              onClick={(e) => {
                e.stopPropagation()
                toggleScene(character.id)
              }}
            >
              {character.activeInScene ? 'In scene' : 'Offstage'}
            </span>
          </button>
        ))}

        {layout.leftTab === 'bible' && (
          <>
            <button className="gold-btn" style={{ marginBottom: 10 }} onClick={() => addBible()}>New card</button>
            {world.bible.map((card) => (
              <div key={card.id} className="card" style={{ marginBottom: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <strong>{card.title}</strong>
                  <span className="meta">{card.type}</span>
                </div>
                <textarea
                  value={card.body}
                  onChange={(e) => updateBible(card.id, { body: e.target.value })}
                  style={{ width: '100%', minHeight: 70, marginTop: 6, background: 'transparent', border: '1px solid var(--line)', borderRadius: 8 }}
                />
                <div className="pills">
                  {(['pinned', 'smart', 'archived'] as BibleCardState[]).map((state) => (
                    <button key={state} className={`chip ${card.state === state ? 'active' : ''}`} onClick={() => updateBible(card.id, { state })}>
                      {state}
                    </button>
                  ))}
                  <select
                    value={card.type}
                    onChange={(e) => updateBible(card.id, { type: e.target.value as BibleCardType })}
                    style={{ background: 'var(--bg)', border: '1px solid var(--line)', borderRadius: 8 }}
                  >
                    <option value="character">Characters</option>
                    <option value="lore">World & Lore</option>
                    <option value="timeline">Plot Timeline</option>
                    <option value="quest">Quests, Clues & Items</option>
                  </select>
                </div>
                {card.secrets.map((secret) => (
                  <div key={secret.id} className="meta" style={{ marginTop: 6 }}>
                    Secret: {secret.text}
                    <div>Known by: {secret.knownBy.map((id) => world.characters.find((c) => c.id === id)?.name ?? id).join(', ') || 'everyone'}</div>
                    <div className="pills">
                      {world.characters.map((c) => {
                        const on = secret.knownBy.includes(c.id)
                        return (
                          <button
                            key={c.id}
                            className={`chip ${on ? 'active' : ''}`}
                            onClick={() => {
                              const knownBy = on ? secret.knownBy.filter((id) => id !== c.id) : [...secret.knownBy, c.id]
                              updateBible(card.id, {
                                secrets: card.secrets.map((s) => (s.id === secret.id ? { ...s, knownBy } : s)),
                              })
                            }}
                          >
                            {c.name.split(' ')[0]}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </>
        )}

        {layout.leftTab === 'packs' && (
          <>
            <div className="pills" style={{ marginBottom: 10 }}>
              <button className="gold-btn" onClick={() => downloadJson(`${world.name.replace(/\s+/g, '-').toLowerCase()}.vqpack.json`, exportPack())}>
                Export .vqpack.json
              </button>
              <label className="ghost" style={{ padding: '6px 12px', borderRadius: 999, border: '1px solid var(--line)' }}>
                Import pack
                <input
                  type="file"
                  accept="application/json,.json,.vqpack.json"
                  hidden
                  onChange={async (e) => {
                    const file = e.target.files?.[0]
                    if (!file) return
                    const pack = JSON.parse(await file.text())
                    importPack(pack)
                  }}
                />
              </label>
            </div>
            {packs.map((pack) => (
              <div key={pack.id} className="card" style={{ marginBottom: 8 }}>
                <strong>{pack.name}</strong>
                <div className="meta">{pack.description}</div>
                <button className="chip active" style={{ marginTop: 8 }} onClick={() => activatePack(pack.id)}>Activate</button>
              </div>
            ))}
          </>
        )}
      </div>
    </aside>
  )
}
