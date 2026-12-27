import { useMemo, useState } from 'react'
import { tokenCount } from '../lib/cardEditor'
import { scanCardGreetingImages, scanGreetingImages } from '../lib/greetingImages'
import { downloadAllGreetingImages, downloadGreetingImage } from '../lib/greetingDownload'
import { helpFillField } from '../lib/helpFill'
import { useAppStore } from '../store'
import { addGalleryImage } from '../lib/cardGallery'
import type { Character, Persona } from '../types'

type CardModel = Character | Persona

export function GreetingStudio({
  card,
  onPatch,
}: {
  card: CardModel
  onPatch: (next: Partial<Character> & Partial<Persona>) => void
}) {
  const alts = card.alternateGreetings ?? []
  const images = useMemo(() => scanCardGreetingImages(card.greeting, alts), [card.greeting, alts])
  const [busy, setBusy] = useState(false)

  async function downloadOne(url: string) {
    setBusy(true)
    try {
      const saved = await downloadGreetingImage({ url, name: `${card.name} greeting`, characterId: card.id, characterName: card.name })
      const nextGreeting = card.greeting.split(url).join(saved.url)
      const nextAlts = alts.map((item) => item.split(url).join(saved.url))
      onPatch({ greeting: nextGreeting, alternateGreetings: nextAlts, images: addGalleryImage(card, saved.url).images })
      useAppStore.getState().setToast('Saved greeting image to Library → Images and this card gallery.')
    } catch (error) {
      useAppStore.getState().setToast(error instanceof Error ? error.message : 'Could not download greeting image')
    } finally {
      setBusy(false)
    }
  }

  async function downloadAll() {
    setBusy(true)
    try {
      const result = await downloadAllGreetingImages({
        greeting: card.greeting,
        alternateGreetings: alts,
        characterId: card.id,
        characterName: card.name,
      })
      const galleryUrls = [result.greeting, ...result.alternateGreetings].join('\n')
      let nextCard = card
      for (const url of galleryUrls.match(/\/api\/library\/images\/[^\s"'<>]+/g) ?? []) {
        nextCard = addGalleryImage(nextCard, url)
      }
      onPatch({ greeting: result.greeting, alternateGreetings: result.alternateGreetings, images: nextCard.images })
      useAppStore.getState().setToast(result.downloaded ? `Downloaded ${result.downloaded} greeting image(s) to the Library.` : 'No remote greeting images to download.')
    } catch (error) {
      useAppStore.getState().setToast(error instanceof Error ? error.message : 'Download all failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <div className="marinara-section-head greetings-head">
        <div className="small muted">First message, example dialogue, and alternate greetings.</div>
        <div className="toolbar">
          {images.length > 0 && <button className="chip" disabled={busy} onClick={() => void downloadAll()}>Download All</button>}
          <AiHelperButton label="Tighten this" fieldLabel="Greetings & dialogue" current={[card.greeting, card.exampleDialogue, ...alts].join('\n\n')} card={card} onApply={(value) => {
            const parts = value.split(/\n{2,}/)
            onPatch({ greeting: parts[0] ?? card.greeting, exampleDialogue: parts[1] ?? card.exampleDialogue, alternateGreetings: parts.slice(2) })
          }} tighten />
        </div>
      </div>
      <div className="greetings-cols">
        <div>
          <GreetingField
            label="First Message"
            value={card.greeting}
            onChange={(greeting) => onPatch({ greeting })}
            card={card}
          />
          <GreetingImages text={card.greeting} onDownload={downloadOne} busy={busy} />
          <GreetingField
            label="Example Dialogue"
            value={card.exampleDialogue}
            onChange={(exampleDialogue) => onPatch({ exampleDialogue })}
            card={card}
          />
          <button className="chip" onClick={() => onPatch({ alternativeFields: [...(card.alternativeFields ?? []), { id: crypto.randomUUID(), label: 'Alternate field', value: '' }] })}>+ Add Alternative Field</button>
          {(card.alternativeFields ?? []).map((field) => (
            <GreetingField key={field.id} label={field.label} value={field.value} onChange={(value) => onPatch({ alternativeFields: (card.alternativeFields ?? []).map((item) => item.id === field.id ? { ...item, value } : item) })} card={card} />
          ))}
        </div>
        <div>
          <div className="section-label">Alternate Greetings ({alts.length})</div>
          {alts.map((greeting, index) => (
            <div key={`${index}-${greeting.slice(0, 12)}`} className="alt-greeting-card">
              <div className="toolbar" style={{ justifyContent: 'space-between' }}>
                <b>Alternate Greeting {index + 1}</b>
                <div className="toolbar">
                  <AiHelperButton label={`Alternate Greeting ${index + 1}`} fieldLabel={`Alternate Greeting ${index + 1}`} current={greeting} card={card} onApply={(value) => onPatch({ alternateGreetings: alts.map((item, i) => i === index ? value : item) })} />
                  <button className="icon-btn" title="Move up" onClick={() => {
                    if (index === 0) return
                    const next = [...alts]
                    ;[next[index - 1], next[index]] = [next[index], next[index - 1]]
                    onPatch({ alternateGreetings: next })
                  }}>↑</button>
                  <button className="icon-btn" title="Move down" onClick={() => {
                    if (index === alts.length - 1) return
                    const next = [...alts]
                    ;[next[index + 1], next[index]] = [next[index], next[index + 1]]
                    onPatch({ alternateGreetings: next })
                  }}>↓</button>
                  <button className="icon-btn" title="Delete" onClick={() => onPatch({ alternateGreetings: alts.filter((_, i) => i !== index) })}>🗑</button>
                </div>
              </div>
              <GreetingField label="" value={greeting} onChange={(value) => onPatch({ alternateGreetings: alts.map((item, i) => i === index ? value : item) })} card={card} hideChrome />
              <GreetingImages text={greeting} onDownload={downloadOne} busy={busy} />
            </div>
          ))}
          <button className="gold-btn" style={{ width: '100%', justifyContent: 'center' }} onClick={() => onPatch({ alternateGreetings: [...alts, ''] })}>+ Add Alternate Greeting</button>
        </div>
      </div>
    </div>
  )
}

function GreetingImages({ text, onDownload, busy }: { text: string; onDownload: (url: string) => Promise<void>; busy: boolean }) {
  const hits = scanGreetingImages(text)
  if (!hits.length) return null
  return (
    <div className="greeting-images">
      {hits.map((hit) => (
        <figure key={hit.url} className="greeting-image-card">
          <img src={hit.url} alt={hit.alt || 'Greeting image'} />
          <figcaption className="toolbar">
            <span className="small muted">{hit.url.endsWith('.gif') || hit.url.includes('.gif') ? 'GIF' : 'Image'}</span>
            <button className="chip" disabled={busy} onClick={() => void onDownload(hit.url)}>Download to Library</button>
          </figcaption>
        </figure>
      ))}
    </div>
  )
}

function GreetingField({
  label,
  value,
  onChange,
  card,
  hideChrome,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  card: CardModel
  hideChrome?: boolean
}) {
  const [preview, setPreview] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [reader, setReader] = useState(false)
  return (
    <div className="story-field">
      {!hideChrome && (
        <div className="toolbar" style={{ justifyContent: 'space-between' }}>
          <b>{label}</b>
          <div className="toolbar">
            <AiHelperButton label={label} fieldLabel={label} current={value} card={card} onApply={onChange} />
            <button className="icon-btn" title="Preview" onClick={() => setPreview((v) => !v)}>👁</button>
            <button className="icon-btn" title="Expand" onClick={() => setExpanded((v) => !v)}>⤢</button>
            <button className="icon-btn" title="Reader" onClick={() => setReader((v) => !v)}>☰</button>
          </div>
        </div>
      )}
      {hideChrome && (
        <div className="toolbar" style={{ justifyContent: 'flex-end' }}>
          <button className="icon-btn" title="Preview" onClick={() => setPreview((v) => !v)}>👁</button>
          <button className="icon-btn" title="Expand" onClick={() => setExpanded((v) => !v)}>⤢</button>
          <button className="icon-btn" title="Reader" onClick={() => setReader((v) => !v)}>☰</button>
        </div>
      )}
      {preview || reader ? (
        <div className={`greeting-preview ${reader ? 'reader' : ''}`}>{value || 'Empty'}</div>
      ) : (
        <textarea rows={expanded ? 12 : 5} value={value} onChange={(e) => onChange(e.target.value)} />
      )}
      <div className="small muted" style={{ textAlign: 'right' }}>~{tokenCount(value)} tokens</div>
    </div>
  )
}

export function AiHelperButton({
  label,
  fieldLabel,
  current,
  card,
  onApply,
  tighten,
}: {
  label: string
  fieldLabel: string
  current: string
  card: CardModel
  onApply: (value: string) => void
  tighten?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [custom, setCustom] = useState('')
  const [busy, setBusy] = useState(false)

  async function run(mode: 'fresh' | 'expand' | 'custom') {
    const state = useAppStore.getState()
    const connector = state.connectors.find((item) => item.id === 'text-primary')
    setBusy(true)
    try {
      const next = await helpFillField({
        connector,
        demoMode: state.demoMode,
        fieldLabel,
        current,
        cardName: card.name,
        mode,
        customInstruction: custom,
        context: `${card.name}\n${card.description}\n${card.personality}`,
      })
      onApply(next)
      setOpen(false)
    } catch (error) {
      state.setToast(error instanceof Error ? error.message : 'AI helper failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <span className="ai-helper-wrap">
      <button className={tighten ? 'chip' : 'icon-btn'} title={label} disabled={busy} onClick={() => setOpen((value) => !value)}>
        {busy ? '…' : tighten ? '✨ Tighten this' : '✨'}
      </button>
      {open && (
        <div className="ai-helper-pop">
          <button className="chip" onClick={() => void run('expand')}>Expand / Polish</button>
          <button className="chip" onClick={() => void run('fresh')}>Replace fresh</button>
          <input className="search" placeholder="Custom instruction, e.g. make it darker" value={custom} onChange={(e) => setCustom(e.target.value)} />
          <button className="gold-btn" disabled={!custom.trim()} onClick={() => void run('custom')}>Run custom</button>
        </div>
      )}
    </span>
  )
}
