// The city list from the data address: in order of name, opening on Portland.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { openingCity, parseCities } from '../src/relocate/catalog.ts'

const list = (...ids: string[]) => ({ cities: ids.map((id) => ({ id })) })

test('cities are listed by name, whatever order they were uploaded in', () => {
  const cities = parseCities(list('portland', 'seattle', 'new_york', 'austin'))
  assert.deepEqual(cities.map((c) => c.name), ['Austin', 'New York', 'Portland', 'Seattle'])
})

test('Portland opens first, or the first city of a list without it', () => {
  assert.equal(openingCity(parseCities(list('seattle', 'austin', 'portland'))), 'portland')
  assert.equal(openingCity(parseCities(list('seattle', 'austin'))), 'austin')
})
