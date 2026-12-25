export function uid(prefix = 'id'): string {
  const rand = crypto.getRandomValues(new Uint32Array(2))
  return `${prefix}_${rand[0]!.toString(16)}${rand[1]!.toString(16)}`
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n))
}

export function abilityMod(score: number): number {
  return Math.floor((score - 10) / 2)
}

export function formatMod(score: number): string {
  const mod = abilityMod(score)
  return mod >= 0 ? `+${mod}` : `${mod}`
}
