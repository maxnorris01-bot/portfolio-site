import assert from 'node:assert/strict'
import { test } from 'node:test'
import { classify } from '../src/relocate/classes.ts'
import { contains, intersectsBox, labelPoint } from '../src/relocate/geo.ts'
import { AVERAGE_RANK, crimeGap, crimeMedian, crimeVisitors, DEFAULT_WEIGHTS, diversity, fingerprint, goodness, MEASURES, MIN_RANKED_RESIDENTS, percentileRank, rank, schoolLevels, schoolValue } from '../src/relocate/scoring.ts'
import type { Area, CityData, School } from '../src/relocate/types.ts'
import { publishedCity } from './relocatecity.ts'

const square: Area['geometry'] = { type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]]] }
/** A school by its state position ("top N%"); null is unranked. */
const school = (name: string, resident_share: number | null, state_top_percent: number | null): School => ({
  name,
  resident_share,
  city_rank: state_top_percent === null ? null : 1,
  city_count: state_top_percent === null ? null : 1,
  state_top_percent,
})
const crime = (rate: number | null) => ({ violent: 1, property: 2, per_1000_residents: rate })
const area = (id: string, over: Partial<Area> = {}): Area => ({
  id,
  name: null,
  neighborhood: 'N',
  geometry: square,
  population: 1000,
  park_access_share: 0.5,
  grocery_access_share: 0.5,
  food_nearby: 5,
  home_value_usd: 500000,
  median_rent_usd: 1500,
  demographics: { white: 0.5, black: 0.5 },
  crime: crime(50),
  schools: { elementary: [school('E', 1, 50)], middle: [], high: [] },
  ...over,
})
const city = (areas: Area[]) => ({ areas, layers: { crime: { available: true, note: null } } }) as unknown as CityData

test('the default priorities', () => {
  assert.deepEqual(DEFAULT_WEIGHTS, { crime: 3, schools: 3, parks: 2, groceries: 1, food: 1, price: 2, commute: 2, walkability: 1 })
})

test('percentile ranks run 0 to 1 and ties share the middle', () => {
  assert.deepEqual([1, 2, 3].map((v) => percentileRank(v, [1, 2, 3])), [0, 0.5, 1])
  assert.equal(percentileRank(1, [1, 1, 2]), 0.25)
  assert.equal(percentileRank(7, [7]), 0.5)
})

test('the score is the weighted mean of percentile ranks, with lower crime and price better', () => {
  const data = city([area('good', { crime: crime(10), home_value_usd: 100000 }), area('bad', { crime: crime(90), home_value_usd: 900000 })])
  const weights = { crime: 3, schools: 0, parks: 2, groceries: 0, food: 0, price: 1 }
  const { ranked } = rank(data, weights)
  assert.deepEqual(ranked.map((r) => r.area.id), ['good', 'bad'])
  // good: crime 1, parks tied 0.5, price 1 → (3 + 1 + 1) / 6
  assert.ok(Math.abs(ranked[0].score - (100 * 5) / 6) < 1e-9)
  assert.ok(Math.abs(ranked[1].score - (100 * 1) / 6) < 1e-9)
})

test('areas under 300 residents, or of unknown size, are not ranked and do not shift the others', () => {
  const data = city([area('a', { park_access_share: 0.2 }), area('b', { park_access_share: 0.8 }), area('tiny', { population: 299, park_access_share: 1 }), area('edge', { population: 300 }), area('unknown', { population: null })])
  const { ranked, unranked } = rank(data, { ...DEFAULT_WEIGHTS })
  assert.deepEqual(ranked.map((r) => r.area.id).sort(), ['a', 'b', 'edge'])
  assert.deepEqual(unranked.map((u) => u.area.id), ['tiny', 'unknown'])
})

test('a missing weighted measure is scored as the city average, rank 0.5, and listed', () => {
  const data = city([area('a', { crime: null, park_access_share: 1 }), area('b', { park_access_share: 0 })])
  const weights = { crime: 3, schools: 0, parks: 1, groceries: 0, food: 0, price: 0 }
  const a = rank(data, weights).ranked.find((r) => r.area.id === 'a')!
  assert.deepEqual(a.missing, ['crime'])
  assert.equal(AVERAGE_RANK, 0.5)
  // crime 0.5 (missing), parks 1: (3 × 0.5 + 1 × 1) / 4
  assert.equal(a.score, 62.5)
  // Not weighted, so not missed.
  assert.deepEqual(rank(data, { ...weights, crime: 0 }).ranked[0].missing, [])
})

test('missing schools are scored as average too, whether there is no assignment or no result', () => {
  const none = { elementary: [school('E', 1, null)], middle: [], high: [] }
  const data = city([area('unassigned', { schools: null }), area('unpublished', { schools: none }), area('good', { schools: { elementary: [school('F', 1, 10)], middle: [], high: [] } })])
  const weights = { crime: 0, schools: 3, parks: 0, groceries: 0, food: 0, price: 0 }
  const { ranked } = rank(data, weights)
  const of = (name: string) => ranked.find((r) => r.area.id === name)!
  for (const name of ['unassigned', 'unpublished']) assert.deepEqual([of(name).score, of(name).missing], [50, ['schools']], name)
})

test('a missing figure does not move the other areas’ ranks', () => {
  const data = city([area('a', { crime: crime(10) }), area('b', { crime: crime(90) }), area('c', { crime: null })])
  const weights = { crime: 1, schools: 0, parks: 0, groceries: 0, food: 0, price: 0 }
  assert.deepEqual(rank(data, weights).ranked.map((r) => [r.area.id, r.score]), [['a', 100], ['c', 50], ['b', 0]])
})

test('with no priorities set nothing is ranked', () => {
  const data = city([area('a', { crime: null })])
  const off = { crime: 0, schools: 0, parks: 0, groceries: 0, food: 0, price: 0 }
  assert.deepEqual(rank(data, off).unranked.map((u) => u.reason), ['no priorities set'])
  // As in scoring.py, a measure with no value anywhere is left out rather than scored as average everywhere.
  assert.deepEqual(rank(data, { ...off, crime: 1 }).unranked.map((u) => u.reason), ['no priorities set'])
  assert.equal(rank(city([area('a', { crime: null }), area('b')]), { ...off, crime: 1 }).ranked.find((r) => r.area.id === 'a')!.score, 50)
})

test('school figures: state positions weighted by resident share, shares scaled to 100%, levels averaged', () => {
  const a = area('a', {
    schools: {
      elementary: [school('one', 0.9, 10), school('two', 0.6, 60), school('none', 0.1, null)],
      middle: [school('half', 1, 40)],
      high: [],
    },
  })
  const [elementary, middle, high] = schoolLevels(a)
  assert.ok(Math.abs(elementary.value! - (0.9 * 10 + 0.6 * 60) / 1.5) < 1e-9)
  assert.ok(Math.abs(elementary.shareTotal - 1.6) < 1e-9)
  assert.deepEqual(elementary.missing, ['none'])
  assert.equal(middle.value, 40)
  assert.equal(high.value, null)
  assert.ok(Math.abs(schoolValue(a)! - (30 + 40) / 2) < 1e-9)
  assert.equal(schoolValue(area('b', { schools: null })), null)
})

test('a better state position scores higher, and a school with none is scored as average', () => {
  const at = (pct: number | null) => ({ elementary: [school('E', 1, pct)], middle: [], high: [] })
  const data = city([area('low', { schools: at(80) }), area('top', { schools: at(2) }), area('none', { schools: at(null) })])
  const weights = { crime: 0, schools: 1, parks: 0, groceries: 0, food: 0, price: 0 }
  assert.deepEqual(rank(data, weights).ranked.map((r) => [r.area.id, r.score]), [['top', 100], ['none', 50], ['low', 0]])
})

test('crime is flagged as visitor-driven over 3 times the median', () => {
  const data = city([area('a', { crime: crime(10) }), area('b', { crime: crime(20) }), area('c', { crime: crime(30) }), area('d', { crime: null })])
  assert.equal(crimeMedian(data), 20)
  assert.equal(crimeVisitors(area('x', { crime: crime(60) }), 20), false)
  assert.equal(crimeVisitors(area('x', { crime: crime(60.1) }), 20), true)
})

test('a missing crime figure says why', () => {
  const data = city([])
  assert.match(crimeGap(data, area('A', { crime: null }))!, /could not place/)
  assert.match(crimeGap(data, area('A', { crime: crime(null) }))!, /fewer than 300/)
  assert.equal(crimeGap(data, area('A')), null)
  const gone = { layers: { crime: { available: false, note: 'Removed.' } } } as unknown as CityData
  assert.equal(crimeGap(gone, area('A', { crime: null })), 'Removed.')
})

test('diversity', () => {
  assert.equal(diversity(area('a', { demographics: { white: 1, black: 0 } })), 0)
  assert.equal(diversity(area('a')), 0.5)
  assert.equal(diversity(area('a', { demographics: null })), null)
  const same = city([area('a', { demographics: { white: 1, black: 0 } }), area('b')])
  const { ranked } = rank(same, DEFAULT_WEIGHTS)
  assert.equal(ranked[0].score, ranked[1].score, 'never part of the score')
})

test('map classes keep ties together and leave missing values uncoloured', () => {
  // Six of the ten are equal: they fill three fifths, which must be one class and one colour.
  const { classes, colourOf } = classify([1, 1, 1, 1, 1, 1, 2, 3, 4, 5, null])
  assert.equal(colourOf(null), null)
  assert.deepEqual(classes.map((c) => [c.min, c.max]), [[1, 1], [2, 3], [4, 5]])
  assert.equal(new Set(classes.map((c) => c.colour)).size, 3)
})

test('point in polygon with a hole', () => {
  const holed: Area['geometry'] = { type: 'Polygon', coordinates: [square.coordinates[0] as number[][], [[0.4, 0.4], [0.6, 0.4], [0.6, 0.6], [0.4, 0.6], [0.4, 0.4]]] }
  assert.equal(contains(holed, 0.2, 0.2), true)
  assert.equal(contains(holed, 0.5, 0.5), false)
  assert.equal(contains(holed, 2, 0.5), false)
})

test('the published city files rank both cities, schools included, from state positions', () => {
  for (const id of ['portland', 'seattle']) {
    const data = publishedCity(id)
    assert.equal(data.schema_version, 7)
    const { ranked } = rank(data, DEFAULT_WEIGHTS)
    assert.ok(ranked.length > 30)
    assert.ok(ranked.filter((r) => !r.missing.includes('schools')).length > 30, `${id} schools`)
    assert.ok(data.neighborhoods.every((n) => labelPoint(n.geometry)), `${id} names`)
    if (id === 'seattle') assert.equal(data.layers.school_results.credit, 'OSPI Student Information')
  }
})

test('where a low value is the good one, the classes run dark to light', () => {
  const values = [1, 2, 3, 4, 5]
  const up = classify(values)
  const down = classify(values, true)
  assert.deepEqual(down.classes.map((c) => c.colour), up.classes.map((c) => c.colour).reverse())
})

const block = (w: number, s: number, e: number, n: number) => [[w, s], [e, s], [e, n], [w, n], [w, s]]

test('search this area: what shows inside the box counts, however it overlaps', () => {
  const ell: Area['geometry'] = { type: 'Polygon', coordinates: [[[0, 0], [10, 0], [10, 1], [1, 1], [1, 10], [0, 10], [0, 0]]] }
  assert.equal(intersectsBox(ell, [-1, -1, 11, 11]), true, 'the whole area on screen')
  assert.equal(intersectsBox(ell, [5, 0.5, 6, 5]), true, 'an edge crosses the box')
  assert.equal(intersectsBox(ell, [0.2, 0.2, 0.4, 0.4]), true, 'the box is inside the area')
  assert.equal(intersectsBox(ell, [-1, 0.4, 11, 0.6]), true, 'the box cuts across with no corner of either inside')
  assert.equal(intersectsBox(ell, [5, 5, 6, 6]), false, 'inside the bounds but not the area')
  assert.equal(intersectsBox(ell, [20, 20, 21, 21]), false)
  const two: Area['geometry'] = { type: 'MultiPolygon', coordinates: [[block(0, 0, 1, 1)], [block(5, 5, 6, 6)]] }
  assert.equal(intersectsBox(two, [5.5, 5.5, 7, 7]), true)
})

test('a name point lies inside its area', () => {
  const u: Area['geometry'] = { type: 'Polygon', coordinates: [[[0, 0], [5, 0], [5, 5], [4, 5], [4, 1], [1, 1], [1, 5], [0, 5], [0, 0]]] }
  const [x, y] = labelPoint(u)!
  assert.equal(contains(u, x, y), true)
})

const every = { crime: 1, schools: 1, parks: 1, groceries: 1, food: 1, price: 1 }

test('a petal is the percentile the score uses: longer is better whichever way the figure runs', () => {
  for (const id of ['portland', 'seattle', 'los_angeles'] as const) {
    const data = publishedCity(id)
    for (const weights of [DEFAULT_WEIGHTS, every] as Partial<Record<string, number>>[]) {
      for (const r of rank(data, weights).ranked.slice(0, 40)) {
        const petals = fingerprint(data, [r.area], weights).filter((p) => p.state !== 'off')
        const total = petals.reduce((sum, p) => sum + weights[p.id]!, 0)
        const score = (100 * petals.reduce((sum, p) => sum + weights[p.id]! * (p.good ?? AVERAGE_RANK), 0)) / total
        assert.ok(Math.abs(score - r.score) < 1e-9, `${id} ${r.area.id}`)
        assert.deepEqual(petals.filter((p) => p.state === 'missing').map((p) => p.id), r.missing)
      }
    }
  }
  const data = publishedCity('portland')
  const priced = data.areas.filter((a) => a.home_value_usd !== null && a.population! >= MIN_RANKED_RESIDENTS).sort((a, b) => a.home_value_usd! - b.home_value_usd!)
  assert.ok(goodness(data, priced[0], 'price')! > goodness(data, priced.at(-1)!, 'price')!)
})

test('a missing figure and a priority left out are states of their own, never a short petal', () => {
  const data = publishedCity('portland')
  const bare = { ...data.areas[0], park_access_share: null }
  const petals = fingerprint(data, [bare], { ...DEFAULT_WEIGHTS, food: 0 })
  assert.deepEqual(petals.find((p) => p.id === 'parks'), { id: 'parks', label: 'Parks', colour: '#6a9c38', state: 'missing', good: null })
  assert.deepEqual(petals.find((p) => p.id === 'food'), { id: 'food', label: 'Food', colour: '#d0628c', state: 'off', good: null })
  const region = publishedCity('los_angeles')
  assert.equal(fingerprint(region, [region.areas[0]], DEFAULT_WEIGHTS).find((p) => p.id === 'schools')!.state, 'off')
  assert.deepEqual(petals.map((p) => p.id), MEASURES.filter((m) => m.on).map((m) => m.id), 'demographics are never part of it')
})

test('several block groups average by residents, a missing figure counting as average', () => {
  const data = publishedCity('portland')
  const [a, b] = data.areas.filter((x) => x.population! >= MIN_RANKED_RESIDENTS && x.park_access_share !== null)
  const bare = { ...b, park_access_share: null }
  const parks = fingerprint(data, [a, bare], DEFAULT_WEIGHTS).find((p) => p.id === 'parks')!
  const want = (goodness(data, a, 'parks')! * a.population! + AVERAGE_RANK * b.population!) / (a.population! + b.population!)
  assert.ok(Math.abs(parks.good! - want) < 1e-9)
})
