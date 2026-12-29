// The map's style: the background map (OpenFreeMap's positron), shaded relief, the coloured block groups and the neighborhood
// outlines, in one object. With no background map it is a plain colour with the same areas on it, so they draw whatever happens outside.
import type { FeatureCollection, Geometry, MultiPolygon, Point, Polygon } from 'geojson'
import type { LayerSpecification, StyleSpecification } from 'maplibre-gl'
import type { Box } from './geo.ts'
import { FILL_OPACITY, LAND, NAVY } from './palette.ts'

export const BASE_STYLE = 'https://tiles.openfreemap.org/styles/positron'
/** Read through the "dem" protocol, which cleans each tile (terrain.ts). */
export const TERRAIN_TILES = 'dem://https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'
export const PLAIN = LAND
/** Neighborhood names show from the whole-city view (where they collide, only some); city and town names give way later. */
export const NAMES_FROM_ZOOM = 8.5
/** Block group edges appear from here; further out they only muddy the colours. */
export const EDGES_FROM_ZOOM = 12
/** Close in, thin streets are drawn again over the fills from here, so that same-coloured neighbours do not merge. */
export const STREETS_FROM_ZOOM = 12
/** The hatching over muted block groups, drawn by the map (map.ts). */
export const HATCH = 'rl-hatch'
const PLACE_LABELS_TO_ZOOM = 12
/** The hatching over block groups that are not ranked, and their outline. */
export const HATCH_UNRANKED = 'rl-hatch-unranked'
export const UNRANKED_EDGE = '#85878b'
/** What the list is pointing at: apart from the navy of what is chosen. */
const POINT = '#c2410c'

export type AreaFeatures = FeatureCollection<Polygon | MultiPolygon, { colour: string; outside: boolean; hatched: boolean; unranked: boolean }>
export type OutlineFeatures = FeatureCollection<Geometry>
export type NamePoints = FeatureCollection<Point, { name: string; order: number }>

/** The neighborhood and block group the list is pointing at. */
export type Preview = { neighborhood: string; area?: number } | null

/**
 * The background map adds a place's name in its own script under the Latin one. Its fonts lack some of those scripts (Osage, near
 * Tulsa), and asking for them fails, so labels give the Latin name only.
 */
const LATIN_NAME = ['coalesce', ['get', 'name_en'], ['get', 'name:latin'], ['get', 'name']]
export const latinNames = (l: LayerSpecification): LayerSpecification =>
  l.type === 'symbol' && JSON.stringify(l.layout?.['text-field'] ?? null).includes('name:nonlatin') ? ({ ...l, layout: { ...l.layout, 'text-field': LATIN_NAME } } as LayerSpecification) : l

/** The searched region's edge. */
export const regionData = (box: Box | null): FeatureCollection<Polygon> => ({
  type: 'FeatureCollection',
  features: box
    ? [{ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[[box[0], box[1]], [box[2], box[1]], [box[2], box[3]], [box[0], box[3]], [box[0], box[1]]]] } }]
    : [],
})

export const previewFilter = (preview: Preview): ['==', ['get', 'name'], string] => ['==', ['get', 'name'], preview?.neighborhood ?? '']

export const selectedFilter = (selected: number | null): ['==', ['id'], number] => ['==', ['id'], selected ?? -1]

export function buildStyle(base: StyleSpecification | null, areas: AreaFeatures, hoods: OutlineFeatures, names: NamePoints, selected: number | null, region: Box | null = null, preview: Preview = null): StyleSpecification {
  const chosen = selectedFilter(selected)
  const fill: LayerSpecification = {
    id: 'area-fill',
    type: 'fill',
    source: 'areas',
    paint: { 'fill-color': ['get', 'colour'], 'fill-opacity': ['case', ['boolean', ['feature-state', 'hover'], false], 0.95, FILL_OPACITY] },
  }
  const hatch: LayerSpecification = { id: 'area-hatch', type: 'fill', source: 'areas', filter: ['==', ['get', 'hatched'], true], paint: { 'fill-pattern': HATCH } }
  const notRanked: LayerSpecification[] = [
    { id: 'unranked-hatch', type: 'fill', source: 'areas', filter: ['==', ['get', 'unranked'], true], paint: { 'fill-pattern': HATCH_UNRANKED } },
    { id: 'unranked-line', type: 'line', source: 'areas', filter: ['==', ['get', 'unranked'], true], paint: { 'line-color': UNRANKED_EDGE, 'line-width': 0.7 } },
  ]
  const relief: LayerSpecification = {
    id: 'relief',
    type: 'hillshade',
    source: 'terrain',
    // Under the colours, so that a shadow cannot change the class a block group reads as.
    paint: { 'hillshade-exaggeration': ['interpolate', ['linear'], ['zoom'], 9, 0.3, 14, 0.2], 'hillshade-shadow-color': '#6b6757', 'hillshade-highlight-color': '#ffffff', 'hillshade-accent-color': '#8a8573' },
  }
  const outlines: LayerSpecification[] = [
    // Block groups are divided by a thin line, and only close in; neighborhoods are drawn over them, firmly.
    // Outside a searched region there is no fill, so the outline is drawn more firmly.
    {
      id: 'area-line',
      type: 'line',
      source: 'areas',
      minzoom: EDGES_FROM_ZOOM,
      paint: {
        'line-color': '#52606f',
        'line-width': ['interpolate', ['linear'], ['zoom'], 12, 0.7, 14, 1.4],
        'line-opacity': ['case', ['get', 'outside'], 0.8, 0.65],
      },
    },
    { id: 'hood-line', type: 'line', source: 'hoods', layout: { 'line-join': 'round' }, paint: { 'line-color': '#34445c', 'line-width': ['interpolate', ['linear'], ['zoom'], 9, 0.9, 13, 2.2], 'line-opacity': 0.85 } },
    { id: 'region-casing', type: 'line', source: 'region', paint: { 'line-color': '#ffffff', 'line-width': 5 } },
    { id: 'region-line', type: 'line', source: 'region', paint: { 'line-color': NAVY, 'line-width': 2.5, 'line-dasharray': [2.5, 1.5] } },
    { id: 'preview-hood', type: 'line', source: 'hoods', filter: previewFilter(preview), layout: { 'line-join': 'round' }, paint: { 'line-color': POINT, 'line-width': 2.5 } },
    { id: 'preview-casing', type: 'line', source: 'areas', filter: selectedFilter(preview?.area ?? null), layout: { 'line-join': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': 8 } },
    { id: 'preview-line', type: 'line', source: 'areas', filter: selectedFilter(preview?.area ?? null), layout: { 'line-join': 'round' }, paint: { 'line-color': POINT, 'line-width': 4.5 } },
    { id: 'selected-casing', type: 'line', source: 'areas', filter: chosen, layout: { 'line-join': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': 7 } },
    { id: 'selected-line', type: 'line', source: 'areas', filter: chosen, layout: { 'line-join': 'round' }, paint: { 'line-color': NAVY, 'line-width': 3.5 } },
  ]
  const label: LayerSpecification = {
    id: 'area-name',
    type: 'symbol',
    source: 'names',
    minzoom: NAMES_FROM_ZOOM,
    layout: {
      'text-field': ['get', 'name'],
      'text-font': ['Noto Sans Regular'],
      'text-size': ['interpolate', ['linear'], ['zoom'], 10, 11, 14, 14],
      'text-max-width': 7,
      'text-padding': 4,
      'symbol-sort-key': ['get', 'order'],
    },
    paint: { 'text-color': NAVY, 'text-halo-color': '#ffffff', 'text-halo-width': 1.6 },
  }

  const sources: StyleSpecification['sources'] = {
    ...base?.sources,
    terrain: {
      type: 'raster-dem',
      tiles: [TERRAIN_TILES],
      tileSize: 256,
      encoding: 'terrarium',
      maxzoom: 14,
      attribution: 'Terrain: <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md">Mapzen, USGS, NOAA</a>',
    },
    areas: { type: 'geojson', data: areas },
    hoods: { type: 'geojson', data: hoods },
    names: { type: 'geojson', data: names },
    region: { type: 'geojson', data: regionData(region) },
  }

  if (!base)
    return {
      version: 8,
      sources,
      // No glyphs without the background map, so no names; the hover label and the list still give them.
      layers: [{ id: 'plain', type: 'background', paint: { 'background-color': PLAIN } }, relief, fill, hatch, ...notRanked, ...outlines],
    }

  const layers = base.layers
    // Its suburb and neighbourhood names would compete with ours, and road number shields only add clutter.
    .filter((l) => l.id !== 'label_other' && !/shield/.test(l.id))
    .map((l) => (/^label_(city|town|village)/.test(l.id) ? { ...l, maxzoom: PLACE_LABELS_TO_ZOOM } : l))
    // The land is set from the same value the chips and legend are worked out from.
    .map((l): LayerSpecification => (l.type === 'background' ? { ...l, paint: { ...l.paint, 'background-color': LAND } } : l))
    .map(latinNames)
  const isWater = (l: LayerSpecification) => l.id === 'water' || l.id === 'waterway'
  // The fills go over the streets; water goes over the fills, which keeps shorelines clean; outlines and names go over everything.
  const streets: LayerSpecification[] =
    'openmaptiles' in sources
      ? [
          {
            id: 'street-over',
            type: 'line',
            source: 'openmaptiles',
            'source-layer': 'transportation',
            minzoom: STREETS_FROM_ZOOM,
            filter: ['match', ['get', 'class'], ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor'], true, false],
            layout: { 'line-join': 'round', 'line-cap': 'round' },
            paint: {
              'line-color': '#ffffff',
              'line-width': ['interpolate', ['linear'], ['zoom'], 12, 0.5, 14, 1.2, 17, 3],
              'line-opacity': ['interpolate', ['linear'], ['zoom'], 12, 0, 12.6, 0.85],
            },
          },
        ]
      : []
  const water = layers.filter(isWater)
  const land = layers.filter((l) => !isWater(l))
  const firstName = land.findIndex((l) => l.type === 'symbol')
  const cut = land.findIndex((l) => /^(tunnel|aeroway|road|highway|railway)/.test(l.id))
  const roads = cut < 0 ? firstName : cut
  return {
    ...base,
    sources,
    layers: [...land.slice(0, roads), relief, ...land.slice(roads, firstName), fill, hatch, ...notRanked, ...water, ...streets, ...outlines, ...land.slice(firstName), label],
  }
}
