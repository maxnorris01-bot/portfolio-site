// The filters: the city file's defaults, what a visitor changes, and what a city cannot rank by.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { findCities } from '../src/relocate/cities.ts'
import { isOn, NO_CHOICES, onMeasures, panelMeasures, weightsFor, type Choices } from '../src/relocate/filters.ts'
import { placeWords } from '../src/relocate/region.ts'
import { measureState, MEASURES, rank } from '../src/relocate/scoring.ts'
import { CITIES, publishedCity } from './relocatecity.ts'

const all: Choices = { on: Object.fromEntries(MEASURES.map((m) => [m.id, true])), weight: {} }
const none: Choices = { on: Object.fromEntries(MEASURES.map((m) => [m.id, false])), weight: {} }

test('every city starts with its file’s defaults, for the measures it can rank by', () => {
  for (const { id } of CITIES) {
    const data = publishedCity(id)
    const want = data.measures!.filter((m) => m.default_on && measureState(data, m.id as never) === 'ok').map((m) => m.id)
    assert.deepEqual(onMeasures(data, NO_CHOICES).sort(), want.sort(), id)
    assert.ok(!want.includes('everyday'), id)
    assert.ok(rank(data, weightsFor(data, NO_CHOICES)).ranked.length > 0, id)
    assert.ok(rank(data, weightsFor(data, all)).ranked.length > 0, id)
    assert.equal(rank(data, weightsFor(data, none)).ranked.length, 0, id)
  }
})

test('what a city lacks cannot be turned on; what is flat there is shown and never scored', () => {
  const dc = publishedCity('washington_dc')
  assert.deepEqual(MEASURES.filter((m) => measureState(dc, m.id) === 'flat').map((m) => m.id), ['parks', 'hazards'])
  assert.ok(!isOn(dc, all, 'parks') && panelMeasures(dc, NO_CHOICES).includes('parks'))
  assert.ok(!('parks' in weightsFor(dc, all)))
  assert.ok(!panelMeasures(dc, none).includes('parks'))
  const tulsa = publishedCity('tulsa')
  for (const id of ['crime', 'schools'] as const) {
    assert.equal(measureState(tulsa, id), 'unavailable')
    assert.ok(!isOn(tulsa, all, id) && !panelMeasures(tulsa, all).includes(id))
  }
})

test('a choice carries over to the next city; what was never touched follows that city', () => {
  const choices: Choices = { on: { transit: true, food: false }, weight: { price: 5 } }
  for (const id of ['portland', 'tulsa']) {
    const weights = weightsFor(publishedCity(id), choices)
    assert.deepEqual([weights.transit, weights.food, weights.price, weights.commute], [1, undefined, 5, 2], id)
  }
})

test('the cities are found by any of their words, and ZIP cities say ZIP codes', () => {
  assert.equal(findCities(CITIES, '').length, 8)
  assert.deepEqual(findCities(CITIES, 'tul').map((c) => c.id), ['tulsa'])
  assert.deepEqual(findCities(CITIES, 'TX').map((c) => c.id), ['houston'])
  assert.deepEqual(findCities(CITIES, 'pasadena').map((c) => c.id), ['los_angeles'])
  assert.deepEqual(findCities(CITIES, 'washington').map((c) => c.id), ['seattle', 'washington_dc'])
  assert.deepEqual(findCities(CITIES, 'nowhere'), [])
  assert.deepEqual(CITIES.filter((c) => placeWords(publishedCity(c.id)).one === 'ZIP code').map((c) => c.id), ['houston', 'columbus', 'tulsa', 'boise'])
})
