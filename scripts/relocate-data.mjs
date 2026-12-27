// Copies the relocate pipeline's city files into the site, keeping only what the page uses and packed small (packed.mjs). The ELA
// and math figures, the ground image and the elevation grid are always removed. A layer's values can be removed too, so a source can be taken out quickly.
//
//   node scripts/relocate-data.mjs                                  copy, applying scripts/relocate-strip.json
//   node scripts/relocate-data.mjs --strip portland:school_results  also strip this (add it to relocate-strip.json to keep it out)
//   node scripts/relocate-data.mjs --from public/data/relocate ...  strip the published files in place, without the pipeline repo
//
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { pack, unpack } from '../src/relocate/packed.mjs'

export const CITIES = ['portland', 'seattle', 'los_angeles', 'washington_dc', 'houston', 'columbus', 'tulsa', 'boise']
export const REMOVED = 'Removed from the published file.'

/** Every area with values: the neighborhoods and the block groups. */
const each = (data, change) => {
  data.areas.forEach(change)
  data.block_groups.forEach(change)
}
const schoolsOf = (area) => (area.schools ? Object.values(area.schools).flat() : [])
/** Parks, streets, water and elevation are only in the area values: the map comes from elsewhere. */
const nothingElse = () => {}

function crimeReport(report) {
  const found = report.block_group_crime
  if (!found?.by_category) return found
  return {
    violent_no_location_share: found.by_category.violent.no_location_share,
    property_no_location_share: found.by_category.property.no_location_share,
    split_share: found.split_between_block_groups_share,
  }
}

/** A city file as it is published, whatever else is stripped. Neighborhoods keep only their name and outline. */
export function publishable(data) {
  const report = {}
  // A region waiting for its results has no ranks to explain.
  const pending = data.members && !data.layers.school_results?.available
  if (data.report.school_ranks && !pending)
    report.school_ranks = Object.fromEntries(Object.entries(data.report.school_ranks).map(([level, r]) => [level, { assigned_unranked: r.assigned_unranked }]))
  const crime = crimeReport(data.report)
  if (crime) report.block_group_crime = crime
  return pack({
    schema_version: data.schema_version,
    city: data.city,
    bbox: data.bbox ?? data.ground.bbox,
    layers: data.layers,
    report,
    outline_kind: data.outline_kind,
    measures: data.measures,
    city_facts: data.city_facts,
    areas: data.areas,
    block_groups: data.block_groups,
    members: data.members,
  })
}

/** A measure whose values are gone is one the city no longer has. */
const without = (d, id) => {
  const measure = d.measures?.find((m) => m.id === id)
  if (measure) Object.assign(measure, { available: false, about_the_same_everywhere: false })
}
const clear = (id, key) => (d) => {
  each(d, (a) => (a[key] = null))
  without(d, id)
}

// For every layer, what holds its values.
const STRIP = {
  outlines: (d) => {
    const renamed = new Map(d.areas.map((a, i) => [a.name, `Area ${i + 1}`]))
    d.areas.forEach((a) => {
      a.name = renamed.get(a.name)
      a.geometry = { type: 'MultiPolygon', coordinates: [] }
    })
    d.block_groups.forEach((g) => (g.neighborhood = renamed.get(g.neighborhood) ?? null))
    delete d.report.crime_name_match
  },
  population: (d) =>
    each(d, (a) => {
      a.population = null
      if (a.crime) a.crime.per_1000_residents = null
    }),
  parks: clear('parks', 'park_access_share'),
  groceries: clear('groceries', 'grocery_access_share'),
  food_and_drink: clear('food', 'food_nearby'),
  commute: clear('commute', 'commute_minutes'),
  everyday_places: clear('everyday', 'everyday_places'),
  walkability: clear('walkability', 'walkability'),
  transit: clear('transit', 'transit_stops'),
  tree_cover: clear('tree_cover', 'tree_cover_share'),
  hazards: clear('hazards', 'hazard_loss_percentile'),
  block_groups: (d) => {
    d.block_groups = []
    delete d.report.block_group_crime
  },
  block_group_names: (d) => d.block_groups.forEach((g) => (g.name = null)),
  streets: nothingElse,
  water: nothingElse,
  home_value: clear('price', 'home_value_usd'),
  rent: (d) => each(d, (a) => (a.median_rent_usd = null)),
  demographics: (d) => each(d, (a) => (a.demographics = null)),
  crime: (d) => {
    each(d, (a) => (a.crime = null))
    without(d, 'crime')
    d.members?.forEach((m) => (m.crime = { ...m.crime, available: false, block_groups: false, offenses: null, no_location_share: null, note: REMOVED }))
    delete d.report.crime_name_match
    delete d.report.block_group_crime
  },
  // The school names and shares come from the attendance areas, so nothing about schools is left without them.
  attendance_areas: (d) => {
    each(d, (a) => (a.schools = null))
    without(d, 'schools')
    d.members?.forEach((m) => (m.schools = []))
    delete d.report.unmatched_schools
    delete d.report.school_ranks
  },
  // The ranks are calculated from the results, so they go with them.
  school_results: (d) => {
    each(d, (a) => schoolsOf(a).forEach((s) => (s.city_rank = s.city_count = s.state_top_percent = null)))
    without(d, 'schools')
    delete d.report.school_ranks
  },
  elevation: nothingElse,
}

export const LAYERS = Object.keys(STRIP)

/** A copy of a city file (the pipeline's shape, or unpacked) with these layers' values removed and the layers marked unavailable. */
export function stripLayers(data, layers) {
  const out = structuredClone(data)
  for (const name of layers) {
    if (!Object.hasOwn(STRIP, name) || !out.layers[name]) throw new Error(`unknown layer "${name}"`)
    STRIP[name](out)
    out.layers[name] = { ...out.layers[name], available: false, note: REMOVED }
  }
  return out
}

/** A pipeline file over its size limit keeps its block groups in part files beside it. */
function readCity(from, city) {
  const read = JSON.parse(readFileSync(join(from, `${city}.json`)))
  if (read.packed) return unpack(read)
  const { block_group_files: parts = [], ...data } = read
  for (const part of parts) data.block_groups = data.block_groups.concat(JSON.parse(readFileSync(join(from, part))).block_groups)
  return data
}

/** "city:layer" options added to the standing list; a city or layer that does not exist is an error, never silently ignored. */
export function stripPlan(standing, options) {
  const plan = Object.fromEntries(CITIES.map((c) => [c, new Set()]))
  const add = (city, layer) => {
    if (!plan[city]) throw new Error(`unknown city "${city}"`)
    if (!Object.hasOwn(STRIP, layer)) throw new Error(`unknown layer "${layer}"`)
    plan[city].add(layer)
  }
  for (const [city, layers] of Object.entries(standing)) layers.forEach((layer) => add(city, layer))
  for (const option of options) add(...option.split(':'))
  return plan
}

export function copyCities({ from, to, plan }) {
  for (const city of CITIES) {
    const layers = [...plan[city]]
    const out = publishable(stripLayers(readCity(from, city), layers))
    writeFileSync(join(to, `${city}.json`), JSON.stringify(out) + '\n')
    console.log(`${city}: published${layers.length ? `, also stripped ${layers.join(', ')}` : ''}`)
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
  const args = process.argv.slice(2)
  let from = resolve(root, '../relocate/out')
  const options = []
  for (let i = 0; i < args.length; i += 2) {
    if (args[i] === '--from' && args[i + 1]) from = resolve(args[i + 1])
    else if (args[i] === '--strip' && args[i + 1]) options.push(args[i + 1])
    else throw new Error(`unknown argument "${args[i]}" (use --from <folder> or --strip <city>:<layer>)`)
  }
  const standing = JSON.parse(readFileSync(join(root, 'scripts/relocate-strip.json'), 'utf8'))
  copyCities({ from, to: join(root, 'public/data/relocate'), plan: stripPlan(standing, options) })
}
