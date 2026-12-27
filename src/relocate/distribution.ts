// Where one block group's figure falls among all of them. Pure functions, tested with the node tests.

export type Histogram = {
  /** How many figures fall in each bar, lowest first. With `over`, the last bar is everything above `high`. */
  counts: number[]
  low: number
  high: number
  over: boolean
  /** The bar a figure falls in. */
  bin: (value: number) => number
  /** A figure's place along the bars, 0 (left edge) to 1. */
  at: (value: number) => number
}

/** The value this share of the figures are at or below. */
export function quantile(values: number[], share: number): number {
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(share * sorted.length) - 1))]
}

/**
 * `bins` equal bars from the lowest figure to the highest. With `keep` (a share under 1), a long upper tail is gathered into one
 * more bar, so that it does not squeeze everything else into the first few.
 */
export function histogram(values: number[], bins: number, keep = 1): Histogram | null {
  if (!values.length) return null
  const low = values.reduce((a, b) => Math.min(a, b))
  const top = values.reduce((a, b) => Math.max(a, b))
  const high = quantile(values, keep)
  const over = top > high
  const total = bins + (over ? 1 : 0)
  const width = (high - low) / bins
  const bin = (v: number) => (over && v > high ? bins : width > 0 ? Math.min(bins - 1, Math.max(0, Math.floor((v - low) / width))) : 0)
  const at = (v: number) =>
    over && v > high ? (bins + 0.5) / total : high > low ? (Math.min(1, Math.max(0, (v - low) / (high - low))) * bins) / total : 0.5 / total
  const counts = new Array<number>(total).fill(0)
  for (const v of values) counts[bin(v)]++
  return { counts, low, high, over, bin, at }
}
