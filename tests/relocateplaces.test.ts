import assert from 'node:assert/strict'
import { test } from 'node:test'
import { UNRANKED } from '../src/relocate/classes.ts'
import { SCORE_STOPS } from '../src/relocate/palette.ts'
import { CLEAR, colourAreas } from '../src/relocate/colouring.ts'
import { rankPlaces, TOP } from '../src/relocate/neighborhoods.ts'
import type { Ranked } from '../src/relocate/scoring.ts'
import type { Area, CityData } from '../src/relocate/types.ts'

const area = (neighborhood: string | null, population: number, food: number | null = 1) =>
  ({ neighborhood, population, food_nearby: food }) as unknown as Area
const data = (areas: Area[], names: string[]) => ({ areas, neighborhoods: names.map((name) => ({ name })) }) as unknown as CityData
/** Block groups with these scores, as `rank` returns them: best first. */
const scored = (areas: Area[], scores: number[]): Ranked[] =>
  scores.map((score, index) => ({ area: areas[index], index, score, missing: [] })).sort((a, b) => b.score - a.score)

// Peak: one very good small area and a poor large one. Even: two middling ones.
const areas = [area('Peak', 300), area('Peak', 2700), area('Even', 1000), area('Even', 1000), area(null, 1000)]
const city = data(areas, ['Even', 'Peak', 'Empty'])
const ranked = scored(areas, [90, 20, 60, 50, 99])

test('Best spot orders by the highest block group, Whole neighborhood by the resident-weighted average', () => {
  const best = rankPlaces(city, ranked, 'best').places
  assert.deepEqual(best.map((p) => [p.name, p.score, p.rank, p.best]), [['Peak', 90, 1, 0], ['Even', 60, 2, 2]])
  const whole = rankPlaces(city, ranked, 'whole').places
  // Peak: (90 × 300 + 20 × 2700) / 3000 = 27
  assert.deepEqual(whole.map((p) => [p.name, p.score, p.rank]), [['Even', 55, 1], ['Peak', 27, 2]])
  assert.equal(whole[1].best, 0, 'the best block group is the same in both')
})

test('a neighborhood with no ranked block group is listed as not ranked, with why', () => {
  assert.deepEqual(rankPlaces(city, ranked, 'best').unplaced, [{ name: 'Empty', reason: 'no block group has most of its residents here' }])
  const small = scored(areas.slice(0, 2), [1, 2])
  assert.deepEqual(rankPlaces(city, small, 'best').unplaced.map((u) => [u.name, u.reason]), [['Even', 'none of its block groups can be ranked'], ['Empty', 'no block group has most of its residents here']])
})

test('each row counts its block groups in the city’s top 20', () => {
  const many = Array.from({ length: 30 }, (_, i) => area(i < 25 ? 'Big' : 'Rest', 1000))
  const { places } = rankPlaces(data(many, ['Big', 'Rest']), scored(many, many.map((_, i) => 100 - i)), 'best')
  assert.equal(TOP, 20)
  assert.deepEqual(places.map((p) => [p.name, p.top, p.of]), [['Big', 20, 25], ['Rest', 0, 5]])
})

test('search this area lists what is on screen, ordered by it, with city-wide scores and ranks', () => {
  // Only Peak's poor area and one of Even's are in view.
  const { places } = rankPlaces(city, ranked, 'best', new Set([1, 3]))
  assert.deepEqual(places.map((p) => [p.name, p.score, p.rank, p.best]), [['Even', 60, 2, 2], ['Peak', 90, 1, 0]])
  assert.deepEqual(places.map((p) => p.spot), [3, 1], 'the block group shown is the best inside the region')
  assert.deepEqual(rankPlaces(city, ranked, 'whole', new Set([0])).places.map((p) => [p.name, p.score]), [['Peak', 27]])
  assert.deepEqual(rankPlaces(city, ranked, 'best', new Set()).places, [])
})

test('the score colours compare only what is in view', () => {
  const all = colourAreas(city, ranked, 'score', null)
  assert.deepEqual(all.range, [20, 99])
  const near = colourAreas(city, ranked, 'score', new Set([2, 3]))
  assert.deepEqual(near.range, [50, 60])
  assert.equal(near.colours[3], SCORE_STOPS.standard[0])
  assert.equal(near.colours[2], SCORE_STOPS.standard[5], 'the whole gradient between the two compared')
  assert.equal(colourAreas(city, ranked, 'score', null, 'friendly').colours[4], SCORE_STOPS.friendly[5])
  // Outside the region: left clear, and the scores themselves do not change.
  assert.deepEqual([near.colours[0], near.colours[1], near.colours[4]], [CLEAR, CLEAR, CLEAR])
  assert.deepEqual(near.values, all.values)
  assert.equal(colourAreas(city, ranked.slice(1), 'score', null).colours[4], UNRANKED)
})

test('single-measure colours compare only what is in view', () => {
  const measured = data([1, 2, 3, 4, 5, 100, null].map((v) => area('N', 1000, v)), ['N'])
  const all = colourAreas(measured, [], 'food', null)
  assert.equal(all.classes.at(-1)!.max, 100)
  const near = colourAreas(measured, [], 'food', new Set([0, 1, 2]))
  assert.deepEqual(near.classes.map((c) => [c.min, c.max]), [[1, 1], [2, 2], [3, 3]])
  assert.deepEqual(near.colours.slice(3), [CLEAR, CLEAR, CLEAR, CLEAR])
  assert.notEqual(all.colours[6], CLEAR, 'with no region, no figure stays grey')
})
