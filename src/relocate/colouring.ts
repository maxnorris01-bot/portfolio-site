// The colour of every block group. With `inView`, the block groups of a searched region, the scale is drawn from those alone and
// the rest are left clear, so they show as outlines.
import { classify, MUTED, NO_VALUE, UNRANKED, type ClassInfo } from './classes.ts'
import { scoreScale, type ScoreSet } from './palette.ts'
import type { ColourBy } from './format.ts'
import { crimeMedian, crimeVisitors, diversity, measureValue, MIN_RANKED_RESIDENTS, type Ranked } from './scoring.ts'
import type { CityData } from './types.ts'

export const CLEAR = 'rgba(0, 0, 0, 0)'

/** Why a block group is muted and hatched in the crime view. */
export type Hatch = 'small' | 'visitors' | null

export type Colouring = { values: (number | null)[]; colours: string[]; classes: ClassInfo[]; range: [number, number]; hatched: Hatch[] }

export function colourAreas(data: CityData, ranked: Ranked[], colourBy: ColourBy, inView: Set<number> | null, set: ScoreSet = 'standard'): Colouring {
  const compared = (index: number) => !inView || inView.has(index)
  if (colourBy === 'score') {
    // Coloured by where the score sits between the lowest and highest compared.
    const scores = new Map(ranked.map((r) => [r.index, r.score]))
    const pool = ranked.filter((r) => compared(r.index)).map((r) => r.score)
    const low = pool.length ? Math.min(...pool) : 0
    const high = pool.length ? Math.max(...pool) : 0
    const values = data.areas.map((_, i) => scores.get(i) ?? null)
    const scale = scoreScale(pool, set)
    const colours = values.map((v, i) => (!compared(i) ? CLEAR : v === null ? UNRANKED : scale(v)))
    return { values, colours, classes: [], range: [low, high], hatched: values.map(() => null) }
  }
  const values = data.areas.map((area) => {
    if (colourBy === 'rent') return area.median_rent_usd
    if (colourBy === 'diversity') return diversity(area)
    return measureValue(area, colourBy)
  })
  const median = colourBy === 'crime' ? crimeMedian(data) : null
  const hatched = data.areas.map((area, i): Hatch => {
    if (colourBy !== 'crime' || !compared(i)) return null
    if (area.population !== null && area.population < MIN_RANKED_RESIDENTS) return 'small'
    return crimeVisitors(area, median) ? 'visitors' : null
  })
  // A school position is "top N%", so there the low numbers are the dark, better ones. Hatched figures do not set the classes.
  const { classes, colourOf } = classify(values.filter((_, i) => compared(i) && !hatched[i]), colourBy === 'schools')
  const colours = values.map((v, i) => (!compared(i) ? CLEAR : hatched[i] ? MUTED : v === null ? NO_VALUE : (colourOf(v) ?? NO_VALUE)))
  return { values, colours, classes, range: [0, 0], hatched }
}
