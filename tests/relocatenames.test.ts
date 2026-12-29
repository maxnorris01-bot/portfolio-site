// What a visitor reads, rendered from the published files: block groups go by name, and no Census number shows anywhere.
import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createElement, type ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import { CITIES } from '../src/data/relocate.ts'
import { areaTitle } from '../src/relocate/format.ts'
import { rankPlaces } from '../src/relocate/neighborhoods.ts'
import { crimeMedian, DEFAULT_WEIGHTS, rank } from '../src/relocate/scoring.ts'
import { publishedCity } from './relocatecity.ts'

const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'silent' })
after(() => vite.close())
const load = async (path: string) => (await vite.ssrLoadModule(path)) as Record<string, ComponentType<Record<string, unknown>>>
const Profile = (await load('/src/relocate/Profile.tsx')).default
const Credits = (await load('/src/relocate/Credits.tsx')).default
const { PlaceList, UnplacedList } = await load('/src/relocate/PlaceList.tsx')

/** The words on screen, and those read out or shown on hovering. */
const visible = (html: string) =>
  [html.replace(/<a [^>]*>|<[^>]+>/g, ' '), ...[...html.matchAll(/(?:aria-label|title|alt)="([^"]*)"/g)].map((m) => m[1])].join(' ')

test('block groups are named, never numbered, wherever they appear', () => {
  for (const city of CITIES) {
    const data = publishedCity(city.id)
    const { ranked, unranked } = rank(data, DEFAULT_WEIGHTS)
    const cityMedian = crimeMedian(data)
    const { places, unplaced } = rankPlaces(data, ranked, 'best')
    const nothing = () => {}
    const texts = [
      visible(renderToStaticMarkup(createElement(PlaceList, { data, places, mode: 'best', chosen: null, cityMedian, colourOf: () => '#000000', onPick: nothing, onPreview: nothing }))),
      visible(renderToStaticMarkup(createElement(UnplacedList, { unplaced, onPick: nothing, onPreview: nothing }))),
      visible(renderToStaticMarkup(createElement(Credits, { data, open: true, onToggle: nothing }))),
      // The hover label's and the profile heading's words.
      ...data.areas.map(areaTitle),
      ...data.areas.map((area, index) => {
        const at = ranked.findIndex((r) => r.index === index)
        const place = at >= 0 ? { rank: at + 1, of: ranked.length, entry: ranked[at] } : { reason: unranked.find((u) => u.index === index)!.reason }
        const text = visible(renderToStaticMarkup(createElement(Profile, { data, city, area, place, onClose: nothing })))
        assert.match(area.name!, /^near \S/)
        // The header gives the neighborhood, then the streets with "and".
        const html = (s: string) => s.replace(/&/g, '&amp;').replace(/'/g, '&#x27;')
        const streets = area.name!.includes(' & ') ? area.name!.replace(/^near /, '').replace(' & ', ' and ') : area.name!
        for (const part of [area.neighborhood ?? '', streets]) assert.ok(text.includes(html(part)), `${area.id} is named in its profile`)
        return text
      }),
    ]
    // A block group's number is 12 digits, its tract's 11; neither, and no "block group 2" or "tract 41.01".
    const numbered = texts.find((t) => /\d{11}|\b(block group|tract) \d/i.test(t))
    assert.equal(numbered, undefined, city.id)
    assert.match(texts[0], /\bnear \S/, 'the best spot is named on each row')
  }
})
