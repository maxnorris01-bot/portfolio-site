import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { LayerSpecification, StyleSpecification } from 'maplibre-gl'
import { buildStyle, EDGES_FROM_ZOOM, latinNames, NAMES_FROM_ZOOM } from '../src/relocate/mapstyle.ts'
import { contrast, FILL_OPACITY, gradient, gradientCss, inkOn, LAND, luminance, MEASURE_INKS, NAVY, onMap, readScoreSet, saveScoreSet, SCORE_STOPS, scoreRange, scoreScale, STOP_AT } from '../src/relocate/palette.ts'
import { UNRANKED } from '../src/relocate/classes.ts'
import { titleCase } from '../src/relocate/names.ts'
import { onScreen } from '../src/relocate/search.ts'
import { floorAtSeaLevel } from '../src/relocate/terrain.ts'
import { colourOptions, ordinal, rangeLabel } from '../src/relocate/format.ts'
import { bounds } from '../src/relocate/geo.ts'
import { publishedCity } from './relocatecity.ts'

const portland = publishedCity('portland')

test('search this area: the block groups on screen', () => {
  const tenth = portland.areas[10]
  const box = bounds(tenth.geometry)!
  const [x, y] = [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2]
  const found = onScreen(portland.areas, [x - 0.002, y - 0.002, x + 0.002, y + 0.002])
  assert.ok(found.size >= 1 && found.size < 10)
  assert.equal(onScreen(portland.areas, [0, 0, 1, 1]).size, 0)
  assert.equal(onScreen(portland.areas, [-180, -90, 180, 90]).size, portland.areas.length)
})

const layer = (id: string, type = 'line'): LayerSpecification => ({ id, type, source: 'openmaptiles' }) as LayerSpecification
const base = {
  version: 8,
  glyphs: 'g',
  sources: { openmaptiles: { type: 'vector', url: 'u' } },
  layers: [layer('background', 'background'), layer('park', 'fill'), layer('water', 'fill'), layer('landcover_wood', 'fill'), layer('highway_minor'), layer('label_other', 'symbol'), layer('label_city', 'symbol')],
} as unknown as StyleSpecification
const nothing = { type: 'FeatureCollection' as const, features: [] }

test('the fills go over the streets and relief, water over the fills, outlines and names over everything', () => {
  const style = buildStyle(base, nothing, nothing, nothing, 4)
  assert.deepEqual(style.layers.map((l) => l.id), ['background', 'park', 'landcover_wood', 'relief', 'highway_minor', 'area-fill', 'area-hatch', 'unranked-hatch', 'unranked-line', 'water', 'street-over', 'area-line', 'hood-line', 'region-casing', 'region-line', 'preview-hood', 'preview-casing', 'preview-line', 'selected-casing', 'selected-line', 'label_city', 'area-name'])
  assert.equal(style.layers.find((l) => l.id === 'label_city')!.maxzoom! > NAMES_FROM_ZOOM, true)
  assert.ok(style.sources.openmaptiles && style.sources.terrain && style.sources.areas)
})

test('with no background map the neighborhoods still draw, on a plain colour', () => {
  const style = buildStyle(null, nothing, nothing, nothing, null)
  assert.deepEqual(style.layers.map((l) => l.id), ['plain', 'relief', 'area-fill', 'area-hatch', 'unranked-hatch', 'unranked-line', 'area-line', 'hood-line', 'region-casing', 'region-line', 'preview-hood', 'preview-casing', 'preview-line', 'selected-casing', 'selected-line'])
  assert.equal(style.glyphs, undefined)
  assert.deepEqual(Object.keys(style.sources), ['terrain', 'areas', 'hoods', 'names', 'region'])
})

test('block group edges show only close in', () => {
  const style = buildStyle(base, nothing, nothing, nothing, null)
  assert.equal(style.layers.find((l) => l.id === 'area-line')!.minzoom, EDGES_FROM_ZOOM)
})

test('the two gradients have the stops asked for, at the positions asked for', () => {
  assert.deepEqual(SCORE_STOPS.standard, ['#d8705f', '#eda275', '#f3d58c', '#c9d08c', '#7faa7c', '#235a4e'])
  assert.deepEqual(SCORE_STOPS.friendly, ['#d8705f', '#eda275', '#f3d58c', '#a7b0b4', '#7893ad', '#243d6b'])
  assert.deepEqual(STOP_AT, [0, 0.25, 0.5, 0.7, 0.85, 1])
  for (const set of ['standard', 'friendly'] as const) assert.deepEqual(STOP_AT.map((t) => gradient(set, t)), SCORE_STOPS[set])
})

test('text on every colour a score can have meets WCAG AA: navy or white, and black only where neither does', () => {
  for (const set of ['standard', 'friendly'] as const) {
    let black = 0
    for (let i = 0; i <= 10_000; i++) {
      const fill = onMap(gradient(set, i / 10_000))
      const ink = inkOn(fill)
      assert.ok(contrast(fill, ink) >= 4.5, `${set} ${fill}`)
      const better = contrast(fill, NAVY) >= contrast(fill, '#ffffff') ? NAVY : '#ffffff'
      if (contrast(fill, better) >= 4.5) assert.equal(ink, better)
      else black++
    }
    assert.ok(black > 0 && black < 300, `${set}: black on ${black} of 10001`)
  }
  assert.equal(inkOn(UNRANKED), NAVY)
  assert.ok(luminance('#ffffff') > 0.99)
  for (const colour of Object.values(MEASURE_INKS)) assert.ok(contrast(colour, '#fffefa') >= 3, colour)
})

test('a fill looks on the map as the chips and legend paint it: at the fill opacity over the land the style sets', () => {
  const style = buildStyle(base, nothing, nothing, nothing, null)
  const paint = (id: string) => (style.layers.find((l) => l.id === id) as { paint: Record<string, unknown> }).paint
  assert.equal(paint('background')['background-color'], LAND)
  assert.equal((paint('area-fill')['fill-opacity'] as unknown[]).at(-1), FILL_OPACITY)
  assert.equal(onMap(LAND), LAND)
  assert.equal(onMap('#000000'), '#2c2c2b')
  assert.ok(gradientCss('standard').includes(`${onMap('#235a4e')} 100%`))
})

test('“Not ranked” is far paler than every score colour, and set apart from the land by hatching and an outline', () => {
  for (const set of ['standard', 'friendly'] as const)
    for (let i = 0; i <= 100; i++) assert.ok(luminance(UNRANKED) - luminance(onMap(gradient(set, i / 100))) > 0.2)
  assert.ok(luminance(UNRANKED) > luminance(LAND))
  const style = buildStyle(base, nothing, nothing, nothing, null)
  assert.deepEqual(style.layers.filter((l) => l.id.startsWith('unranked')).map((l) => l.type), ['fill', 'line'])
})

test('a score is coloured by its value between the lowest and highest compared', () => {
  const scale = scoreScale([10, 20, 20, 30, 90], 'standard')
  assert.deepEqual([10, 20, 30, 90].map(scale), [0, 0.125, 0.25, 1].map((t) => gradient('standard', t)))
  assert.equal(scale(95), gradient('standard', 1), 'one above all of them')
  assert.equal(scale(1), gradient('standard', 0))
  assert.equal(scoreScale([50, 50], 'friendly')(50), gradient('friendly', 1), 'all equal: the top colour')
  assert.deepEqual(scoreRange([20, 10, 90]), [10, 90])
  assert.equal(scoreRange([]), null)
})

test('the colour choice is remembered, and a browser without storage still works', () => {
  const kept = new Map<string, string>()
  const store = () => ({ getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) })
  assert.equal(readScoreSet(store), 'standard')
  saveScoreSet('friendly', store)
  assert.equal(readScoreSet(store), 'friendly')
  saveScoreSet('standard', store)
  assert.equal(readScoreSet(store), 'standard')
  const blocked = () => {
    throw new Error('SecurityError')
  }
  assert.equal(readScoreSet(blocked), 'standard')
  assert.doesNotThrow(() => saveScoreSet('friendly', blocked))
  assert.equal(readScoreSet(), 'standard', 'no window at all')
})

test('Seattle’s names in title case, with slashes and abbreviations kept', () => {
  assert.deepEqual(['SLU/CASCADE', 'ROOSEVELT/RAVENNA', 'EASTLAKE - EAST', 'FAUNTLEROY SW', 'SODO', 'LAKECITY', 'QUEEN ANNE'].map(titleCase), [
    'SLU/Cascade', 'Roosevelt/Ravenna', 'Eastlake - East', 'Fauntleroy SW', 'SoDo', 'Lake City', 'Queen Anne',
  ])
  const seattle = publishedCity('seattle')
  const names = seattle.neighborhoods.map((n) => n.name)
  assert.ok(names.includes('Greenwood') && names.includes('SLU/Cascade'))
  assert.ok(names.every((n) => n !== n.toUpperCase() || n === 'SLU'))
  assert.ok(seattle.areas.every((a) => a.neighborhood === null || names.includes(a.neighborhood)))
})

test('terrain pixels below sea level become 0 m and others are left', () => {
  const metres = (p: Uint8ClampedArray, i: number) => p[i] * 256 + p[i + 1] + p[i + 2] / 256 - 32768
  // -24000 m, -0.5 m, 0 m, 158 m
  const pixels = new Uint8ClampedArray([34, 64, 0, 255, 127, 255, 128, 255, 128, 0, 0, 255, 128, 158, 0, 255])
  floorAtSeaLevel(pixels)
  assert.deepEqual([0, 4, 8, 12].map((i) => metres(pixels, i)), [0, 0, 0, 158])
  assert.equal(pixels[3], 255)
})

test('ordinals', () => {
  assert.deepEqual([1, 2, 3, 4, 8, 11, 12, 13, 21, 22, 101, 111].map(ordinal), ['1st', '2nd', '3rd', '4th', '8th', '11th', '12th', '13th', '21st', '22nd', '101st', '111th'])
})

test('legend ranges', () => {
  const of = (id: string) => colourOptions.find((o) => o.id === id)!
  assert.equal(rangeLabel(of('schools'), 4, 8), 'top 4–8%')
  assert.equal(rangeLabel(of('schools'), 4, 4), 'top 4%')
  assert.equal(rangeLabel(of('crime'), 3, 9), '3–9')
})

test('a background label in two scripts is cut to the Latin name; other labels are left alone', () => {
  const label = (field: unknown) => ({ id: 'label_town', type: 'symbol', source: 'openmaptiles', layout: { 'text-field': field, 'text-size': 12 } }) as unknown as LayerSpecification
  const both = label(['case', ['has', 'name:nonlatin'], ['concat', ['get', 'name:latin'], ['get', 'name:nonlatin']], ['get', 'name']])
  const cut = latinNames(both) as { layout: Record<string, unknown> }
  assert.doesNotMatch(JSON.stringify(cut), /nonlatin/)
  assert.equal(cut.layout['text-size'], 12)
  const shield = label(['to-string', ['get', 'ref']])
  assert.equal(latinNames(shield), shield)
})
