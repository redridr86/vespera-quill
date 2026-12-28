import { XAI_ASPECT_RATIOS, nearestXaiAspectRatio, sizeForXaiChoice, xaiResolutionForSize, xaiRequestLabel } from '../lib/imageAspect'
import { XAI_SIZE_HINT } from '../lib/illustrator/size'

/**
 * Explains what xAI will really produce for a pixel size, and optionally lets
 * the user pick xAI-native options (aspect ratio + 1K/2K).
 */
export function XaiSizeNote({
  width,
  height,
  onPick,
}: {
  width: number
  height: number
  onPick?: (size: { width: number; height: number }) => void
}) {
  const resolution = xaiResolutionForSize(width, height)
  const aspect = nearestXaiAspectRatio(width, height)
  return (
    <div className="xai-size-note" data-testid="xai-size-note">
      <div className="small muted" data-testid="xai-size-hint">{XAI_SIZE_HINT}</div>
      <div className="small muted" data-testid="xai-actual-result">
        xAI will be asked for {xaiRequestLabel(width, height)}.{' '}
        The saved image keeps the size xAI returns, which can differ from {width}×{height}.
      </div>
      {onPick ? (
        <div className="grid-2">
          <label className="field">xAI aspect ratio
            <select data-testid="xai-aspect-choice" value={aspect} onChange={(e) => onPick(sizeForXaiChoice(e.target.value, resolution))}>
              {XAI_ASPECT_RATIOS.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label className="field">xAI resolution
            <select data-testid="xai-resolution-choice" value={resolution} onChange={(e) => onPick(sizeForXaiChoice(aspect, e.target.value === '2k' ? '2k' : '1k'))}>
              <option value="1k">1K</option>
              <option value="2k">2K</option>
            </select>
          </label>
        </div>
      ) : null}
    </div>
  )
}
