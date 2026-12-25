import { useAppStore } from '../store'

export function ImageGenModal() {
  const draft = useAppStore((s) => s.imageDraft)
  const imageBusy = useAppStore((s) => s.imageBusy)
  const generateDraftImage = useAppStore((s) => s.generateDraftImage)
  const openImageDraft = useAppStore((s) => s.openImageDraft)
  if (!draft) return null
  return (
    <div>
      <p className="small muted">Review the suggested prompt. It combines the scene or message, active character tags, and the connector prompt prefixes.</p>
      <label className="field">Prompt
        <textarea rows={6} value={draft.prompt} onChange={(e) => openImageDraft({ ...draft, prompt: e.target.value })} />
      </label>
      <label className="field">Negative prompt
        <textarea rows={4} value={draft.negative} onChange={(e) => openImageDraft({ ...draft, negative: e.target.value })} />
      </label>
      <button className="gold-btn" disabled={imageBusy} onClick={() => void generateDraftImage()}>
        {imageBusy ? 'Generating…' : 'Generate image'}
      </button>
    </div>
  )
}
