// The Los Angeles area: missing crime, district lists, ranks not in yet, and switching them on from data alone.
import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createElement, type ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import { CITIES } from '../src/data/relocate.ts'
import { rankPlaces } from '../src/relocate/neighborhoods.ts'
import { cityBeside, memberOf } from '../src/relocate/region.ts'
import { crimeGap, DEFAULT_WEIGHTS, percentileRank, rank, ranksPending, schoolLevels, sortedRank, measureState, MEASURES } from '../src/relocate/scoring.ts'
import type { Area, CityData, School } from '../src/relocate/types.ts'
import { published, publishedCity } from './relocatecity.ts'

const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'silent' })
after(() => vite.close())
const Profile = ((await vite.ssrLoadModule('/src/relocate/Profile.tsx')) as { default: ComponentType<Record<string, unknown>> }).default

const unavailable = (data: CityData) => MEASURES.filter((m) => measureState(data, m.id) === 'unavailable').map((m) => m.id)
const region = publishedCity('los_angeles')
const info = CITIES.find((c) => c.id === 'los_angeles')!
const inCity = (data: CityData, city: string) => data.areas.filter((a) => memberOf(data, a.neighborhood)?.name === city)
const profile = (data: CityData, area: Area) =>
  renderToStaticMarkup(createElement(Profile, { data, city: info, area, place: { reason: 'x' }, onClose: () => {} }))
/** The same file as it will be once the state's results are added and the pipeline rebuilt. */
const withRanks = (data: CityData): CityData => ({ ...data, layers: { ...data.layers, school_results: { ...data.layers.school_results, available: true } },
  measures: data.measures!.map((m) => (m.id === 'schools' ? { ...m, available: true } : m)) })

test('the eight cities are there, and their neighborhoods say which city they are in', () => {
  assert.deepEqual(region.members!.map((m) => m.name).sort(), ['Beverly Hills', 'Burbank', 'Culver City', 'Glendale', 'Los Angeles', 'Pasadena', 'Santa Monica', 'West Hollywood'])
  assert.ok(region.neighborhoods.every((n) => n.city))
  assert.equal(cityBeside(region, 'Silver Lake'), 'Los Angeles')
  assert.equal(cityBeside(region, 'Pasadena'), null)
  const listed = rankPlaces(region, rank(region, DEFAULT_WEIGHTS).ranked, 'best').places.map((p) => p.name)
  for (const name of ['Santa Monica', 'Pasadena', 'Silver Lake']) assert.ok(listed.includes(name), name)
  assert.ok(published('los_angeles').length < 1_200_000)
})

test('crime is missing where a police department publishes no incidents, and says why', () => {
  for (const city of ['Burbank', 'Culver City', 'Glendale', 'Pasadena', 'Beverly Hills']) {
    const areas = inCity(region, city)
    assert.ok(areas.length > 0 && areas.every((a) => a.crime === null), city)
    assert.match(crimeGap(region, areas[0])!, new RegExp(city), city)
  }
  assert.match(crimeGap(region, inCity(region, 'Beverly Hills')[0])!, /city total of [\d,]+ offenses in 2025/)
  const coast = inCity(region, 'Santa Monica')
  assert.ok(coast.some((a) => a.crime !== null))
  assert.equal(memberOf(region, 'Santa Monica')!.crime.year, '2023')
  const html = profile(region, coast.find((a) => a.crime !== null)!)
  assert.match(html, /Santa Monica: calendar year 2023/)
  // Its own share of offenses with no location, not one pooled across departments.
  assert.match(html, /No location is given for 3\.2% of its offenses/)
  assert.match(html, /no records from 16 August to 3 September/)
  assert.match(html, /different police departments are not directly comparable/)
  // Missing crime is scored as the average, and says so.
  const glendale = rank(region, DEFAULT_WEIGHTS).ranked.find((r) => memberOf(region, r.area.neighborhood)?.name === 'Glendale')!
  assert.ok(glendale.missing.includes('crime'))
})

test('without school results, schools are listed, left out of the score and flagged nowhere one by one', () => {
  assert.ok(ranksPending(region))
  assert.deepEqual(unavailable(region), ['schools'])
  const { ranked } = rank(region, DEFAULT_WEIGHTS)
  assert.ok(ranked.every((r) => !r.missing.includes('schools')))
  const without = rank(region, { ...DEFAULT_WEIGHTS, schools: 0 }).ranked
  assert.deepEqual(ranked.map((r) => r.score), without.map((r) => r.score))
  const html = profile(region, inCity(region, 'Santa Monica')[0])
  assert.match(html, /District schools \(not an address assignment\)/)
  assert.match(html, /Santa Monica-Malibu Unified: district list, not an address assignment/)
  assert.equal(html.match(/Rank not yet available/g)?.length, 1, 'said once on the row')
  assert.doesNotMatch(html, /rl-marks/)
  assert.doesNotMatch(html, /Not ranked:|top \d+% in/)
})

test('assigned schools show their boundary year and the address look-up', () => {
  const html = profile(region, inCity(region, 'West Hollywood')[0])
  assert.match(html, /Los Angeles Unified: assigned by address, 2019-20 boundaries/)
  assert.match(html, /href="https:\/\/rsi\.lausd\.net\/ResidentSchoolIdentifier\/"/)
  assert.match(html, /of residents assigned/)
  assert.match(profile(region, inCity(region, 'Pasadena')[0]), /Pasadena Unified: assigned by address, 2020 boundaries/)
})

test('a single city has no members and is never pending', () => {
  for (const id of ['portland', 'seattle']) {
    const data = publishedCity(id)
    assert.equal(data.members, undefined, id)
    assert.deepEqual(unavailable(data), [], id)
    assert.ok(data.neighborhoods.every((n) => n.city === undefined), id)
  }
})

test('ranks switch on from the data: the file only has to say the results are there', () => {
  const data = withRanks(region)
  assert.ok(!ranksPending(data))
  assert.deepEqual(unavailable(data), [])
  assert.doesNotMatch(profile(data, inCity(data, 'Santa Monica')[0]), /School rank not yet available/)
})

test('a district list scores as the average of its schools, and never dilutes an assignment', () => {
  const school = (name: string, state_top_percent: number | null, over: Partial<School> = {}): School => ({
    name,
    resident_share: null,
    city_rank: null,
    city_count: null,
    state_top_percent,
    district: 'D',
    district_list: true,
    ...over,
  })
  const area = (elementary: School[]) => ({ schools: { elementary, middle: [], high: [] } }) as unknown as Area
  const listed = schoolLevels(area([school('a', 10), school('b', 30), school('c', null)]))[0]
  assert.deepEqual([listed.value, listed.missing], [20, ['c']])
  const mixed = schoolLevels(area([school('a', 90), school('own', 10, { district_list: undefined, resident_share: 1 })]))[0]
  assert.equal(mixed.value, 10)
})

test('the faster percentile rank agrees with the plain one', () => {
  const values = [5, 1, 3, 3, 3, 9, 1]
  const sorted = [...values].sort((a, b) => a - b)
  for (const v of values) assert.equal(sortedRank(v, sorted), percentileRank(v, values))
  assert.equal(sortedRank(7, [7]), 0.5)
})
