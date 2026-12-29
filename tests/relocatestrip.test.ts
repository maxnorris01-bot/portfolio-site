import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { CITIES, copyCities, LAYERS, publishable, REMOVED, stripLayers, stripPlan } from '../scripts/relocate-data.mjs'
import { unpack } from '../src/relocate/packed.mjs'
import { DEFAULT_WEIGHTS, rank } from '../src/relocate/scoring.ts'
import { cityData, type CityFile } from '../src/relocate/types.ts'
import { published as read } from './relocatecity.ts'

const portland = unpack(JSON.parse(read('portland')) as object)
const schools = (d: CityFile) => d.block_groups.flatMap((a) => (a.schools ? Object.values(a.schools).flat() : []))

test('every layer in a city file can be stripped', () => {
  assert.deepEqual([...LAYERS].sort(), Object.keys(portland.layers).sort())
  for (const layer of LAYERS) {
    const out = stripLayers(portland, [layer])
    assert.equal(out.layers[layer].available, false, layer)
    assert.equal(out.layers[layer].note, REMOVED, layer)
    assert.doesNotThrow(() => rank(cityData(out), DEFAULT_WEIGHTS), layer)
    assert.doesNotThrow(() => unpack(publishable(out)), layer)
  }
})

test('stripping removes the values and leaves the rest and the original alone', () => {
  const before = JSON.stringify(portland)
  const results = stripLayers(portland, ['school_results'])
  assert.ok(schools(results).every((s) => s.city_rank === null && s.city_count === null && s.state_top_percent === null && s.name))
  assert.equal(results.report.school_ranks, undefined)
  assert.deepEqual(results.block_groups.map((a) => a.crime), portland.block_groups.map((a) => a.crime))

  const crime = stripLayers(portland, ['crime'])
  assert.ok(crime.block_groups.every((a) => a.crime === null))
  assert.equal(crime.report.block_group_crime, undefined)

  const gone = stripLayers(portland, ['attendance_areas', 'home_value', 'demographics'])
  assert.ok(gone.block_groups.every((a) => a.schools === null && a.home_value_usd === null && a.demographics === null))
  assert.equal(JSON.stringify(portland), before)
})

test('the published files hold no ELA or math figure, no ground image and no elevation', () => {
  for (const city of CITIES) {
    const text = read(city)
    assert.doesNotMatch(text, /"(ela|math|school_result_unit|image|elevation|elevation_data)":\s*[^{]/, city)
    assert.doesNotMatch(text, /data:image/, city)
    const data = unpack(JSON.parse(text) as object)
    assert.ok(data.block_groups.length > 100, city)
    // A district list adds where it came from; DC's own 0–100 score is not carried.
    for (const school of schools(data)) for (const key of Object.keys(school)) assert.ok(['city_count', 'city_rank', 'district', 'district_list', 'name', 'resident_share', 'state_top_percent'].includes(key), `${city} ${key}`)
    // Neighborhoods are a name and an outline; nothing of the pipeline's neighborhood figures is carried.
    for (const n of data.areas) assert.deepEqual(Object.keys(n).sort(), city === 'los_angeles' ? ['city', 'geometry', 'name'] : ['geometry', 'name'], city)
    assert.ok(text.length < (city === 'los_angeles' ? 1_200_000 : 700_000), `${city} is ${text.length} bytes`)
  }
})

test('publishing removes them from a pipeline file, block groups included, and leaves the original alone', () => {
  const ring = [[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]]
  const school = { name: 'A', ela: 'withheld-reading', math: 'withheld-numeracy', resident_share: 1, city_rank: 1, city_count: 2, state_top_percent: 3 }
  const group = {
    id: '000000000001', neighborhood: 'N', geometry: { type: 'Polygon', coordinates: [ring] }, population: 10, park_access_share: 0.5,
    grocery_access_share: null, food_nearby: 2, home_value_usd: null, median_rent_usd: 900, demographics: { white: 1 },
    crime: { violent: 1, property: 2, per_1000_residents: null }, schools: { elementary: [school], middle: [], high: [] },
  }
  const source = {
    schema_version: 4, city: { id: 'x' }, school_result_unit: 'percent', layers: {}, report: {},
    ground: { bbox: [0, 0, 1, 1], width: 2, height: 2, image: 'data:image/jpeg;base64,xx' },
    elevation: { data: 'xx' },
    areas: [{ name: 'N', geometry: { type: 'Polygon', coordinates: [ring] }, schools: { elementary: [school] }, park_access_share: 1 }],
    block_groups: [group],
  }
  const before = JSON.stringify(source)
  const out = publishable(source)
  assert.doesNotMatch(JSON.stringify(out), /ela|math|data:image|withheld/)
  const back = unpack(out)
  const kept = Object.fromEntries(Object.entries(school).filter(([key]) => key !== 'ela' && key !== 'math'))
  assert.deepEqual(back.block_groups[0].schools!.elementary, [kept])
  assert.deepEqual(back.block_groups[0].geometry, { type: 'MultiPolygon', coordinates: [[ring]] })
  assert.deepEqual([back.block_groups[0].neighborhood, back.block_groups[0].crime, back.block_groups[0].demographics], ['N', group.crime, { white: 1 }])
  assert.equal(JSON.stringify(source), before)
})

test('the plan joins the standing list and the options, and refuses a misspelling', () => {
  const plan = stripPlan({ portland: ['crime'] }, ['seattle:rent', 'portland:parks'])
  assert.deepEqual([...plan.portland], ['crime', 'parks'])
  assert.deepEqual([...plan.seattle], ['rent'])
  assert.throws(() => stripPlan({}, ['portland:schools']), /unknown layer/)
  assert.throws(() => stripPlan({}, ['boston:crime']), /unknown city/)
  assert.throws(() => stripPlan({ portland: ['crimes'] }, []), /unknown layer/)
})

test('copying publishes each city, stripping only where asked', () => {
  const dir = mkdtempSync(join(tmpdir(), 'relocate-strip-'))
  try {
    const to = join(dir, 'out')
    mkdirSync(to)
    for (const city of CITIES) writeFileSync(join(dir, `${city}.json`), read(city))
    copyCities({ from: dir, to, plan: stripPlan({}, ['portland:school_results']) })
    // Publishing a published file changes nothing.
    assert.equal(readFileSync(join(to, 'seattle.json'), 'utf8'), read('seattle'))
    assert.ok(schools(unpack(JSON.parse(readFileSync(join(to, 'portland.json'), 'utf8')) as object)).every((s) => s.state_top_percent === null))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
