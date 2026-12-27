import { useAppStore } from '../store'
import { reviewDialogModel } from '../lib/illustrator/review'

export function IllustratorReviewModal() {
  const draft = useAppStore((s) => s.illustratorReview)
  const imageBusy = useAppStore((s) => s.imageBusy)
  const setIllustratorReview = useAppStore((s) => s.setIllustratorReview)
  const confirmIllustratorReview = useAppStore((s) => s.confirmIllustratorReview)
  const cancelIllustratorReview = useAppStore((s) => s.cancelIllustratorReview)
  if (!draft) return null
  const model = reviewDialogModel(draft)
  return (
    <div data-testid="illustrator-review-dialog">
      <p className="small muted">{model.subtitle}</p>
      <div className="toolbar" style={{ justifyContent: 'space-between' }}>
        <b>Scene illustration</b>
        <span className="small muted">{model.sizeLabel}</span>
      </div>
      <label className="field">Prompt
        <textarea
          data-testid="illustrator-review-prompt"
          rows={8}
          value={draft.prompt}
          onChange={(e) => setIllustratorReview({ ...draft, prompt: e.target.value })}
        />
      </label>
      <div className="small muted">{model.promptChars} chars</div>
      <label className="field">Negative prompt
        <textarea
          data-testid="illustrator-review-negative"
          rows={4}
          value={draft.negativePrompt}
          onChange={(e) => setIllustratorReview({ ...draft, negativePrompt: e.target.value })}
        />
      </label>
      <div className="small muted">{model.readyLabel}</div>
      <div className="toolbar" style={{ justifyContent: 'flex-end', marginTop: 12 }}>
        <button className="chip" data-testid="illustrator-review-cancel" onClick={() => cancelIllustratorReview()}>Cancel</button>
        <button className="gold-btn" data-testid="illustrator-review-generate" disabled={imageBusy} onClick={() => void confirmIllustratorReview()}>
          {imageBusy ? 'Generating…' : 'Generate'}
        </button>
      </div>
    </div>
  )
}
