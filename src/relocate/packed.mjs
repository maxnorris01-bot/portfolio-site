// The published form of a city file, and the way back. Outlines are whole numbers (degrees x 10,000, about 10 m) stored as steps
// from the previous point; block groups are stored column by column; each school appears once. scripts/relocate-data.mjs packs
// and the page unpacks, so both read this one file.

const LEVELS = ['elementary', 'middle', 'high']
const SCALE = 1e4
const NUMBERS = ['population', 'park_access_share', 'grocery_access_share', 'food_nearby', 'home_value_usd', 'median_rent_usd',
  'commute_minutes', 'walkability', 'everyday_places', 'transit_stops', 'tree_cover_share', 'hazard_loss_percentile']

/** A ring as [x, y, dx, dy, ...]; repeated points after rounding are dropped, and so is a ring that collapses. */
function packRing(ring) {
  const out = []
  let lastX = 0
  let lastY = 0
  for (const [lon, lat] of ring) {
    const x = Math.round(lon * SCALE)
    const y = Math.round(lat * SCALE)
    if (out.length && x === lastX && y === lastY) continue
    out.push(x - lastX, y - lastY)
    lastX = x
    lastY = y
  }
  return out.length >= 8 ? out : null
}

function unpackRing(steps) {
  const ring = []
  let x = 0
  let y = 0
  for (let i = 0; i < steps.length; i += 2) {
    x += steps[i]
    y += steps[i + 1]
    ring.push([x / SCALE, y / SCALE])
  }
  return ring
}

/** Always a list of polygons, each a list of rings (the first the outside). */
function packGeometry(geometry) {
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates
  return polygons.flatMap((rings) => {
    const [outer, ...holes] = rings.map(packRing)
    return outer ? [[outer, ...holes.filter(Boolean)]] : []
  })
}

const unpackGeometry = (packed) => ({ type: 'MultiPolygon', coordinates: packed.map((rings) => rings.map(unpackRing)) })

export function pack(data) {
  const names = data.areas.map((a) => a.name)
  const schools = Object.fromEntries(LEVELS.map((level) => [level, []]))
  const seen = Object.fromEntries(LEVELS.map((level) => [level, new Map()]))
  const schoolAt = (level, { name, city_rank, city_count, state_top_percent, district, district_list }) => {
    // Only a region's schools name a district.
    const record = [name, city_rank, city_count, state_top_percent, ...(district === undefined ? [] : [district, district_list ? 1 : 0])]
    const key = JSON.stringify(record)
    if (!seen[level].has(key)) seen[level].set(key, schools[level].push(record) - 1)
    return seen[level].get(key)
  }
  const groups = data.block_groups
  const shares = [...new Set(groups.flatMap((g) => Object.keys(g.demographics ?? {})))]
  const columns = {
    id: groups.map((g) => g.id),
    name: groups.map((g) => g.name),
    neighborhood: groups.map((g) => (g.neighborhood === null ? null : names.indexOf(g.neighborhood))),
    geometry: groups.map((g) => packGeometry(g.geometry)),
    ...Object.fromEntries(NUMBERS.map((key) => [key, groups.map((g) => g[key])])),
    demographics: groups.map((g) => (g.demographics ? shares.map((k) => g.demographics[k] ?? null) : null)),
    crime: groups.map((g) => (g.crime ? [g.crime.violent, g.crime.property, g.crime.per_1000_residents] : null)),
    schools: groups.map((g) => (g.schools ? LEVELS.map((level) => g.schools[level].map((s) => [schoolAt(level, s), s.resident_share])) : null)),
  }
  return {
    packed: 3,
    schema_version: data.schema_version,
    city: data.city,
    bbox: data.bbox,
    layers: data.layers,
    report: data.report,
    outline_kind: data.outline_kind,
    measures: data.measures,
    city_facts: data.city_facts,
    neighborhoods: data.areas.map((a) => ({ name: a.name, geometry: packGeometry(a.geometry), ...(a.city === undefined ? {} : { city: a.city }) })),
    ...(data.members === undefined ? {} : { members: data.members }),
    demographic_keys: shares,
    schools,
    block_groups: columns,
  }
}

export function unpack(file) {
  if (file.packed !== 3) throw new Error('not a city file this version of the page can read')
  const c = file.block_groups
  const school = (level, [at, resident_share]) => {
    const [name, city_rank, city_count, state_top_percent, district, listed] = file.schools[level][at]
    const where = district === undefined ? {} : { district, ...(listed ? { district_list: true } : {}) }
    return { name, resident_share, city_rank, city_count, state_top_percent, ...where }
  }
  return {
    schema_version: file.schema_version,
    city: file.city,
    bbox: file.bbox,
    layers: file.layers,
    report: file.report,
    outline_kind: file.outline_kind,
    measures: file.measures,
    city_facts: file.city_facts,
    areas: file.neighborhoods.map((n) => ({ name: n.name, geometry: unpackGeometry(n.geometry), ...(n.city === undefined ? {} : { city: n.city }) })),
    ...(file.members === undefined ? {} : { members: file.members }),
    block_groups: c.id.map((id, i) => ({
      id,
      name: c.name[i],
      neighborhood: c.neighborhood[i] === null ? null : file.neighborhoods[c.neighborhood[i]].name,
      geometry: unpackGeometry(c.geometry[i]),
      ...Object.fromEntries(NUMBERS.map((key) => [key, c[key][i]])),
      demographics: c.demographics[i] && Object.fromEntries(file.demographic_keys.map((k, j) => [k, c.demographics[i][j]])),
      crime: c.crime[i] && { violent: c.crime[i][0], property: c.crime[i][1], per_1000_residents: c.crime[i][2] },
      schools: c.schools[i] && Object.fromEntries(LEVELS.map((level, j) => [level, c.schools[i][j].map((pair) => school(level, pair))])),
    })),
  }
}
