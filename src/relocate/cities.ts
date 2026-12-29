import type { CityInfo } from '../data/relocate.ts'
import type { CityFacts } from './types.ts'

/** The cities every word typed is found in: by name, state or another word for them. */
export function findCities(cities: CityInfo[], query: string): CityInfo[] {
  const words = query.toLowerCase().split(/[\s,]+/).filter(Boolean)
  return cities.filter((c) => {
    const text = `${c.label} ${c.name} ${c.also ?? ''}`.toLowerCase().split(/[\s,]+/)
    return words.every((w) => text.some((t) => t.startsWith(w)))
  })
}

/** The city-wide facts, as they are headed. */
export const FACT_TITLES: Record<keyof CityFacts, string> = { crime_rate: 'Crime rate', climate: 'Climate', air_quality: 'Air quality', homes: 'Homes' }
