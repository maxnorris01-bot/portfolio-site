import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MUTED } from '../src/relocate/classes.ts'
import { colourAreas } from '../src/relocate/colouring.ts'
import { bounds, type Box } from '../src/relocate/geo.ts'
import { rankPlaces } from '../src/relocate/neighborhoods.ts'
import { crimeMedian, crimeVisitors, DEFAULT_WEIGHTS, MIN_RANKED_RESIDENTS, rank } from '../src/relocate/scoring.ts'
import { onScreen, searchReducer, WHOLE_CITY, type Search } from '../src/relocate/search.ts'
import { publishedCity } from './relocatecity.ts'

const city = publishedCity('portland')
const { ranked } = rank(city, DEFAULT_WEIGHTS)
const [west, south, east, north] = bounds(city.areas[ranked[40].index].geometry)!
const box: Box = [west - 0.01, south - 0.01, east + 0.01, north + 0.01]

/** What the page draws and lists for a search state. */
function shown(state: Search) {
  const inView = state.region ? onScreen(city.areas, state.region) : null
  return { places: rankPlaces(city, ranked, 'best', inView).places, colours: colourAreas(city, ranked, 'score', inView).colours }
}

test('a searched region stays through panning and zooming', () => {
  const searched = searchReducer(WHOLE_CITY, { type: 'search', box })
  const before = shown(searched)
  assert.ok(before.places.length > 0 && before.places.length < shown(WHOLE_CITY).places.length)
  // Every pan and zoom the viewer makes reaches the page as "moved".
  let state = searched
  for (let i = 0; i < 5; i++) state = searchReducer(state, { type: 'moved' })
  assert.equal(state.region, box)
  assert.equal(state.moved, true)
  assert.deepEqual(shown(state), before)
})

test('only searching again or showing the whole city changes the region', () => {
  const moved = searchReducer(searchReducer(WHOLE_CITY, { type: 'search', box }), { type: 'moved' })
  const other: Box = [-122.7, 45.5, -122.6, 45.55]
  assert.deepEqual(searchReducer(moved, { type: 'search', box: other }), { region: other, moved: false })
  assert.deepEqual(searchReducer(moved, { type: 'wholeCity' }), WHOLE_CITY)
  assert.deepEqual(searchReducer(WHOLE_CITY, { type: 'moved' }), { region: null, moved: true })
})

test('removing a search leaves the map and offers another; the whole city starts over', () => {
  const searched = searchReducer(WHOLE_CITY, { type: 'search', box })
  assert.deepEqual(searchReducer(searched, { type: 'remove' }), { region: null, moved: true })
})

test('the crime view hatches block groups under 300 residents and those driven by visitors, and no other view does', () => {
  for (const id of ['portland', 'seattle', 'los_angeles'] as const) {
    const data = publishedCity(id)
    const crime = colourAreas(data, rank(data, DEFAULT_WEIGHTS).ranked, 'crime', null)
    const median = crimeMedian(data)
    data.areas.forEach((area, i) => {
      const small = area.population !== null && area.population < MIN_RANKED_RESIDENTS
      const want = small ? 'small' : crimeVisitors(area, median) ? 'visitors' : null
      assert.equal(crime.hatched[i], want)
      if (want) assert.equal(crime.colours[i], MUTED)
    })
    assert.ok(crime.hatched.includes('small') && crime.hatched.includes('visitors'), id)
    const top = Math.max(...crime.classes.map((c) => c.max))
    assert.ok(top <= 3 * median!, 'hatched rates do not set the classes')
    assert.ok(colourAreas(data, [], 'parks', null).hatched.every((h) => h === null))
  }
})
