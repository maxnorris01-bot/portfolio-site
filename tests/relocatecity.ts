// Made-up cities for the tests, in the shape the pipeline writes, packed by the real packer and read back the way the page does.
// Every figure, outline and school is invented; only the names a test speaks of are real. The published files are not in this
// repository: they are at the data address.
import { publishable } from '../scripts/relocate-data.mjs'
import type { CityInfo } from '../src/data/relocate.ts'
import { unpack } from '../src/relocate/packed.mjs'
import { MEASURES } from '../src/relocate/scoring.ts'
import { cityData } from '../src/relocate/types.ts'

const plain = (id: string, name: string, state: string, code: string): CityInfo => ({ id, name, label: `${name}, ${code}`, also: state.toLowerCase(), state, crimeYear: '', crimePeriod: '' })

/** As the city list at the data address gives them. */
export const CITIES: CityInfo[] = [
  { ...plain('portland', 'Portland', 'Oregon', 'OR'), crimeYear: 'Jan–Nov 2026 (11 months)', partYear: 'Jan–Nov 2026 only', crimePeriod: 'January to November 2026.' },
  { ...plain('seattle', 'Seattle', 'Washington', 'WA'), also: 'washington state', crimeYear: '2025', crimePeriod: 'Calendar year 2025.' },
  {
    ...plain('los_angeles', 'Los Angeles area', 'California', 'CA'),
    also: 'california la santa monica pasadena beverly hills west hollywood culver city glendale burbank',
    crimeYear: '2025',
    crimePeriod: 'Calendar year 2025, except Santa Monica, which is 2023.',
    region: {
      ranksPending: 'California’s test results have not been downloaded yet.',
      addressCheck: { district: 'Los Angeles Unified', label: 'Check an address with the LAUSD Resident School Identifier', url: 'https://rsi.lausd.net/ResidentSchoolIdentifier/' },
    },
  },
  { ...plain('washington_dc', 'Washington DC', 'DC', 'DC'), label: 'Washington, DC', also: 'district of columbia dc', crimeYear: '2025', crimePeriod: 'Calendar year 2025.' },
  plain('houston', 'Houston', 'Texas', 'TX'),
  plain('columbus', 'Columbus', 'Ohio', 'OH'),
  plain('tulsa', 'Tulsa', 'Oklahoma', 'OK'),
  plain('boise', 'Boise', 'Idaho', 'ID'),
]

/** 0 to 1, the same every run. */
const noise = (i: number, k: number) => {
  const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453
  return v - Math.floor(v)
}
const square = (x: number, y: number, size: number) => ({ type: 'Polygon', coordinates: [[[x, y], [x + size, y], [x + size, y + size], [x, y + size], [x, y]]] })
const layer = (key: string, available: boolean, over: Record<string, unknown> = {}) => ({
  available, source: `Source of ${key}`, url: null, year: '2025', licence: null, credit: `Credit for ${key}`, note: available ? null : `No ${key} here.`, terms: `Terms for ${key}.`, ...over,
})
const fact = (values: Record<string, unknown>) => ({ available: true, source: 'S', url: null, year: '2025', licence: null, credit: 'A public body', note: null, terms: 'The terms.', values })
const LAYER_KEYS = ['outlines', 'population', 'parks', 'groceries', 'food_and_drink', 'commute', 'everyday_places', 'walkability', 'transit', 'tree_cover', 'hazards', 'block_groups', 'block_group_names', 'streets', 'water', 'home_value', 'rent', 'demographics', 'crime', 'attendance_areas', 'school_results', 'elevation']

const PENDING = { city_rank: null, city_count: null, state_top_percent: null }
const NO_CRIME = ['Burbank', 'Culver City', 'Glendale', 'Pasadena']
const MEMBER_CITY: Record<string, string> = { 'Silver Lake': 'Los Angeles', 'Woodland Hills': 'Los Angeles' }

const member = (name: string) => ({
  name,
  crime: {
    available: !NO_CRIME.includes(name), source: `${name} police`, url: null, year: name === 'Santa Monica' ? '2023' : '2025', counting: null,
    block_groups: name !== 'Beverly Hills', offenses: 1234, no_location_share: name === 'Santa Monica' ? 0.032 : null,
    note: NO_CRIME.includes(name)
      ? `${name} publishes no incident data.`
      : name === 'Santa Monica'
        ? 'Santa Monica: calendar year 2023. No location is given for 3.2% of its offenses. There are no records from 16 August to 3 September, so the year is short.'
        : null,
  },
  schools: [
    name === 'Santa Monica'
      ? { district: 'Santa Monica-Malibu Unified', assignment: 'district_list', year: '2025-26', source: 'S', url: 'https://example.org', note: null }
      : { district: name === 'Pasadena' ? 'Pasadena Unified' : 'Los Angeles Unified', assignment: 'address', year: name === 'Pasadena' ? '2020' : '2019-20', source: 'S', url: 'https://example.org', note: null },
  ],
})

function regionSchools(hood: string, i: number) {
  const district = member(MEMBER_CITY[hood] ?? hood).schools[0].district
  const listed = hood === 'Santa Monica'
  const one = (name: string) => ({ name, ...PENDING, resident_share: listed ? null : 1, district, ...(listed ? { district_list: true } : {}) })
  const two = hood === 'Woodland Hills' || listed
  return {
    elementary: [one(`${hood} Elementary ${i % 3}`), ...(two ? [one(`${hood} Second Elementary ${i % 3}`)] : [])],
    middle: [one(`${hood} Middle`)],
    high: [one(`${hood} High`)],
  }
}

function pipelineFile(id: string) {
  const region = id === 'los_angeles'
  const zip = ['houston', 'columbus', 'tulsa', 'boise'].includes(id)
  const hasCrime = !zip
  const hasSchools = !zip && !region
  const hoods = region
    ? ['Silver Lake', 'Woodland Hills', 'Santa Monica', 'Pasadena', 'Glendale', 'Burbank', 'Culver City', 'Beverly Hills', 'West Hollywood']
    : id === 'seattle'
      ? ['GREENWOOD', 'SLU/CASCADE', 'BALLARD', 'FREMONT', 'MAGNOLIA', 'ALKI', 'NORTHGATE', 'MONTLAKE', 'GEORGETOWN', 'DELRIDGE']
      : Array.from({ length: 10 }, (_, n) => (zip ? `ZIP 0000${n}` : `Quarter ${String.fromCharCode(65 + n)}`))
  const ranks = (i: number, level: string) => ({ name: `${level} School ${i % 11}`, resident_share: 1, city_rank: (i % 11) + 1, city_count: 11, state_top_percent: 3 + ((i * 7) % 90) })
  const block_groups = Array.from({ length: hoods.length * 16 }, (_, i) => {
    const h = Math.floor(i / 16)
    const hood = hoods[h]
    const city = MEMBER_CITY[hood] ?? hood
    const population = i % 17 === 5 ? 150 : Math.round(400 + noise(i, 1) * 1500)
    const crime = hasCrime && !(region && (NO_CRIME.includes(city) || city === 'Beverly Hills'))
    const rate = i % 23 === 7 ? 400 : Math.round(100 + noise(i, 2) * 500) / 10
    const corner = `near ${['Oak', 'Elm', 'Ash', 'Fir'][i % 4]} St & ${1 + (i % 16)}th Ave`
    return {
      id: String(410510000000 + i),
      name: region && hood === 'Woodland Hills' && i % 16 === 0 ? 'near Burbank Blvd & Canoga Ave' : corner,
      neighborhood: hood,
      geometry: square(-120 + (i % 16) * 0.01, 45 + h * 0.01, 0.01),
      population,
      park_access_share: Math.round(noise(i, 3) * 100) / 100,
      grocery_access_share: Math.round(noise(i, 4) * 100) / 100,
      food_nearby: Math.round(noise(i, 5) * 60),
      home_value_usd: i % 13 === 3 ? null : Math.round(200 + noise(i, 6) * 800) * 1000,
      median_rent_usd: Math.round(900 + noise(i, 7) * 2000),
      commute_minutes: Math.round(100 + noise(i, 8) * 300) / 10,
      walkability: Math.round(10 + noise(i, 9) * 180) / 10,
      everyday_places: Math.round(noise(i, 10) * 30),
      transit_stops: Math.round(noise(i, 11) * 40),
      tree_cover_share: Math.round(noise(i, 12) * 60) / 100,
      hazard_loss_percentile: Math.round(noise(i, 13) * 100),
      demographics: { white: 0.6, black: 0.2, asian: 0.2 },
      crime: crime ? { violent: 2, property: 9, per_1000_residents: population < 300 ? null : rate } : null,
      schools: region ? regionSchools(hood, i) : hasSchools ? { elementary: [ranks(i, 'Elementary')], middle: [ranks(i + 1, 'Middle')], high: [ranks(i + 2, 'High')] } : null,
    }
  })
  const lacks = new Set([...(hasCrime ? [] : ['crime']), ...(hasSchools ? [] : ['schools'])])
  const flat = id === 'washington_dc' ? ['parks', 'hazards'] : []
  const layers = Object.fromEntries(LAYER_KEYS.map((key) => [key, layer(key, true)]))
  if (!hasCrime) layers.crime = layer('crime', false)
  if (!hasSchools) layers.school_results = layer('school_results', false)
  if (zip) layers.attendance_areas = layer('attendance_areas', false)
  if (id === 'seattle') layers.school_results = layer('school_results', true, { credit: 'OSPI Student Information' })
  return {
    schema_version: 7,
    city: { id, name: id === 'washington_dc' ? 'Washington' : CITIES.find((c) => c.id === id)!.name, state: 'XX' },
    bbox: [-120, 45, -119.84, 45 + hoods.length * 0.01],
    outline_kind: zip ? 'zip_codes' : 'neighborhoods',
    layers,
    report: hasCrime && !region ? { block_group_crime: { by_category: { violent: { no_location_share: 0.3 }, property: { no_location_share: 0.004 } }, split_between_block_groups_share: 0.4 } } : {},
    measures: MEASURES.map((m) => ({ id: m.id, available: !lacks.has(m.id), about_the_same_everywhere: flat.includes(m.id), default_weight: m.weight, default_on: m.on })),
    city_facts: {
      crime_rate: fact({ violent_per_100000: 500, property_per_100000: 3000 }),
      climate: fact({ station: 'AIRPORT', distance_km: 5, july_average_high_f: 80, january_average_low_f: 30, annual_precipitation_in: 20, annual_snowfall_in: 10 }),
      air_quality: fact({ county: 'Some', good_days: 200, moderate_days: 100, unhealthy_for_sensitive_groups_days: 5, unhealthy_or_worse_days: 1, days_measured: 306 }),
      homes: fact({ median_year_built: 1970, detached_house_share: 0.6, attached_house_share: 0.1, two_to_four_unit_share: 0.1, five_or_more_unit_share: 0.2, owner_occupied_share: 0.5 }),
    },
    areas: hoods.map((name, h) => ({ name, geometry: square(-120, 45 + h * 0.01, 0.16), ...(region ? { city: MEMBER_CITY[name] ?? name } : {}) })),
    block_groups,
    ...(region ? { members: ['Los Angeles', 'Santa Monica', 'Pasadena', 'Beverly Hills', 'West Hollywood', 'Culver City', 'Glendale', 'Burbank'].map(member) } : {}),
  }
}

const made = new Map<string, string>()
/** The packed file, as the data address serves it. */
export const published = (city: string): string => {
  if (!made.has(city)) made.set(city, JSON.stringify(publishable(pipelineFile(city))) + '\n')
  return made.get(city)!
}
export const publishedCity = (city: string) => cityData(unpack(JSON.parse(published(city)) as object))
