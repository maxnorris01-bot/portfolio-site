// The fingerprint's shapes and words, apart from its components.
import type { Petal } from './scoring.ts'

/** Half a petal's angle as a share of its step round the wheel: the rest of the step is the gap. */
export const SPREAD = 0.45

const point = (radius: number, degrees: number) => {
  const a = ((degrees - 90) * Math.PI) / 180
  return `${(radius * Math.cos(a)).toFixed(2)},${(radius * Math.sin(a)).toFixed(2)}`
}

/** A sector from the inner to the outer radius, centred on `at` degrees clockwise from the top. */
export function sector(inner: number, outer: number, at: number, half: number): string {
  const [from, to] = [at - half, at + half]
  return `M${point(inner, from)}L${point(outer, from)}A${outer},${outer} 0 0 1 ${point(outer, to)}L${point(inner, to)}A${inner},${inner} 0 0 0 ${point(inner, from)}Z`
}

export const petalText = (p: Petal) => (p.state === 'value' ? String(Math.round(p.good! * 100)) : p.state === 'missing' ? 'no data' : 'left out')
