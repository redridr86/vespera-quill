import { useState } from 'react'
import { useAppStore } from '../store'
import { ZoomableImage } from './Lightbox'

export function BackgroundsLibrary() {
  const backgrounds = useAppStore((s) => s.backgrounds)
  const addBackground = useAppStore((s) => s.addBackground)
  const generateBackground = useAppStore((s) => s.generateBackground)
  const [place, setPlace] = useState('')
  return (
    <div data-testid="backgrounds-library">
      <div className="toolbar">
        <input className="search" placeholder="Place tag" value={place} onChange={(e) => setPlace(e.target.value)} />
        <label className="chip">Upload
          <input type="file" hidden accept="image/*" onChange={(e) => {
            const file = e.target.files?.[0]
            if (!file) return
            const reader = new FileReader()
            reader.onload = () => addBackground({ name: file.name, url: String(reader.result ?? ''), place, tags: place ? [place] : [], source: 'upload' })
            reader.readAsDataURL(file)
          }} />
        </label>
        <button className="gold-btn" onClick={() => void generateBackground(place || 'a quiet fantasy street')}>Generate</button>
      </div>
      <div className="gallery-grid">
        {backgrounds.map((item) => (
          <figure key={item.id} className="gallery-tile">
            <ZoomableImage src={item.url} alt={item.name} title={item.name} prompt={item.prompt} negative={item.negative} />
            <figcaption className="small muted">{item.place || item.name}</figcaption>
          </figure>
        ))}
      </div>
    </div>
  )
}
