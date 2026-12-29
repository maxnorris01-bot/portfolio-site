// An area's profile: the words on each closed row, the labels that stay on screen, and the sections themselves.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, test } from 'node:test'
import { createElement, type ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import { relocatePage } from '../src/data/relocate.ts'
import { memberOf } from '../src/relocate/region.ts'
import { histogram, quantile } from '../src/relocate/distribution.ts'
import { byDifference, byRatio, caveat, facts, sharedLevels, statsOf, takeaway, warnings, type SectionId } from '../src/relocate/takeaways.ts'
import type { Area, CityData, School } from '../src/relocate/types.ts'
import { CITIES, publishedCity } from './relocatecity.ts'

const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'silent' })
after(() => vite.close())
const Profile = ((await vite.ssrLoadModule('/src/relocate/Profile.tsx')) as { default: ComponentType<Record<string, unknown>> }).default

const IDS: SectionId[] = ['crime', 'schools', 'reach', 'food', 'housing', 'commute', 'walkability', 'people']
const portland = CITIES[0]

const school = (name: string, over: Partial<School> = {}): School => ({ name, resident_share: 0.5, city_rank: 1, city_count: 11, state_top_percent: 40, ...over })
const area = (over: Partial<Area> = {}): Area => ({
  id: 'x',
  name: 'near A & B',
  neighborhood: 'N',
  geometry: { type: 'Polygon', coordinates: [] },
  population: 1234,
  park_access_share: 0.5,
  grocery_access_share: 0.5,
  food_nearby: 20,
  home_value_usd: 500000,
  median_rent_usd: 2000,
  demographics: { white: 0.75, black: 0.25 },
  crime: { violent: 1, property: 3, per_1000_residents: 40 },
  schools: { elementary: [school('E')], middle: [], high: [] },
  ...over,
})
const layer = { available: true, source: 'S', url: null, year: '2025-26', licence: null, credit: 'C', note: null, terms: 'The terms.' }
/** A city whose medians are those of `area()`. */
const city = (subject: Area): CityData =>
  ({
    areas: [area(), area(), subject],
    neighborhoods: [{ name: 'N' }],
    layers: Object.fromEntries(['crime', 'attendance_areas', 'school_results', 'parks', 'groceries', 'food_and_drink', 'home_value', 'rent', 'demographics', 'population', 'commute', 'walkability', 'everyday_places', 'transit', 'tree_cover', 'hazards'].map((k) => [k, layer])),
    report: {},
  }) as unknown as CityData
const say = (over: Partial<Area>, id: SectionId) => {
  const a = area(over)
  return takeaway(city(a), a, id)
}
const render = (data: CityData, a: Area, info = portland, extra: Record<string, unknown> = {}) =>
  renderToStaticMarkup(createElement(Profile, { data, city: info, area: a, place: { reason: 'x' }, onClose: () => {}, ...extra }))

test('near the median has stated edges', () => {
  assert.deepEqual([74, 75, 125, 126].map((v) => byRatio(v, 100, 0.25)), ['below', 'near', 'near', 'above'])
  assert.deepEqual([0.39, 0.4, 0.6, 0.61].map((v) => byDifference(v, 0.5, 0.1)), ['below', 'near', 'near', 'above'])
  assert.equal(byRatio(0, 0, 0.25), 'near')
})

test('each row says its figure, or how it stands against the median', () => {
  const rate = (per_1000_residents: number) => say({ crime: { violent: 1, property: 1, per_1000_residents } }, 'crime')
  assert.deepEqual([20, 40, 60, 121].map(rate), ['20 per 1,000, below typical', '40 per 1,000, about typical', '60 per 1,000, above typical', '121 per 1,000, far above typical'])
  const reach = (park_access_share: number, grocery_access_share: number) => say({ park_access_share, grocery_access_share }, 'reach')
  assert.deepEqual([reach(1, 1), reach(1, 0.2), reach(0.2, 1), reach(0.2, 0.2)], ['Both within reach', 'Parks within reach, groceries farther', 'Groceries within reach, parks farther', 'Both farther off'])
  assert.equal(say({ food_nearby: 36.6 }, 'food'), '37 within 800 m')
  assert.equal(say({ home_value_usd: 969300, median_rent_usd: 1813 }, 'housing'), '$969,300, rent $1,813')
  const at = (state_top_percent: number) => say({ schools: { elementary: [school('E', { state_top_percent })], middle: [], high: [] } }, 'schools')
  assert.deepEqual([10, 25, 45, 55, 85].map(at), ['Well above typical', 'Above typical', 'About typical', 'Below typical', 'Well below typical'])
  assert.equal(say({}, 'people'), '1,234 residents: 75% White, 25% Black. Never scored.')
})

test('missing data is said on the row, never filled in', () => {
  assert.equal(say({ crime: null }, 'crime'), 'No crime figure here')
  assert.equal(say({ crime: { violent: 1, property: 1, per_1000_residents: null } }, 'crime'), 'Too few residents for a crime rate')
  assert.equal(say({ schools: null }, 'schools'), 'No school data')
  assert.equal(say({ schools: { elementary: [school('E', { state_top_percent: null })], middle: [], high: [] } }, 'schools'), 'Schools are not ranked')
  assert.equal(say({ park_access_share: null }, 'reach'), 'No park figure, groceries within reach')
  assert.equal(say({ grocery_access_share: null }, 'reach'), 'Parks within reach, no grocery figure')
  assert.equal(say({ food_nearby: null }, 'food'), 'No dining figure')
  assert.equal(say({ home_value_usd: null }, 'housing'), 'No home value, rent $2,000')
  assert.equal(say({ population: null, demographics: null }, 'people'), 'No resident count. Never scored.')
})

test('one short line says what changes how a row reads; the open row has the rest', () => {
  const a = area({ crime: { violent: 9, property: 9, per_1000_residents: 500 } })
  const data = city(a)
  data.report.block_group_crime = { violent_no_location_share: 0.315, property_no_location_share: 0.004, split_share: 0.4 }
  const flags = warnings(data, portland, a, 'crime', ['crime'])
  assert.deepEqual(flags, ['Jan–Nov 2026 only', 'likely visitor-driven', 'scored as average'])
  assert.equal(caveat(flags), 'Jan–Nov 2026 only, likely visitor-driven, scored as average')
  assert.deepEqual(facts(data, portland, a, 'crime'), ['City median 40.0', '32% of violent crime is not mapped', 'under 1% of property crime is not mapped', 'Data: Jan–Nov 2026 (11 months)'])
  assert.deepEqual(facts(data, portland, a, 'schools'), ['Boundaries 2025-26'])
  assert.deepEqual(warnings(data, portland, a, 'housing', ['price']), ['scored as average'])
  assert.deepEqual(facts(data, portland, a, 'housing'), ['City medians: home $500,000, rent $2,000', 'Survey estimates'])
  assert.doesNotMatch(render(data, a), /unplaced/)
})

test('a shared zone is one where a level’s assigned schools cover more residents than there are', () => {
  const pair = (share: number, over: Partial<School> = {}) => area({ schools: { elementary: [school('A', { resident_share: share, district: 'Los Angeles Unified', ...over }), school('B', { resident_share: share, district: 'Los Angeles Unified', ...over })], middle: [], high: [] } })
  assert.deepEqual(sharedLevels(pair(1)), [{ level: 'elementary', count: 2, district: 'LAUSD' }])
  assert.deepEqual(sharedLevels(pair(0.5)), [])
  assert.deepEqual(sharedLevels(pair(1, { district_list: true })), [])
  assert.deepEqual(warnings(city(pair(1)), portland, pair(1), 'schools', []), ['shared zone: 2 elementary schools listed'])
  assert.match(render(city(pair(1)), pair(1)), /The LAUSD boundary data lists 2 elementary schools for the same addresses/)
})

const region = publishedCity('los_angeles')
const info = CITIES.find((c) => c.id === 'los_angeles')!
const inCity = (name: string) => region.areas.filter((a) => memberOf(region, a.neighborhood)?.name === name)

test('the Los Angeles area: pending ranks, district lists, boundary years, the data year and departments', () => {
  const pasadena = inCity('Pasadena')[0]
  assert.equal(takeaway(region, pasadena, 'crime'), 'No crime data here')
  assert.equal(takeaway(region, pasadena, 'schools'), 'Rank not yet available')
  assert.deepEqual(warnings(region, info, pasadena, 'crime', ['crime']), ['scored as average'])
  assert.deepEqual(facts(region, info, pasadena, 'schools'), ['2020 boundaries'])
  const coast = inCity('Santa Monica').find((a) => a.crime?.per_1000_residents != null)!
  const shown = warnings(region, info, coast, 'crime', [])
  for (const l of ['2023 data', 'departments differ']) assert.ok(shown.includes(l), l)
  const said = facts(region, info, coast, 'crime')
  for (const l of ['3% of crime is not mapped', 'No records from 16 August to 3 September', 'Data: 2023']) assert.ok(said.includes(l), l)
  assert.deepEqual(warnings(region, info, coast, 'schools', []), ['district list, not by address'])
  assert.equal(takeaway(region, inCity('Beverly Hills')[0], 'crime'), 'City total only, no local figure')
  assert.match(render(region, inCity('Beverly Hills')[0], info), /City total only: [\d,]+ offenses in 2025/)
})

test('with no ranks every assigned school is named on the closed row; a district list gives its size there and names inside', () => {
  const woodland = region.areas.find((a) => a.neighborhood === 'Woodland Hills' && a.name === 'near Burbank Blvd & Canoga Ave')!
  const summary = render(region, woodland, info).match(/rl-row-schools".*?<\/summary>/)![0]
  for (const s of Object.values(woodland.schools!).flat()) assert.ok(summary.includes(s.name), s.name)
  assert.match(summary, /Shared zone: 2 elementary schools listed/)
  const coast = inCity('Santa Monica')[0]
  const html = render(region, coast, info)
  assert.match(html.match(/rl-row-schools".*?<\/summary>/)![0], /\d+ in the district list/)
  for (const s of Object.values(coast.schools!).flat()) assert.ok(html.includes(`<h5>${s.name}</h5>`), s.name)
})

test('each ranked school has one mark among all the city’s ranked, its own standing out; a district list is boxed', () => {
  const rows = [school('Ranked'), school('Listed', { district_list: true, district: 'D', resident_share: null }), school('Bare', { city_rank: null, state_top_percent: null })]
  const a = area({ schools: { elementary: rows, middle: [], high: [] } })
  const html = render(city(a), a)
  const marks = [...html.matchAll(/<span class="rl-marks" aria-hidden="true">(.*?)<\/span>/g)].map((m) => m[1])
  assert.deepEqual(marks.map((m) => m.match(/<i /g)!.length), [11, 11, 11])
  assert.deepEqual(marks.map((m) => m.match(/is-this/g)?.length ?? 0).sort(), [0, 1, 1])
  assert.match(html, /class="rl-school is-listed"><h5>Listed<\/h5><p class="rl-note">District list: D/)
  assert.match(html, /1st of 11 in Portland · top 40% in Oregon/)
  assert.match(html, /Not ranked: no comparable result/)
})

test('every school of a level is listed, largest share first', () => {
  const rows = [0.1, 0.4, 0.2, 0.3].map((resident_share, i) => school(`School ${i}`, { resident_share }))
  const a = area({ schools: { elementary: rows, middle: [], high: [] } })
  const names = [...render(city(a), a).matchAll(/<h5>([^<]+)<\/h5>/g)].map((m) => m[1])
  assert.deepEqual(names, ['School 1', 'School 3', 'School 2', 'School 0'])
  assert.doesNotMatch(render(city(a), a), /Show all/)
})

test('a row for each filter on by default, and the residents, all closed at first; the open ones are the page’s to keep', () => {
  const a = area()
  const data = city(a)
  const closed = render(data, a)
  assert.equal(closed.match(/<details class="rl-(row|ppl)[^"]*"/g)!.length, IDS.length)
  assert.doesNotMatch(closed, /<details [^>]*open=""/)
  assert.equal(closed.match(/About these figures/g)?.length, 8)
  const open = render(data, area({ id: 'y' }), portland, { open: new Set<SectionId>(['crime', 'reach']), onToggle: () => {} })
  assert.equal(open.match(/<details class="rl-row[^>]*open=""/g)?.length, 2)
})

test('percentiles are plain numbers, each heard as a percentile ranking, under one header and one footnote', () => {
  const a = area()
  const html = render(city(a), a)
  const numbers = [...html.matchAll(/<b><span class="rl-sr">Percentile ranking <\/span>(\d+)<\/b>/g)]
  assert.equal(numbers.length, 4, 'crime, schools, places to eat, home price')
  assert.match(html, /Percentile<br\/>ranking\*/)
  assert.match(html, /\*As compared to all valid areas within this search</)
  assert.equal(html.match(/<path role="img" aria-label="[^"]+: /g)?.length, 8, 'every petal is labelled')
  const off = render(city(a), a, portland, { weights: { crime: 3, schools: 3, parks: 2, groceries: 1, food: 0, price: 2 } })
  assert.match(off, /aria-label="Food: left out"/)
  assert.match(off, /No percentile ranking: <\/span><span aria-hidden="true">–<\/span><span class="rl-sr">left out/)
  assert.match(off, /Left out of your score/)
})

test('graphics give their values in words, and the residents line compares nothing', () => {
  const a = area()
  const html = render(city(a), a)
  assert.match(html, /data-share="50"/)
  assert.match(html, /<strong>50%<\/strong> near a park/)
  assert.match(html, /<strong>50%<\/strong> near a grocery/)
  assert.match(html, /50%<\/span> of residents are within 500 m of a park/)
  assert.match(html, /Violent offenses <span class="rl-value">1<\/span>/)
  assert.match(html, /Home value <span class="rl-value">\$500,000<\/span>/)
  assert.match(html, /<span>Here<\/span>.*?<span>20<\/span>.*?<span>Typical<\/span>/)
  assert.match(html, /White<\/span><span class="rl-value">75%/)
  assert.doesNotMatch(takeaway(city(a), a, 'people'), /median|typical|above|below/)
  assert.deepEqual(warnings(city(a), portland, a, 'people', []), [])
})

test('offense counts are whole numbers', () => {
  const a = area({ crime: { violent: 0.3, property: 12.5, per_1000_residents: 10 } })
  const html = render(city(a), a)
  assert.match(html, /Violent offenses <span class="rl-value">under 1</)
  assert.match(html, /Property offenses <span class="rl-value">13</)
})

test('terms, credits and sources are still there, for every city', () => {
  for (const c of CITIES) {
    const data = publishedCity(c.id)
    const stats = statsOf(data)
    assert.ok(stats.homeValue!.min <= stats.homeValue!.median && stats.homeValue!.median <= stats.homeValue!.max)
    const a = data.areas.find((x) => x.demographics && x.home_value_usd !== null && (x.schools || !data.layers.attendance_areas.available))!
    const html = render(data, a, c).replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&')
    const keys = ['parks', 'groceries', 'food_and_drink', 'home_value', 'rent', 'demographics', 'population', 'commute', 'walkability']
    for (const key of data.layers.attendance_areas.available ? [...keys, 'attendance_areas'] : keys) assert.ok(html.includes(data.layers[key].terms), `${c.id} ${key}`)
    const results = data.layers.school_results
    if (results.available) assert.ok(html.includes(`${results.credit}, ${results.year}. ${results.terms}`), c.id)
    for (const fact of Object.values(data.city_facts!)) if (fact.available) assert.ok(html.includes(`${fact.credit}, ${fact.year}.`), c.id)
  }
})

test('a distribution counts every figure once, gathers a long tail into one bar, and places a value on it', () => {
  const values = [0, 1, 2, 3, 4, 5, 6, 7, 8, 1000]
  assert.equal(quantile(values, 0.9), 8)
  const shape = histogram(values, 4, 0.9)!
  assert.deepEqual(shape.counts, [2, 2, 2, 3, 1])
  assert.deepEqual([shape.low, shape.high, shape.over], [0, 8, true])
  assert.equal(shape.at(0), 0)
  assert.equal(shape.at(4), 0.4)
  assert.equal(shape.at(1000), 0.9, 'the middle of the last bar')
  assert.equal(shape.bin(8), 3)
  const plain = histogram([5, 5, 5], 4)!
  assert.deepEqual(plain.counts, [3, 0, 0, 0])
  assert.equal(histogram([], 4), null)
  for (const id of ['portland', 'seattle', 'los_angeles'] as const) {
    const data = publishedCity(id)
    const rates = data.areas.flatMap((a) => a.crime?.per_1000_residents ?? [])
    assert.equal(histogram(rates, 24, 0.95)!.counts.reduce((a, b) => a + b, 0), rates.length, id)
  }
})

test('the page’s words keep "area" for the Los Angeles area, never for a block group', () => {
  const src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8')
  const words = [...Object.values(relocatePage).flatMap((v) => (typeof v === 'string' ? v : Object.values(v)))]
  for (const text of words) assert.doesNotMatch(text, /\bareas?\b/i)
  for (const file of ['relocate/RelocatePage.tsx', 'relocate/PlaceList.tsx', 'relocate/Profile.tsx'])
    assert.doesNotMatch(src(file), /its areas\b|'area' : 'areas'|in some areas|Compared with areas/, file)
})
