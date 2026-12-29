import type { MeasureId } from './scoring.ts'
import type { Area } from './types.ts'

export const percent = (v: number) => `${Math.round(v * 100)}%`
export const dollars = (v: number) => `$${v.toLocaleString('en-US')}`
/** Offense counts can be fractions: one near an edge is split between its sides. */
export const count = (v: number) => v.toLocaleString('en-US', { maximumFractionDigits: 1 })

export const NO_NEIGHBORHOOD = 'Outside the neighborhoods'
/** How a block group is referred to everywhere: "Neighborhood · near ...". */
export const areaTitle = (area: Pick<Area, 'neighborhood' | 'name'>) => [area.neighborhood ?? NO_NEIGHBORHOOD, area.name].filter(Boolean).join(' · ')

export type ColourBy = 'score' | MeasureId | 'rent' | 'diversity'

export const colourOptions: { id: ColourBy; label: string; unit: string; format: (v: number) => string }[] = [
  { id: 'score', label: 'Your score', unit: '', format: (v) => v.toFixed(1) },
  { id: 'crime', label: 'Crime rate', unit: 'Offenses per 1,000 residents', format: (v) => String(Math.round(v)) },
  { id: 'schools', label: 'Schools', unit: 'State position of assigned schools; darker is better', format: (v) => `top ${Math.round(v)}%` },
  { id: 'parks', label: 'Parks', unit: 'Residents within 500 m of a park', format: percent },
  { id: 'groceries', label: 'Groceries', unit: 'Residents within 1 km of a grocery', format: percent },
  { id: 'food', label: 'Places to eat', unit: 'Places within 800 m, average resident', format: (v) => String(Math.round(v)) },
  { id: 'price', label: 'Home value', unit: 'Survey estimate for the block group', format: (v) => `$${Math.round(v / 1000)}k` },
  { id: 'commute', label: 'Commute time', unit: 'Typical minutes to work, survey estimate', format: (v) => `${Math.round(v)} min` },
  { id: 'everyday', label: 'Everyday places', unit: 'Places within 800 m, average resident', format: (v) => String(Math.round(v)) },
  { id: 'walkability', label: 'Walkability', unit: 'EPA index, 1 to 20; higher is more walkable', format: (v) => v.toFixed(1) },
  { id: 'transit', label: 'Transit access', unit: 'Stops within 800 m, average resident', format: (v) => String(Math.round(v)) },
  { id: 'tree_cover', label: 'Tree cover', unit: 'Share of land under tree canopy', format: percent },
  { id: 'hazards', label: 'Natural hazards', unit: 'US percentile of expected loss, by census tract; lower is better', format: (v) => String(Math.round(v)) },
  { id: 'rent', label: 'Rent', unit: 'Monthly, survey estimate for the block group', format: (v) => dollars(Math.round(v)) },
  { id: 'diversity', label: 'Diversity', unit: 'Chance two residents differ in group', format: percent },
]

/** A legend class: "3–5", or "top 4–8%" rather than "top 4%–top 8%". */
export function rangeLabel(option: (typeof colourOptions)[number], min: number, max: number): string {
  const [low, high] = [option.format(min), option.format(max)]
  if (low === high) return low
  return option.id === 'schools' ? `top ${Math.round(min)}–${Math.round(max)}%` : `${low}–${high}`
}

/** 1 → "1st", 12 → "12th", 23 → "23rd". */
export function ordinal(n: number): string {
  const teen = n % 100 >= 11 && n % 100 <= 13
  return `${n}${(!teen && ['th', 'st', 'nd', 'rd'][n % 10]) || 'th'}`
}
