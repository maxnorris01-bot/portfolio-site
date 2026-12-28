// A city file as the page reads it: the published file in public/data/relocate, unpacked (packed.mjs). It comes from the relocate
// pipeline (schema_version 7) without the ELA and math figures, the ground image and the elevation grid.

import { titleCase } from './names.ts'

export type Level = 'elementary' | 'middle' | 'high'
export const LEVELS: Level[] = ['elementary', 'middle', 'high']

export type School = {
  name: string
  resident_share: number | null
  /** Position among the city's assigned schools of this level, 1 best; null when unranked, or when no neighborhood lists the school. */
  city_rank: number | null
  city_count: number | null
  /** N in "top N%" of the state's public schools of this level; null when unranked. */
  state_top_percent: number | null
  /** The school's district, in a region of several cities. */
  district?: string
  /** One of every school of a district that publishes no boundaries: not the school of any address. */
  district_list?: boolean
}

export type Geometry = { type: 'Polygon'; coordinates: number[][][] } | { type: 'MultiPolygon'; coordinates: number[][][][] }

export type Neighborhood = { name: string; geometry: Geometry; /** In a region: the city it is in. */ city?: string }

/** A member city of a region: what its crime and school data is. */
export type Member = {
  name: string
  crime: {
    available: boolean
    source: string | null
    url: string | null
    year: string | null
    /** How the police department counts an offense. */
    counting: string | null
    /** Whether offenses can be placed in block groups. */
    block_groups: boolean
    offenses: number | null
    no_location_share: number | null
    note: string | null
  }
  schools: { district: string; assignment: 'address' | 'district_list'; year: string; source: string; url: string; note: string | null }[]
}

/** A census block group: what is coloured, scored and profiled. */
export type Area = {
  /** The Census number: identifies it, and is never shown. */
  id: string
  /** "near A & B" or "near a park", from OpenStreetMap; unique within its neighborhood. */
  name: string | null
  /** The neighborhood most of its residents live in; null where it is in none. */
  neighborhood: string | null
  geometry: Geometry
  population: number | null
  park_access_share: number | null
  grocery_access_share: number | null
  food_nearby: number | null
  home_value_usd: number | null
  median_rent_usd: number | null
  demographics: Record<string, number | null> | null
  crime: { violent: number; property: number; per_1000_residents: number | null } | null
  schools: Record<Level, School[]> | null
  commute_minutes?: number | null
  walkability?: number | null
  everyday_places?: number | null
  transit_stops?: number | null
  tree_cover_share?: number | null
  /** The census tract's national percentile of expected loss to natural hazards; lower is better. */
  hazard_loss_percentile?: number | null
}

/** What a city file says of one measure. */
export type CityMeasure = {
  id: string
  available: boolean
  about_the_same_everywhere: boolean
  default_weight: number
  default_on: boolean
}

/** A figure for the whole city, shown and never scored. A region gives some per city, under `by_place`. */
export type Fact = Layer & { values: Record<string, unknown> | null }
export type CityFacts = { crime_rate: Fact; climate: Fact; air_quality: Fact; homes: Fact }

export type Layer = {
  available: boolean
  source: string | null
  url: string | null
  year: string | null
  licence: string | null
  credit: string | null
  note: string | null
  terms: string
}

type Report = {
  school_ranks?: Record<Level, { assigned_unranked: Record<string, string> }>
  /** How well offenses could be placed in block groups. */
  block_group_crime?: { violent_no_location_share: number; property_no_location_share: number; split_share: number }
}

type Common = {
  schema_version: number
  city: { id: string; name: string; state: string }
  /** [west, south, east, north] of the city. */
  bbox: number[]
  layers: Record<string, Layer>
  report: Report
  outline_kind?: 'neighborhoods' | 'zip_codes' | 'census_tracts'
  measures?: CityMeasure[]
  city_facts?: CityFacts
  /** Only in a region of several cities. */
  members?: Member[]
}

/** As unpacked: the neighborhoods are `areas`, as in the pipeline's file. */
export type CityFile = Common & { areas: Neighborhood[]; block_groups: Area[] }
/** As the page uses it. */
export type CityData = Common & { neighborhoods: Neighborhood[]; areas: Area[] }

export function cityData({ areas, block_groups, ...rest }: CityFile): CityData {
  // Here, once, so that the map, the list, the headings and the search all use the same name.
  const named = rest.city.id === 'seattle' ? titleCase : (name: string) => name
  return {
    ...rest,
    // The file calls DC "Washington", which beside Seattle would read as the state.
    city: rest.city.id === 'washington_dc' ? { ...rest.city, name: 'Washington DC' } : rest.city,
    neighborhoods: areas.map((n) => ({ ...n, name: named(n.name) })),
    areas: block_groups.map((g) => ({ ...g, neighborhood: g.neighborhood === null ? null : named(g.neighborhood) })),
  }
}
