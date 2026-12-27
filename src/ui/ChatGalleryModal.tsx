import { useMemo, useState } from 'react'
import { useAppStore } from '../store'
import { displayMessage } from '../lib/swipeImages'
import { chatMessageImageSrcs } from '../lib/messageImages'
import { ZoomableImage } from './Lightbox'

export function ChatGalleryModal() {
  const messages = useAppStore((s) => s.messages)
  const runIllustrator = useAppStore((s) => s.runIllustrator)
  const imageBusy = useAppStore((s) => s.imageBusy)
  const [query, setQuery] = useState('')
  const images = useMemo(() => {
    const items: Array<{ id: string; url: string; prompt?: string; negative?: string; speaker: string }> = []
    for (const message of messages) {
      const visible = displayMessage(message)
      const swipes = visible.swipes?.length ? visible.swipes : [{ id: message.id, imageUrl: visible.imageUrl, imagePrompt: visible.imagePrompt, imageNegative: visible.imageNegative }]
      for (const swipe of swipes) {
        if (swipe.imageUrl) items.push({ id: `${message.id}-${swipe.id}`, url: swipe.imageUrl, prompt: swipe.imagePrompt, negative: swipe.imageNegative, speaker: message.speakerName })
      }
      for (const src of chatMessageImageSrcs(visible.content)) {
        if (!items.some((item) => item.url === src)) items.push({ id: `${message.id}-${src}`, url: src, speaker: message.speakerName })
      }
    }
    return items.filter((item) => !query.trim() || `${item.speaker} ${item.prompt ?? ''}`.toLowerCase().includes(query.trim().toLowerCase()))
  }, [messages, query])

  return (
    <div data-testid="chat-gallery">
      <div className="toolbar">
        <button className="gold-btn" data-testid="gallery-illustrate" disabled={imageBusy} onClick={() => void runIllustrator({ trigger: 'manual' })}>
          Illustrate
        </button>
        <input className="search" placeholder="Search gallery images" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      <div className="small muted" style={{ margin: '8px 0' }}>Images {images.length}</div>
      {!images.length && <p className="small muted">No images yet. Upload images or generate illustrations to build your gallery.</p>}
      <div className="gallery-grid">
        {images.map((item) => (
          <figure key={item.id} className="gallery-tile">
            <ZoomableImage src={item.url} alt={item.prompt || 'Chat illustration'} title={item.speaker || 'Illustration'} prompt={item.prompt} negative={item.negative} />
            <figcaption className="small muted">{item.speaker}</figcaption>
          </figure>
        ))}
      </div>
    </div>
  )
}
