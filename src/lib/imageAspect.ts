export const XAI_ASPECT_RATIOS = [
  '1:1',
  '16:9',
  '9:16',
  '4:3',
  '3:4',
  '3:2',
  '2:3',
  '2:1',
  '1:2',
  '19.5:9',
  '9:19.5',
  '20:9',
  '9:20',
  '21:9',
  '5:2',
] as const

export type XaiAspectRatio = (typeof XAI_ASPECT_RATIOS)[number]

function ratioValue(label: string): number {
  const [w, h] = label.split(':').map(Number)
  return w / h
}

export function nearestXaiAspectRatio(width: number, height: number): XaiAspectRatio {
  const target = (Number(width) || 1) / (Number(height) || 1)
  let best: XaiAspectRatio = '1:1'
  let bestDelta = Infinity
  for (const label of XAI_ASPECT_RATIOS) {
    const delta = Math.abs(Math.log(ratioValue(label)) - Math.log(target))
    if (delta < bestDelta) {
      best = label
      bestDelta = delta
    }
  }
  return best
}

export function xaiResolutionForSize(width: number, height: number): '1k' | '2k' {
  return Math.max(width, height) >= 1400 ? '2k' : '1k'
}

export function buildXaiImagePayload(options: {
  model: string
  prompt: string
  width: number
  height: number
  extra?: Record<string, unknown>
}): Record<string, unknown> {
  const extra = { ...(options.extra ?? {}) }
  delete extra.size
  delete extra.style
  delete extra.width
  delete extra.height
  delete extra.negative_prompt
  return {
    model: options.model,
    prompt: options.prompt,
    n: 1,
    response_format: 'b64_json',
    aspect_ratio: nearestXaiAspectRatio(options.width, options.height),
    resolution: xaiResolutionForSize(options.width, options.height),
    ...extra,
  }
}
