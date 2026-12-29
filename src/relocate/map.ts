// The flat map: MapLibre, looking straight down, with the neighborhoods as half-transparent fills. It asks OpenFreeMap for the
// background map and the public terrain tiles for the relief; the neighborhoods come from the city file and need neither.
import { addProtocol, AttributionControl, LngLatBounds, Map as MapLibre, NavigationControl, setWorkerUrl, type GeoJSONSource, type StyleSpecification } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'
import { bounds, labelPoint, type Box } from './geo.ts'
import { UNRANKED } from './classes.ts'
import { CLEAR } from './colouring.ts'
import { BASE_STYLE, buildStyle, HATCH, HATCH_UNRANKED, previewFilter, regionData, selectedFilter, type AreaFeatures, type NamePoints, type OutlineFeatures, type Preview } from './mapstyle.ts'
import { cleanTile } from './terrain.ts'
import { placeWords } from './region.ts'
import type { CityData } from './types.ts'

setWorkerUrl(workerUrl)
addProtocol('dem', async (request, abort) => ({ data: await cleanTile(request.url.slice('dem://'.length), abort.signal) }))

export type Insets = { left: number; right: number; top: number; bottom: number }

export type MapEvents = {
  pick: (index: number | null) => void
  hover: (index: number | null, x: number, y: number) => void
  /** The viewer panned or zoomed (not a move the page made). */
  moved: () => void
  /** The block groups' colours are on screen. */
  ready: () => void
  /** What of the outside map did not load. */
  trouble: (what: 'background' | 'terrain') => void
}

/** An 8px square of diagonal stripes, which tiles without a seam. */
function hatchImage(colour = [11, 27, 51, 150], width = 2) {
  const size = 8
  const data = new Uint8ClampedArray(size * size * 4)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if ((x + y) % size < width) data.set(colour, 4 * (y * size + x))
  return { width: size, height: size, data }
}

/** The width under which the page is stacked (RelocatePage.css), and the credits go under the map. */
export const PHONE = '(max-width: 899px)'

const ROOM = 24
/** How close choosing a neighborhood goes: near enough for its streets, far enough to show its neighbours. */
const SELECTED_MAX_ZOOM = 13.2

export class CityMap {
  private map: MapLibre
  private areas: AreaFeatures
  private outlines: OutlineFeatures
  private names: NamePoints
  private selected: number | null = null
  private region: Box | null = null
  private preview: Preview = null
  private hovered: number | null = null
  /** Set once the viewer has moved the map: it is then no longer re-framed when the window changes. */
  private viewerMoved = false
  private coloured = false
  private ready = false
  private abort = new AbortController()
  private data: CityData
  private events: MapEvents
  private insets: () => Insets

  private attribution: AttributionControl | null = null
  private phone = window.matchMedia(PHONE)
  private below: HTMLElement

  /** `below` is an element under the map: on a phone the credits go there, so that they cover none of it. */
  constructor(container: HTMLElement, below: HTMLElement, data: CityData, events: MapEvents, insets: () => Insets) {
    this.below = below
    this.data = data
    this.events = events
    this.insets = insets
    this.areas = {
      type: 'FeatureCollection',
      features: data.areas.map((area, id) => ({ type: 'Feature', id, geometry: area.geometry, properties: { colour: '#dddbd3', outside: false, hatched: false, unranked: false } })),
    }
    this.outlines = {
      type: 'FeatureCollection',
      features: data.neighborhoods.map((n) => ({ type: 'Feature', geometry: n.geometry, properties: { name: n.name } })),
    }
    this.names = {
      type: 'FeatureCollection',
      features: data.neighborhoods.flatMap((n) => {
        const at = labelPoint(n.geometry)
        const box = bounds(n.geometry)
        // Larger neighborhoods are placed first where names would collide.
        return at && box ? [{ type: 'Feature', geometry: { type: 'Point', coordinates: at }, properties: { name: n.name, order: -(box[2] - box[0]) * (box[3] - box[1]) } }] : []
      }),
    }
    this.map = new MapLibre({
      container,
      style: buildStyle(null, this.areas, this.outlines, this.names, null),
      bounds: this.cityBounds(),
      // Straight down, north up, always.
      pitch: 0,
      maxPitch: 0,
      bearing: 0,
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
      rollEnabled: false,
      attributionControl: false,
    })
    this.map.touchZoomRotate.disableRotation()
    this.map.keyboard.disableRotation()
    // Added first, so it sits at the very bottom with the buttons above it.
    this.placeCredits()
    this.phone.addEventListener('change', this.placeCredits)
    this.map.addControl(new NavigationControl({ showCompass: false }), 'bottom-right')
    this.map.getCanvas().setAttribute('aria-label', `Map of ${data.city.name}. The ranked list has the same ${placeWords(data).many}.`)
    this.listen()
    this.fitCity(false)
    void this.loadBackground()
  }

  /** The map's credits: in its corner, or on a phone in the element under it. */
  private placeCredits = () => {
    if (this.attribution) {
      if (this.map.hasControl(this.attribution)) this.map.removeControl(this.attribution)
      else this.attribution.onRemove()
    }
    this.attribution = new AttributionControl({ compact: false })
    if (this.phone.matches) this.below.replaceChildren(this.attribution.onAdd(this.map))
    else this.map.addControl(this.attribution, 'bottom-right')
  }

  private async loadBackground() {
    try {
      const response = await fetch(BASE_STYLE, { signal: AbortSignal.any([this.abort.signal, AbortSignal.timeout(10_000)]) })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      const base = (await response.json()) as StyleSpecification
      if (this.abort.signal.aborted) return
      // Built afresh: the first style may still be loading, and there is nothing in it to keep.
      this.map.setStyle(buildStyle(base, this.areas, this.outlines, this.names, this.selected, this.region, this.preview), { diff: false })
    } catch (error) {
      if (this.abort.signal.aborted) return
      console.warn(error)
      this.events.trouble('background')
    }
  }

  private listen() {
    const { map } = this
    // The hatching is drawn here when the style first asks for it, and again after the style is replaced.
    map.setMissingStyleImageResolver(async (id) => {
      if (id === HATCH && !map.hasImage(HATCH)) map.addImage(HATCH, hatchImage())
      if (id === HATCH_UNRANKED && !map.hasImage(HATCH_UNRANKED)) map.addImage(HATCH_UNRANKED, hatchImage([133, 135, 139, 200], 1))
    })
    map.on('render', () => {
      if (this.ready || !this.coloured || !map.getLayer('area-fill') || !map.isSourceLoaded('areas')) return
      this.ready = true
      this.events.ready()
    })
    // What was set before the style was ready, or while it was being replaced, is put on it once it is.
    map.on('style.load', () => {
      void map.getSource<GeoJSONSource>('areas')?.setData(this.areas)
      this.select(this.selected)
      this.showRegion(this.region)
      this.point(this.preview)
    })
    map.on('error', (event) => {
      const source = (event as { sourceId?: string }).sourceId
      console.warn(event.error)
      if (source === 'terrain') this.events.trouble('terrain')
      else if (source === 'openmaptiles' || source === 'ne2_shaded') this.events.trouble('background')
    })
    map.on('movestart', (event) => {
      if (!(event as { originalEvent?: Event }).originalEvent) return
      this.viewerMoved = true
    })
    map.on('moveend', (event) => {
      if ((event as { originalEvent?: Event }).originalEvent) this.events.moved()
    })
    map.on('resize', () => {
      if (!this.viewerMoved && this.selected === null) this.fitCity(false)
    })
    map.on('click', (event) => this.events.pick(this.areaAt(event.point)))
    map.on('mousemove', (event) => this.setHover(this.areaAt(event.point), event.point.x, event.point.y))
    map.on('mouseout', () => this.setHover(null, 0, 0))
    map.on('dragstart', () => this.setHover(null, 0, 0))
  }

  private areaAt(point: { x: number; y: number }): number | null {
    if (!this.map.getLayer('area-fill')) return null
    const id = this.map.queryRenderedFeatures([point.x, point.y], { layers: ['area-fill'] })[0]?.id
    return typeof id === 'number' ? id : null
  }

  private setHover(index: number | null, x: number, y: number) {
    if (this.hovered !== index && this.map.getSource('areas')) {
      if (this.hovered !== null) this.map.setFeatureState({ source: 'areas', id: this.hovered }, { hover: false })
      if (index !== null) this.map.setFeatureState({ source: 'areas', id: index }, { hover: true })
    }
    this.hovered = index
    this.map.getCanvas().style.cursor = index === null ? '' : 'pointer'
    this.events.hover(index, x, y)
  }

  /** Sets every block group's colour, and which are hatched. */
  show(colours: string[], hatched: boolean[]) {
    this.coloured = true
    this.areas = { ...this.areas, features: this.areas.features.map((f, i) => ({ ...f, properties: { colour: colours[i], outside: colours[i] === CLEAR, hatched: hatched[i], unranked: colours[i] === UNRANKED } })) }
    void this.map.getSource<GeoJSONSource>('areas')?.setData(this.areas)
  }

  select(index: number | null) {
    this.selected = index
    for (const layer of ['selected-casing', 'selected-line']) if (this.map.getLayer(layer)) this.map.setFilter(layer, selectedFilter(index))
  }

  /** Draws the edge of the searched region, which stays where it is as the map moves. */
  showRegion(box: Box | null) {
    this.region = box
    void this.map.getSource<GeoJSONSource>('region')?.setData(regionData(box))
  }

  /** Outlines what the list is pointing at, without moving the map. */
  point(preview: Preview) {
    this.preview = preview
    if (this.map.getLayer('preview-hood')) this.map.setFilter('preview-hood', previewFilter(preview))
    for (const layer of ['preview-casing', 'preview-line']) if (this.map.getLayer(layer)) this.map.setFilter(layer, selectedFilter(preview?.area ?? null))
  }

  private cityBounds(): LngLatBounds {
    const all = new LngLatBounds()
    for (const area of this.data.areas) {
      const box = bounds(area.geometry)
      if (box) all.extend([box[0], box[1]]).extend([box[2], box[3]])
    }
    if (all.isEmpty()) {
      const [west, south, east, north] = this.data.bbox
      all.extend([west, south]).extend([east, north])
    }
    return all
  }

  /** Padding that keeps a view clear of the panels, never so much that nothing is left. */
  private padding(): Insets {
    const { clientWidth: w, clientHeight: h } = this.map.getContainer()
    const insets = this.insets()
    const share = (a: number, b: number, size: number) => Math.min(1, (size * 0.75) / Math.max(1, a + b + 2 * ROOM))
    const x = share(insets.left, insets.right, w)
    const y = share(insets.top, insets.bottom, h)
    return { left: (insets.left + ROOM) * x, right: (insets.right + ROOM) * x, top: (insets.top + ROOM) * y, bottom: (insets.bottom + ROOM) * y }
  }

  private fit(box: LngLatBounds, animate: boolean, maxZoom?: number) {
    const still = !animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches
    this.map.fitBounds(box, { padding: this.padding(), duration: still ? 0 : 800, ...(maxZoom ? { maxZoom } : {}) })
  }

  fitCity(animate = true) {
    this.viewerMoved = false
    this.fit(this.cityBounds(), animate)
  }

  /** Zooms to a neighborhood, and to one of its block groups with it: that can reach past the neighborhood's own outline. */
  fitNeighborhood(name: string, area?: number) {
    // A profile sheet shrinks the map before the map has noticed: framed for the old size, the block group lands off it.
    this.map.resize()
    const all = new LngLatBounds()
    for (const geometry of [this.data.neighborhoods.find((n) => n.name === name)?.geometry, area === undefined ? undefined : this.data.areas[area].geometry]) {
      const box = geometry && bounds(geometry)
      if (box) all.extend([box[0], box[1]]).extend([box[2], box[3]])
    }
    if (!all.isEmpty()) this.fit(all, true, SELECTED_MAX_ZOOM)
  }

  /** Moves the map, without zooming, when a chosen block group is off screen or under a panel. */
  reveal(index: number) {
    const at = labelPoint(this.data.areas[index].geometry)
    if (!at) return
    this.map.resize()
    // Well inside the clear part of the map, so that the outline shows too.
    const { x, y } = this.map.project(at)
    const { clientWidth: w, clientHeight: h } = this.map.getContainer()
    const clear = this.insets()
    if (x >= clear.left + ROOM && x <= w - clear.right - ROOM && y >= clear.top + ROOM && y <= h - clear.bottom - ROOM) return
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    // An offset rather than padding, which the map would keep and add to the next fit.
    const { left, right, top, bottom } = this.padding()
    this.map.easeTo({ center: at, offset: [(left - right) / 2, (top - bottom) / 2], duration: still ? 0 : 600 })
  }

  /** The part of the world on screen and not under a panel. */
  visibleBox(): Box {
    const { clientWidth: w, clientHeight: h } = this.map.getContainer()
    const { left, right, top, bottom } = this.insets()
    const northWest = this.map.unproject([left, top])
    const southEast = this.map.unproject([w - right, h - bottom])
    return [northWest.lng, southEast.lat, southEast.lng, northWest.lat]
  }

  dispose() {
    this.abort.abort()
    this.phone.removeEventListener('change', this.placeCredits)
    if (this.attribution && !this.map.hasControl(this.attribution)) this.attribution.onRemove()
    this.map.remove()
  }
}
