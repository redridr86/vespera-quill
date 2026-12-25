import { Paperclip, Dices, Sparkles } from 'lucide-react'
import { useActiveWorld, useStudio } from '../store/studio'
import { RollCard } from './RollCard'
import { Avatar } from './Avatar'
import { BACKDROPS } from '../data/sample'

export function Stage({ onImport }: { onImport: () => void }) {
  const world = useActiveWorld()
  const viewMode = useStudio((s) => s.viewMode)
  const composer = useStudio((s) => s.composer)
  const setComposer = useStudio((s) => s.setComposer)
  const send = useStudio((s) => s.sendMessage)
  const busy = useStudio((s) => s.busy)
  const continueStory = useStudio((s) => s.continueStory)
  const roll = useStudio((s) => s.rollExpression)
  const error = useStudio((s) => s.error)
  const selected = world.characters.find((c) => c.id === useStudio.getState().selectedCharacterId) ?? world.characters[0]
  const lastAssistant = [...world.messages].reverse().find((m) => m.role === 'assistant' || m.role === 'narrator')
  const speaker = world.characters.find((c) => c.id === lastAssistant?.speakerId) ?? selected

  const composerBox = (
    <div className="composer">
      <textarea
        value={composer}
        placeholder={world.combat.oocWhisper ? 'Whisper to the GM, out of character…' : viewMode === 'messenger' ? `Reply to ${speaker?.name ?? 'the scene'}…` : 'Continue the story…'}
        onChange={(e) => setComposer(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault()
            void send()
          }
        }}
      />
      <div className="composer-row">
        <button className="icon-btn" title="Import a card or note" onClick={onImport}><Paperclip size={15} /></button>
        <button className="icon-btn" title="Roll d20" onClick={() => roll('1d20', 'Quick d20')}><Dices size={15} /></button>
        <button className="ghost" onClick={() => void continueStory()} disabled={busy}>
          <Sparkles size={14} /> AI Continue
        </button>
        <button className="gold-btn" style={{ marginLeft: 'auto' }} onClick={() => void send()} disabled={busy}>
          {busy ? 'Writing…' : 'Send'}
        </button>
      </div>
    </div>
  )

  return (
    <section className="stage">
      {world.combat.active ? (
        <div className="combat-banner">
          <strong>Tactical Combat · Round {world.combat.round}</strong>
          <span className="meta">{world.combat.order[world.combat.turnIndex]?.name ?? '—'} to act</span>
        </div>
      ) : null}
      {world.combat.active ? (
        <div className="turnbar">
          {world.combat.order.map((c, i) => (
            <div key={c.id} className={`turn ${i === world.combat.turnIndex ? 'active' : ''}`}>
              <div>{c.name.split(' ')[0]}</div>
              <div className="meta">{c.initiative}</div>
            </div>
          ))}
        </div>
      ) : null}

      {viewMode === 'visual-novel' ? (
        <div className="vn-stage">
          <div className="vn-bg" style={{ background: BACKDROPS[world.backdrop] ?? BACKDROPS['ashen-gate'] }} />
          {speaker ? (
            <div
              className="vn-portrait"
              style={{
                background: speaker.portraitUrl
                  ? `center / cover url(${speaker.portraitUrl})`
                  : `linear-gradient(180deg, hsl(${speaker.avatarHue} 40% 28%), #09080f)`,
              }}
            >
              <div>
                <div>{speaker.name}</div>
                <div className="meta">{speaker.title}</div>
              </div>
            </div>
          ) : null}
          <div className="vn-box">
            <div className="who" style={{ color: 'var(--violet-2)', letterSpacing: '0.12em', fontSize: 12 }}>{lastAssistant?.speakerName ?? 'Narrator'}</div>
            <div className="prose" style={{ fontSize: 20 }}>{lastAssistant?.content ?? 'The scene waits.'}</div>
            <div className="pills">
              <button className="chip" onClick={() => void continueStory()}>Narrate</button>
              <button className="chip" onClick={() => void continueStory()}>Rewrite beat</button>
              <button className="chip" onClick={() => useStudio.getState().setRightTab('director')}>More</button>
            </div>
          </div>
        </div>
      ) : (
        <div className="stage-scroll">
          {viewMode === 'novel' ? (
            <div className="chapter">
              <h1>{world.sceneTitle}</h1>
              <p>— {world.sceneSubtitle} —</p>
            </div>
          ) : null}
          <div className={viewMode === 'messenger' ? 'messenger' : ''}>
            {world.messages.map((msg) => (
              <div key={msg.id} className={viewMode === 'messenger' ? `bubble ${msg.role === 'user' || msg.role === 'ooc' ? 'me' : ''}` : 'msg'}>
                {viewMode === 'novel' ? <div className="divider" /> : null}
                <div className="who">{msg.speakerName}{msg.role === 'ooc' ? ' · OOC' : ''}</div>
                {msg.roll ? <RollCard roll={msg.roll} /> : <div className={viewMode === 'novel' ? 'prose' : ''}>{msg.content}</div>}
                {viewMode === 'messenger' ? <div className="time">{new Date(msg.timestamp).toLocaleTimeString()}</div> : null}
              </div>
            ))}
            {busy ? <div className="meta">The quill is moving…</div> : null}
          </div>
        </div>
      )}
      {error ? <div className="error">{error}</div> : null}
      {viewMode === 'visual-novel' ? (
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, pointerEvents: 'none' }} />
      ) : null}
      {composerBox}
      {viewMode === 'messenger' ? (
        <div className="pills" style={{ padding: '0 18px 12px' }}>
          {world.characters.filter((c) => c.activeInScene).map((c) => (
            <button key={c.id} className="chip chip-row" onClick={() => useStudio.getState().cueCharacter(c.id)}>
              <Avatar character={c} size={18} /> {c.name.split(' ')[0]}
            </button>
          ))}
        </div>
      ) : null}
    </section>
  )
}
