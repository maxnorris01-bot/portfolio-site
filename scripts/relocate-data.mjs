// What a published city file may hold: the pipeline repository's `make page-data` imports these to pack each city, keeping only
// what the page uses and packed small (packed.mjs). The ELA and math figures, the ground image and the elevation grid are always
// removed. A layer's values can be removed too, so a source can be taken out quickly: name it under the city in
// relocate-strip.json, pack again and upload.
import { pack } from '../src/relocate/packed.mjs'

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
