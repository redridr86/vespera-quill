import { IMAGE_SIZE_PRESETS, normalizeImageSize, presetIdFor } from '../lib/imageSize'

export function ImageSizeSelector({
  width,
  height,
  onChange,
  snapTo64 = true,
}: {
  width: number
  height: number
  onChange: (size: { width: number; height: number }) => void
  snapTo64?: boolean
}) {
  const preset = presetIdFor(width, height)
  return (
    <div className="image-size-selector">
      <label className="field">Image Size
        <select
          value={preset}
          onChange={(e) => {
            const next = IMAGE_SIZE_PRESETS.find((item) => item.id === e.target.value)
            if (next) onChange({ width: next.width, height: next.height })
          }}
        >
          {IMAGE_SIZE_PRESETS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
          <option value="custom">Custom</option>
        </select>
      </label>
      <div className="grid-2">
        <label className="field">Width
          <input type="number" min={64} max={1440} step={64} value={width} onChange={(e) => onChange(normalizeImageSize(Number(e.target.value), height, snapTo64))} />
        </label>
        <label className="field">Height
          <input type="number" min={64} max={1440} step={64} value={height} onChange={(e) => onChange(normalizeImageSize(width, Number(e.target.value), snapTo64))} />
        </label>
      </div>
      <div className="small muted">Up to 1440×1440. Diffusion models snap to multiples of 64.</div>
    </div>
  )
}
