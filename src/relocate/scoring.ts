// Ranking and flags. Pure functions of a city file, so the node tests run them directly.
import { MEASURE_COLOURS } from './palette.ts'
import { memberOf } from './region.ts'
import { LEVELS, type Area, type CityData, type Level } from './types.ts'

export type MeasureId = 'crime' | 'schools' | 'parks' | 'groceries' | 'food' | 'price' | 'commute' | 'everyday' | 'walkability' | 'transit' | 'tree_cover' | 'hazards'
/** A measure not named weighs nothing. */
export type Weights = Partial<Record<MeasureId, number>>

export type Measure = { id: MeasureId; label: string; short: string; petal: string; lowerIsBetter: boolean; weight: number; on: boolean }

/** Every measure, as the pipeline's scoring.py lists them. `weight` and `on` are the defaults where a city file states none. */
export const MEASURES: Measure[] = [
  { id: 'crime', label: 'Low crime', short: 'crime', petal: 'Crime', lowerIsBetter: true, weight: 3, on: true },
  { id: 'schools', label: 'Schools', short: 'schools', petal: 'Schools', lowerIsBetter: true, weight: 3, on: true },
  { id: 'parks', label: 'Parks', short: 'parks', petal: 'Parks', lowerIsBetter: false, weight: 2, on: true },
  { id: 'groceries', label: 'Groceries', short: 'groceries', petal: 'Groceries', lowerIsBetter: false, weight: 1, on: true },
  { id: 'food', label: 'Places to eat', short: 'places to eat', petal: 'Food', lowerIsBetter: false, weight: 1, on: true },
  { id: 'price', label: 'Lower home price', short: 'home price', petal: 'Low price', lowerIsBetter: true, weight: 2, on: true },
  { id: 'commute', label: 'Commute time', short: 'commute', petal: 'Commute', lowerIsBetter: true, weight: 2, on: true },
  { id: 'everyday', label: 'Everyday places', short: 'everyday places', petal: 'Everyday places', lowerIsBetter: false, weight: 1, on: false },
  { id: 'walkability', label: 'Walkability', short: 'walkability', petal: 'Walkability', lowerIsBetter: false, weight: 1, on: true },
  { id: 'transit', label: 'Transit access', short: 'transit', petal: 'Transit', lowerIsBetter: false, weight: 1, on: false },
  { id: 'tree_cover', label: 'Tree cover', short: 'tree cover', petal: 'Trees', lowerIsBetter: false, weight: 1, on: false },
  { id: 'hazards', label: 'Low natural hazards', short: 'hazards', petal: 'Low hazards', lowerIsBetter: true, weight: 1, on: false },
]

export const DEFAULT_WEIGHTS: Weights = Object.fromEntries(MEASURES.filter((m) => m.on).map((m) => [m.id, m.weight]))
export const MAX_WEIGHT = 5
/** Areas with fewer residents than this are not ranked. */
export const MIN_RANKED_RESIDENTS = 300
export const CRIME_HIGH_TIMES = 3

/** A region whose school results are not in yet: its schools are listed, never ranked. */
export const ranksPending = (data: CityData): boolean => data.members !== undefined && data.layers.school_results?.available === false

/** Whether a city can rank by a measure: it may lack it, or have it about the same everywhere. */
export type MeasureState = 'ok' | 'unavailable' | 'flat'
export function measureState(data: CityData, id: MeasureId): MeasureState {
  if (id === 'schools' && ranksPending(data)) return 'unavailable'
  if (!data.measures) return 'ok'
  const stated = data.measures.find((m) => m.id === id)
  if (!stated?.available) return 'unavailable'
  return stated.about_the_same_everywhere ? 'flat' : 'ok'
}

export type LevelResult = {
  level: Level
  /** The assigned schools' state positions ("top N%", lower is better), averaged by resident share. Null when none is ranked. */
  value: number | null
  /** The assigned shares as published, added up. It can be over 1 (overlapping areas) or under it (very small shares are left out). */
  shareTotal: number
  /** Assigned schools that could not be counted (unranked, or no share). */
  missing: string[]
}

/**
 * One figure per level from each school's state position, weighted by resident share; the shares are normalised to 100%.
 * Where a level has only a district's list, it is the plain average of the listed schools.
 */
export function schoolLevels(area: Area): LevelResult[] {
  if (!area.schools) return []
  return LEVELS.map((level) => {
    let sum = 0
    let counted = 0
    let shareTotal = 0
    const missing: string[] = []
    const assigned = area.schools![level].filter((s) => !s.district_list)
    const listed = assigned.length ? [] : area.schools![level]
    for (const school of listed) {
      if (school.state_top_percent === null) missing.push(school.name)
      else {
        sum += school.state_top_percent
        counted += 1
      }
    }
    for (const school of assigned) {
      shareTotal += school.resident_share ?? 0
      if (!school.resident_share || school.state_top_percent === null) {
        missing.push(school.name)
        continue
      }
      sum += school.resident_share * school.state_top_percent
      counted += school.resident_share
    }
    return { level, value: counted > 0 ? sum / counted : null, shareTotal, missing }
  })
}

/** The school figure used for scoring and on the map: the mean of the levels that have one. Lower is better. */
export function schoolValue(area: Area): number | null {
  const values = schoolLevels(area).flatMap((l) => (l.value === null ? [] : [l.value]))
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null
}

export function measureValue(area: Area, id: MeasureId): number | null {
  switch (id) {
    case 'crime':
      return area.crime?.per_1000_residents ?? null
    case 'schools':
      return schoolValue(area)
    case 'parks':
      return area.park_access_share
    case 'groceries':
      return area.grocery_access_share
    case 'food':
      return area.food_nearby
    case 'price':
      return area.home_value_usd
    case 'commute':
      return area.commute_minutes ?? null
    case 'everyday':
      return area.everyday_places ?? null
    case 'walkability':
      return area.walkability ?? null
    case 'transit':
      return area.transit_stops ?? null
    case 'tree_cover':
      return area.tree_cover_share ?? null
    case 'hazards':
      return area.hazard_loss_percentile ?? null
  }
}

/** Where a value stands among the others, 0 (lowest) to 1 (highest); ties share the middle of their places. */
export function percentileRank(value: number, all: number[]): number {
  if (all.length < 2) return 0.5
  let less = 0
  let equal = 0
  for (const v of all) {
    if (v < value) less++
    else if (v === value) equal++
  }
  return (less + (equal - 1) / 2) / (all.length - 1)
}

/** `percentileRank` against values already in ascending order. */
export function sortedRank(value: number, sorted: number[]): number {
  if (sorted.length < 2) return 0.5
  const first = (above: (v: number) => boolean) => {
    let low = 0
    let high = sorted.length
    while (low < high) {
      const mid = (low + high) >> 1
      if (above(sorted[mid])) high = mid
      else low = mid + 1
    }
    return low
  }
  const less = first((v) => v >= value)
  const equal = first((v) => v > value) - less
  return (less + (equal - 1) / 2) / (sorted.length - 1)
}

export type Ranked = { area: Area; index: number; score: number; missing: MeasureId[] }
export type Unranked = { area: Area; index: number; reason: string }

/** The measures that count with these weights. */
export const weightedMeasures = (weights: Weights) => MEASURES.filter((m) => (weights[m.id] ?? 0) > 0)

/** The rank a missing figure is scored as: the middle of the city. */
export const AVERAGE_RANK = 0.5

const pooled = new WeakMap<CityData, Map<MeasureId, number[]>>()
/** Each measure's figures among the block groups that can be ranked, in order. Worked out once per file. */
function pools(data: CityData): Map<MeasureId, number[]> {
  let found = pooled.get(data)
  if (!found) {
    const eligible = data.areas.filter((a) => a.population !== null && a.population >= MIN_RANKED_RESIDENTS)
    found = new Map(MEASURES.map((m) => [m.id, eligible.flatMap((a) => measureValue(a, m.id) ?? []).sort((a, b) => a - b)]))
    pooled.set(data, found)
  }
  return found
}

/** The percentile a block group is scored on: the share of ranked block groups it stands above, 1 always the good end. */
export function goodness(data: CityData, area: Area, id: MeasureId): number | null {
  const value = measureValue(area, id)
  if (value === null) return null
  const p = sortedRank(value, pools(data).get(id)!)
  return MEASURES.find((m) => m.id === id)!.lowerIsBetter ? 1 - p : p
}

/** One petal of the fingerprint. `missing` has no figure (and is scored as average); `off` is not in the score at all. */
export type Petal = { id: MeasureId; label: string; colour: string; state: 'value' | 'missing' | 'off'; good: number | null }

/** One petal per measure shown, for a block group or for several (a whole neighborhood), averaged by residents as the score is. */
export function fingerprint(data: CityData, areas: Area[], weights: Weights, shown: MeasureId[] = MEASURES.filter((m) => m.id in weights).map((m) => m.id)): Petal[] {
  return MEASURES.filter((m) => shown.includes(m.id)).map(({ id, petal: label }) => {
    const colour = MEASURE_COLOURS[id]
    if (measureState(data, id) !== 'ok' || !weights[id]) return { id, label, colour, state: 'off', good: null }
    const found = areas.map((a) => ({ good: goodness(data, a, id), residents: a.population ?? 0 }))
    if (found.every((f) => f.good === null)) return { id, label, colour, state: 'missing', good: null }
    const total = found.reduce((sum, f) => sum + f.residents, 0)
    const good =
      found.length === 1 || total <= 0 ? (found[0].good ?? AVERAGE_RANK) : found.reduce((sum, f) => sum + (f.good ?? AVERAGE_RANK) * f.residents, 0) / total
    return { id, label, colour, state: 'value', good }
  })
}

/** The weighted mean of percentile ranks within the city, 0 to 100. A figure an area lacks counts as the city average and is listed. */
export function rank(data: CityData, weights: Weights): { ranked: Ranked[]; unranked: Unranked[] } {
  const unranked: Unranked[] = []
  const eligible: { area: Area; index: number }[] = []
  data.areas.forEach((area, index) => {
    if (area.population === null) unranked.push({ area, index, reason: 'no population figure' })
    else if (area.population < MIN_RANKED_RESIDENTS) unranked.push({ area, index, reason: `under ${MIN_RANKED_RESIDENTS} residents` })
    else eligible.push({ area, index })
  })
  // As in scoring.py: a measure the city lacks, has no value of, or has about the same everywhere is left out.
  const measures = weightedMeasures(weights).filter((m) => measureState(data, m.id) === 'ok' && pools(data).get(m.id)!.length > 0)
  const ranked: Ranked[] = []
  for (const { area, index } of eligible) {
    let sum = 0
    let total = 0
    const missing: MeasureId[] = []
    for (const m of measures) {
      const good = goodness(data, area, m.id)
      if (good === null) missing.push(m.id)
      sum += weights[m.id]! * (good ?? AVERAGE_RANK)
      total += weights[m.id]!
    }
    if (total > 0) ranked.push({ area, index, score: (100 * sum) / total, missing })
    else unranked.push({ area, index, reason: 'no priorities set' })
  }
  ranked.sort((a, b) => b.score - a.score || a.area.id.localeCompare(b.area.id))
  return { ranked, unranked }
}

export function median(values: number[]): number | null {
  if (!values.length) return null
  const s = [...values].sort((a, b) => a - b)
  const mid = Math.floor(s.length / 2)
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2
}

/** The median of every block group crime rate the city has (those under 300 residents have none). */
export const crimeMedian = (data: CityData): number | null => median(data.areas.flatMap((a) => a.crime?.per_1000_residents ?? []))

/** Whether the rate is so far above the rest that visitors likely explain it. */
export function crimeVisitors(area: Area, cityMedian: number | null): boolean {
  const rate = area.crime?.per_1000_residents ?? null
  return rate !== null && cityMedian !== null && rate > CRIME_HIGH_TIMES * cityMedian
}

/** Why an area has no crime figure or rate; null when it has a rate. */
export function crimeGap(data: CityData, area: Area): string | null {
  if (!data.layers.crime.available) return data.layers.crime.note ?? 'This city file has no crime data.'
  const member = memberOf(data, area.neighborhood)
  if (member && !member.crime.available) return `No crime figure for ${member.name}. ${member.crime.note ?? ''}`
  if (member && !area.crime && !member.crime.block_groups && member.crime.offenses !== null)
    return `No figure for this block group: ${member.name} publishes no locations, only a city total of ${member.crime.offenses.toLocaleString('en-US')} offenses in ${member.crime.year}.`
  if (!area.crime) return 'No figure: the police records could not place offenses in this block group.'
  if (area.crime.per_1000_residents === null)
    return `No rate: with fewer than ${MIN_RANKED_RESIDENTS} residents a per-resident rate would be meaningless. The counts are shown.`
  return null
}

/** Chance that two residents picked at random are in different groups. Shown on the map and in profiles; never scored. */
export function diversity(area: Area): number | null {
  if (!area.demographics) return null
  const shares = Object.values(area.demographics)
  if (!shares.length || shares.some((v) => v === null)) return null
  const total = (shares as number[]).reduce((a, b) => a + b, 0)
  if (total <= 0) return null
  return 1 - (shares as number[]).reduce((a, v) => a + (v / total) ** 2, 0)
}
