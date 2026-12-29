import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { cityFileUrl } from '../src/relocate/dataAddress.ts'

test('with no data address the city files are the ones in the repository', () => {
  for (const address of [undefined, '', '  ']) assert.equal(cityFileUrl('tulsa', address), '/data/relocate/tulsa.json')
})

test('with a data address they are read from its root', () => {
  for (const address of ['https://data.example', 'https://data.example/', ' https://data.example// ']) assert.equal(cityFileUrl('tulsa', address), 'https://data.example/tulsa.json')
})

test('the page passes the setting to it', () => {
  const page = readFileSync(new URL('../src/relocate/RelocatePage.tsx', import.meta.url), 'utf8')
  assert.match(page, /fetch\(cityFileUrl\(id, import\.meta\.env\.VITE_RELOCATE_DATA_URL\)/)
})
