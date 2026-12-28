// Map colouring: areas are put in up to five classes holding about equal numbers of areas, light (low) to dark (high), or the
// other way round where a low value is the good one.

/** One hue, light to dark; orange so that it cannot be read as water or park. */
export const RAMP = ['#f8c9a0', '#ee9d63', '#d9722f', '#b0520f', '#7a3606']
export const NO_VALUE = '#8d9096'

/** A block group that is not ranked: near white, far paler than any score colour, under grey hatching and outlined. */
export const UNRANKED = '#fdfdfc'
/** A block group whose crime figure is missing or misleading, under the hatching. */
export const MUTED = '#d6d4cd'

export type ClassInfo = { colour: string; min: number; max: number }

export function classify(values: (number | null)[], lowIsDark = false): { classes: ClassInfo[]; colourOf: (v: number | null) => string | null } {
  const ramp = lowIsDark ? [...RAMP].reverse() : RAMP
  const sorted = values.filter((v): v is number => v !== null).sort((a, b) => a - b)
  if (!sorted.length) return { classes: [], colourOf: () => null }
  // Upper bound of each class; equal bounds collapse, so ties never split between two colours.
  const bounds = [...new Set(RAMP.map((_, i) => sorted[Math.ceil(((i + 1) * sorted.length) / RAMP.length) - 1]))]
  const step = bounds.length === 1 ? 0 : (RAMP.length - 1) / (bounds.length - 1)
  const colours = bounds.map((_, i) => ramp[bounds.length === 1 ? 2 : Math.round(i * step)])
  // A value beyond the top bound (one not compared) takes the last class.
  const classOf = (v: number) => {
    const at = bounds.findIndex((b) => v <= b)
    return at < 0 ? bounds.length - 1 : at
  }
  const classes = bounds.map((max, i) => ({ colour: colours[i], max, min: sorted.find((v) => classOf(v) === i)! }))
  return { classes, colourOf: (v) => (v === null ? null : colours[classOf(v)]) }
}
