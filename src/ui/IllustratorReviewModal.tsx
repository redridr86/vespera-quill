import { useAppStore } from '../store'
import { reviewDialogModel } from '../lib/illustrator/review'
import { resolveIllustratorSettings } from '../lib/illustrator/defaults'
import { XAI_SIZE_HINT } from '../lib/illustrator/size'
import { xaiRequestLabel } from '../lib/imageAspect'

export function IllustratorReviewModal() {
  const draft = useAppStore((s) => s.illustratorReview)
  const imageBusy = useAppStore((s) => s.imageBusy)
  const setIllustratorReview = useAppStore((s) => s.setIllustratorReview)
  const confirmIllustratorReview = useAppStore((s) => s.confirmIllustratorReview)
  const cancelIllustratorReview = useAppStore((s) => s.cancelIllustratorReview)
  const connectors = useAppStore((s) => s.connectors)
  const illustrator = useAppStore((s) => s.illustrator)
  const chats = useAppStore((s) => s.chats)
  const activeChatId = useAppStore((s) => s.activeChatId)
  if (!draft) return null
  const model = reviewDialogModel(draft)
  const chat = chats.find((item) => item.id === activeChatId)
  const resolved = resolveIllustratorSettings(illustrator, chat?.illustrator)
  const image = (resolved.imageConnectorId ? connectors.find((item) => item.id === resolved.imageConnectorId) : undefined)
    ?? connectors.find((item) => item.id === 'image-primary')
    ?? connectors.find((item) => item.kind === 'image')
  const xaiLabel = image?.provider === 'xai-image'
    ? `xAI ${xaiRequestLabel(draft.width, draft.height)}`
    : ''
  return (
    <div data-testid="illustrator-review-dialog">
      <p className="small muted">{model.subtitle}</p>
      <div className="toolbar" style={{ justifyContent: 'space-between' }}>
        <b>Scene illustration</b>
        <span className="small muted" data-testid="illustrator-review-size">{model.sizeLabel}{xaiLabel ? ` · ${xaiLabel}` : ''}</span>
      </div>
      {xaiLabel ? <div className="small muted" data-testid="illustrator-review-xai-hint">{XAI_SIZE_HINT}</div> : null}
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
