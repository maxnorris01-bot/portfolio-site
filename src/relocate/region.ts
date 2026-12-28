// A region of several cities: which city a neighborhood is in, and what to say about each. A single city has no members.
import type { CityData, Member } from './types.ts'

export const cityOf = (data: CityData, neighborhood: string | null): string | undefined => data.neighborhoods?.find((n) => n.name === neighborhood)?.city

/** The city, where the neighborhood's name does not already say it. */
export function cityBeside(data: CityData, neighborhood: string | null): string | null {
  const city = cityOf(data, neighborhood)
  return city && city !== neighborhood ? city : null
}

export function memberOf(data: CityData, neighborhood: string | null): Member | undefined {
  if (!data.members) return undefined
  const city = cityOf(data, neighborhood)
  return data.members.find((m) => m.name === city)
}

/** What the listed places are: neighborhoods, or ZIP codes where a city file has no neighborhoods. */
export const placeWords = (data: Pick<CityData, 'outline_kind'>): { one: string; many: string } =>
  data.outline_kind === 'zip_codes' ? { one: 'ZIP code', many: 'ZIP codes' } : { one: 'neighborhood', many: 'neighborhoods' }

/** A sentence written about neighborhoods, in the city's own word. */
export const inPlaceWords = (data: Pick<CityData, 'outline_kind'>, text: string): string => {
  const { one, many } = placeWords(data)
  return text.replaceAll('neighborhoods', many).replaceAll('neighborhood', one)
}

/** "city" or, for a region, "area": what "the whole ..." is called. */
export const wholeWord = (data: CityData): string => (data.members ? 'area' : 'city')

export const crimeLine = (m: Member): string => {
  const c = m.crime
  if (!c.available) return `No crime figures. ${c.note ?? ''}`
  const where = c.block_groups ? '' : ' City total only, so its block groups have no figure.'
  // The member's own note says what is odd about its year or coverage.
  return `Crime ${c.year}, ${c.source}.${where}${c.note && c.block_groups ? ` ${c.note}` : ''}`
}

export const schoolLine = (s: Member['schools'][number]): string =>
  s.assignment === 'address'
    ? `${s.district}: assigned by address, ${s.year} boundaries.`
    : `${s.district}: district list, not an address assignment (no boundaries published as data; school list of ${s.year}).`
