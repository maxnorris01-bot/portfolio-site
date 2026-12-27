// Reads a published city file the way the page does.
import { readFileSync } from 'node:fs'
import { unpack } from '../src/relocate/packed.mjs'
import { cityData } from '../src/relocate/types.ts'

export const published = (city: string) => readFileSync(new URL(`../public/data/relocate/${city}.json`, import.meta.url), 'utf8')
export const publishedCity = (city: string) => cityData(unpack(JSON.parse(published(city)) as object))
