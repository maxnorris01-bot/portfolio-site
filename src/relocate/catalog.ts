// The city list at the data address: cities.json, written by the pipeline's packing command beside the city files.
import type { CityInfo } from '../data/relocate.ts'

/** A list from before it carried names still works: the name is then made from the id. */
const fromId = (id: string) => id.replace(/_/g, ' ').replace(/\b[a-z]/g, (c) => c.toUpperCase())

export function parseCities(list: unknown): CityInfo[] {
  const rows = (list as { cities?: Partial<CityInfo>[] } | null)?.cities
  if (!Array.isArray(rows) || !rows.length) throw new Error('not a city list')
  const cities = rows.map((row) => {
    if (!row.id) throw new Error('a city without an id')
    const name = row.name ?? fromId(row.id)
    return { ...row, id: row.id, name, label: row.label ?? name, state: row.state ?? '', crimeYear: row.crimeYear ?? '', crimePeriod: row.crimePeriod ?? '' }
  })
  return cities.sort((a, b) => a.name.localeCompare(b.name, 'en'))
}

/** The city the page opens on: Portland, or the first on a list without it. */
export const openingCity = (cities: CityInfo[]): string => (cities.find((c) => c.id === 'portland') ?? cities[0]).id
