// What a closed row of an area's profile says: a few words, its figures or a stated threshold against the region's median, and
// the one short line that changes how they read. Pure functions of a city file, tested with the node tests.
import type { CityInfo } from '../data/relocate.ts'
import { demographicLabels } from '../data/relocate.ts'
import { count, dollars, percent } from './format.ts'
import { memberOf, wholeWord } from './region.ts'
import { crimeMedian, crimeVisitors, measureValue, median, ranksPending, schoolValue, type MeasureId } from './scoring.ts'
import type { Area, CityData, School } from './types.ts'

/** The measures that each have a row of their own, under their own name. */
export type FurtherId = 'commute' | 'everyday' | 'walkability' | 'transit' | 'tree_cover' | 'hazards'
export const FURTHER: FurtherId[] = ['commute', 'everyday', 'walkability', 'transit', 'tree_cover', 'hazards']
export const isFurther = (id: SectionId): id is FurtherId => (FURTHER as string[]).includes(id)
export type SectionId = 'crime' | 'schools' | 'reach' | 'food' | 'housing' | FurtherId | 'people'

/** How far from the median still counts as near it: a share of the median, percentage points of residents, or of a state position. */
export const NEAR = { crime: 0.25, school: 10 }
/** A school position is "well" above typical at under 1/WELL of the median "top N%", and "well" below at over WELL times it. */
export const WELL = 2
/** A park or grocery is "within reach" when at least this share of residents has one. */
export const REACH = 0.5

export type Spread = { min: number; median: number; max: number }
export type Stats = {
  crime: number | null
  parks: number | null
  grocery: number | null
  food: number | null
  homeValue: Spread | null
  rent: Spread | null
  school: number | null
  further: Record<FurtherId, number | null>
}

const known = (data: CityData, value: (a: Area) => number | null) => data.areas.flatMap((a) => value(a) ?? [])

function spread(values: number[]): Spread | null {
  const mid = median(values)
  return mid === null ? null : { min: values.reduce((a, b) => Math.min(a, b)), median: mid, max: values.reduce((a, b) => Math.max(a, b)) }
}

const cache = new WeakMap<CityData, Stats>()
/** Medians and ranges over every block group of the file that has the figure. Worked out once per file. */
export function statsOf(data: CityData): Stats {
  let stats = cache.get(data)
  if (!stats) {
    stats = {
      crime: crimeMedian(data),
      parks: median(known(data, (a) => a.park_access_share)),
      grocery: median(known(data, (a) => a.grocery_access_share)),
      food: median(known(data, (a) => a.food_nearby)),
      homeValue: spread(known(data, (a) => a.home_value_usd)),
      rent: spread(known(data, (a) => a.median_rent_usd)),
      school: median(known(data, schoolValue)),
      further: Object.fromEntries(FURTHER.map((id) => [id, median(known(data, (a) => measureValue(a, id)))])) as Record<FurtherId, number | null>,
    }
    cache.set(data, stats)
  }
  return stats
}

export type Side = 'above' | 'near' | 'below'
/** Near is within `tolerance` of the median, as a share of the median. */
export const byRatio = (value: number, mid: number, tolerance: number): Side =>
  value > mid * (1 + tolerance) ? 'above' : value < mid * (1 - tolerance) ? 'below' : 'near'
/** Near is within `tolerance` of the median, in the value's own units. */
export const byDifference = (value: number, mid: number, tolerance: number): Side =>
  value - mid > tolerance + 1e-9 ? 'above' : mid - value > tolerance + 1e-9 ? 'below' : 'near'

/** A rate as a row gives it. */
const rounded = (v: number) => (v < 0.5 ? 'under 1' : count(Math.round(v)))

/** A level where the district's own data gives some addresses more than one school. */
export function sharedLevels(area: Area): { level: string; count: number; district: string | null }[] {
  return Object.entries(area.schools ?? {}).flatMap(([level, rows]) => {
    const assigned = (rows as School[]).filter((s) => !s.district_list)
    const total = assigned.reduce((sum, s) => sum + (s.resident_share ?? 0), 0)
    const district = assigned[0]?.district
    return assigned.length > 1 && total > 1.05 ? [{ level, count: assigned.length, district: district === 'Los Angeles Unified' ? 'LAUSD' : (district ?? null) }] : []
  })
}

/** Minutes either side of the median commute that still count as typical. */
export const NEAR_MINUTES = 3

/** The EPA's own four classes of its National Walkability Index, 1 to 20. */
const walk = (v: number) =>
  v > 15.25 ? 'Among the most walkable in the US' : v > 10.5 ? 'Above the US average for walking' : v > 5.75 ? 'Below the US average for walking' : 'Among the least walkable in the US'

const several = (v: number, one: string, many: string) => (v <= 0 ? `No ${many}` : v < 1 ? `Under 1 ${one}` : Math.round(v) === 1 ? `1 ${one}` : `${count(Math.round(v))} ${many}`)

const NO_FIGURE: Record<FurtherId, string> = {
  commute: 'No commute figure',
  everyday: 'No everyday places figure',
  walkability: 'No walkability figure',
  transit: 'No transit figure',
  tree_cover: 'No tree cover figure',
  hazards: 'No hazard figure',
}

function further(data: CityData, area: Area, id: FurtherId): string {
  const value = measureValue(area, id)
  if (value === null) return NO_FIGURE[id]
  switch (id) {
    case 'commute': {
      const mid = statsOf(data).further.commute
      const words = mid === null ? '' : `, ${{ above: 'longer than', near: 'about', below: 'shorter than' }[byDifference(value, mid, NEAR_MINUTES)]} typical`
      return `${Math.round(value)} min to work${words}`
    }
    case 'everyday':
      return `${several(value, 'gym, cafe, clinic or the like', 'gyms, cafes, clinics and more')} within 800 m`
    case 'walkability':
      return walk(value)
    case 'transit':
      return `${several(value, 'stop', 'stops')} within 800 m`
    case 'tree_cover':
      return `${percent(value)} of the land under trees`
    case 'hazards':
      return `Expected loss above ${Math.round(value)}% of US tracts`
  }
}

/** A closed row's line under its title. `parts` are the parks and groceries filters shown. */
export function takeaway(data: CityData, area: Area, id: SectionId, parts: MeasureId[] = ['parks', 'groceries']): string {
  if (isFurther(id)) return further(data, area, id)
  const stats = statsOf(data)
  switch (id) {
    case 'crime': {
      const member = memberOf(data, area.neighborhood)
      if (!data.layers.crime.available || (member && !member.crime.available)) return 'No crime data here'
      if (!area.crime) return member && !member.crime.block_groups ? 'City total only, no local figure' : 'No crime figure here'
      const rate = area.crime.per_1000_residents
      if (rate === null || stats.crime === null) return 'Too few residents for a crime rate'
      const words = crimeVisitors(area, stats.crime) ? 'far above' : { above: 'above', near: 'about', below: 'below' }[byRatio(rate, stats.crime, NEAR.crime)]
      return `${rounded(rate)} per 1,000, ${words} typical`
    }
    case 'schools': {
      const rows = area.schools ? Object.values(area.schools).flat() : null
      if (!rows) return 'No school data'
      if (!rows.length) return 'No school listed here'
      if (ranksPending(data)) return 'Rank not yet available'
      const value = schoolValue(area)
      if (value === null || stats.school === null) return 'Schools are not ranked'
      // A state position is "top N%": the smaller number is the better one.
      const ahead = stats.school - value
      if (Math.abs(ahead) <= NEAR.school) return 'About typical'
      const side = ahead > 0 ? 'above' : 'below'
      const well = ahead > 0 ? value * WELL < stats.school : value > stats.school * WELL
      return well ? `Well ${side} typical` : `${side === 'above' ? 'Above' : 'Below'} typical`
    }
    case 'reach': {
      const [parks, grocery] = [area.park_access_share, area.grocery_access_share]
      if (parts.length === 1) {
        const [name, share] = parts[0] === 'parks' ? ['Parks', parks] : ['Groceries', grocery]
        return share === null ? `No ${name.toLowerCase()} figure` : `${name} ${share >= REACH ? 'within reach' : 'farther off'}`
      }
      if (parks === null && grocery === null) return 'No park or grocery figure'
      if (parks === null) return `No park figure, groceries ${grocery! >= REACH ? 'within reach' : 'farther off'}`
      if (grocery === null) return `Parks ${parks >= REACH ? 'within reach' : 'farther off'}, no grocery figure`
      if (parks >= REACH && grocery >= REACH) return 'Both within reach'
      if (parks >= REACH) return 'Parks within reach, groceries farther'
      return grocery >= REACH ? 'Groceries within reach, parks farther' : 'Both farther off'
    }
    case 'food':
      return area.food_nearby === null ? 'No dining figure' : `${count(Math.round(area.food_nearby))} within 800 m`
    case 'housing': {
      const [value, rent] = [area.home_value_usd, area.median_rent_usd]
      if (value === null && rent === null) return 'No home value or rent figure'
      return `${value === null ? 'No home value' : dollars(value)}, ${rent === null ? 'no rent figure' : `rent ${dollars(rent)}`}`
    }
    case 'people': {
      const largest = Object.entries(demographicLabels)
        .map(([key, label]) => ({ label: label.replace(' (any race)', ''), share: area.demographics?.[key] ?? 0 }))
        .filter((g) => g.share > 0)
        .sort((a, b) => b.share - a.share)
        .slice(0, 2)
      const who = largest.map((g) => `${percent(g.share)} ${g.label}`).join(', ')
      const residents = area.population === null ? 'No resident count' : `${count(area.population)} residents`
      return `${residents}${who ? `: ${who}` : ''}. Never scored.`
    }
  }
}

export const SCORED: Record<SectionId, MeasureId[]> = {
  crime: ['crime'],
  schools: ['schools'],
  reach: ['parks', 'groceries'],
  food: ['food'],
  housing: ['price'],
  commute: ['commute'],
  everyday: ['everyday'],
  walkability: ['walkability'],
  transit: ['transit'],
  tree_cover: ['tree_cover'],
  hazards: ['hazards'],
  people: [],
}

const share = (v: number) => (v > 0 && v < 0.01 ? 'under 1%' : percent(v))
/** What makes a row read differently, for its one short line. Fuller notes are in the open row. */
export function warnings(data: CityData, city: CityInfo, area: Area, id: SectionId, missing: MeasureId[]): string[] {
  const out: string[] = []
  if (id === 'crime') {
    const member = memberOf(data, area.neighborhood)
    if (data.layers.crime.available && (!member || member.crime.available) && area.crime) {
      if (!member && city.partYear) out.push(city.partYear)
      if (member && member.crime.year !== city.crimeYear) out.push(`${member.crime.year} data`)
      if (crimeVisitors(area, statsOf(data).crime)) out.push('likely visitor-driven')
      if (data.members) out.push('departments differ')
    }
  }
  if (id === 'schools' && area.schools) {
    if (Object.values(area.schools).flat().some((s) => s.district_list)) out.push('district list, not by address')
    const shared = sharedLevels(area)
    // One level is named in full; more than one only counted, to stay on a line.
    if (shared.length === 1) out.push(`shared zone: ${shared[0].count} ${shared[0].level} schools listed`)
    else if (shared.length) out.push(`shared zones: ${shared.map((s) => `${s.count} ${s.level}`).join(', ')}`)
  }
  if (id === 'hazards' && area.hazard_loss_percentile != null) out.push('one figure for the whole census tract')
  if (SCORED[id].some((m) => missing.includes(m))) out.push('scored as average')
  return out
}

/** The one line itself. */
export const caveat = (flags: string[]): string => flags.join(', ').replace(/^./, (c) => c.toUpperCase())

/** What the open row says first: the median it is compared with, what is not mapped, and the year and kind of its figures. */
export function facts(data: CityData, city: CityInfo, area: Area, id: SectionId): string[] {
  const out: string[] = []
  const stats = statsOf(data)
  const whole = `${wholeWord(data).replace(/^./, (c) => c.toUpperCase())} median`
  const member = memberOf(data, area.neighborhood)
  if (id === 'crime' && data.layers.crime.available && (!member || member.crime.available)) {
    if (stats.crime !== null) out.push(`${whole} ${stats.crime.toFixed(1)}`)
    const found = data.report.block_group_crime
    if (!member && found) {
      out.push(`${share(found.violent_no_location_share)} of violent crime is not mapped`)
      out.push(`${share(found.property_no_location_share)} of property crime is not mapped`)
    } else if (area.crime && member?.crime.no_location_share) out.push(`${share(member.crime.no_location_share)} of crime is not mapped`)
    const gap = member?.crime.note?.match(/no records from (.+?), so/)?.[1]
    if (gap) out.push(`No records from ${gap}`)
    out.push(`Data: ${member ? member.crime.year : city.crimeYear}`)
  }
  if (id === 'schools' && area.schools) {
    const rows = Object.values(area.schools).flat()
    if (data.members) {
      const all = data.members.flatMap((m) => m.schools)
      for (const district of new Set(rows.flatMap((s) => (s.district_list ? [] : (s.district ?? []))))) {
        const found = all.find((s) => s.district === district)
        if (found) out.push(`${found.year} boundaries`)
      }
    } else if (data.layers.attendance_areas?.year) out.push(`Boundaries ${data.layers.attendance_areas.year}`)
  }
  if (id === 'food' && stats.food !== null) out.push(`${whole} ${Math.round(stats.food * 10) / 10} places within 800 m`)
  if (id === 'housing') {
    const medians = [stats.homeValue && `home ${dollars(stats.homeValue.median)}`, stats.rent && `rent ${dollars(stats.rent.median)}`].filter(Boolean)
    if (medians.length) out.push(`${whole}s: ${medians.join(', ')}`)
  }
  if (isFurther(id)) {
    const mid = stats.further[id]
    if (mid !== null) {
      const said = { commute: `${Math.round(mid)} min`, everyday: String(Math.round(mid)), walkability: mid.toFixed(1), transit: `${Math.round(mid)} stops`, tree_cover: percent(mid), hazards: String(Math.round(mid)) }
      out.push(`${whole} ${said[id]}`)
    }
    const year = data.layers[id === 'everyday' ? 'everyday_places' : id]?.year
    if (year) out.push(`Data: ${year}`)
  }
  if (id === 'housing' || id === 'people' || id === 'commute') out.push(id === 'commute' ? 'Survey estimate' : 'Survey estimates')
  return out
}
