// Coordinates and polygons.
import type { Area } from './types.ts'

export function polygons(geometry: Area['geometry']): number[][][][] {
  return geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates
}

/** Even-odd test over every ring, so holes are outside. */
export function contains(geometry: Area['geometry'], lon: number, lat: number): boolean {
  return polygons(geometry).some((rings) => {
    let inside = false
    for (const ring of rings) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, yi] = ring[i]
        const [xj, yj] = ring[j]
        if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside
      }
    }
    return inside
  })
}

/** [minLon, minLat, maxLon, maxLat] of a geometry, or null when it has no points. */
export function bounds(geometry: Area['geometry']): [number, number, number, number] | null {
  let out: [number, number, number, number] | null = null
  for (const rings of polygons(geometry))
    for (const [x, y] of rings[0] ?? [])
      out = out ? [Math.min(out[0], x), Math.min(out[1], y), Math.max(out[2], x), Math.max(out[3], y)] : [x, y, x, y]
  return out
}

/** [west, south, east, north] */
export type Box = [number, number, number, number]

/** Whether the segment a-b has any part inside the box (Liang-Barsky clipping). */
function crosses([ax, ay]: number[], [bx, by]: number[], [west, south, east, north]: Box): boolean {
  let enter = 0
  let leave = 1
  const clip = (p: number, q: number) => {
    if (p === 0) return q >= 0
    const t = q / p
    if (p < 0) enter = Math.max(enter, t)
    else leave = Math.min(leave, t)
    return enter <= leave
  }
  return clip(ax - bx, ax - west) && clip(bx - ax, east - ax) && clip(ay - by, ay - south) && clip(by - ay, north - ay)
}

/** Whether any part of an area shows inside the box: an edge passes through it, or the box lies wholly within the area. */
export function intersectsBox(geometry: Area['geometry'], box: Box): boolean {
  const edges = polygons(geometry).some((rings) => rings.some((ring) => ring.some((point, i) => i > 0 && crosses(ring[i - 1], point, box))))
  return edges || contains(geometry, (box[0] + box[2]) / 2, (box[1] + box[3]) / 2)
}

/** A point inside the area for its name: the middle of the widest stretch of its largest part, along its middle latitude. */
export function labelPoint(geometry: Area['geometry']): [number, number] | null {
  let largest: number[][][] | null = null
  let size = 0
  for (const rings of polygons(geometry)) {
    const box = bounds({ type: 'Polygon', coordinates: rings })
    const area = box ? (box[2] - box[0]) * (box[3] - box[1]) : 0
    if (area > size) [largest, size] = [rings, area]
  }
  if (!largest) return null
  const [, south, , north] = bounds({ type: 'Polygon', coordinates: largest })!
  const y = (south + north) / 2
  const xs: number[] = []
  for (const ring of largest)
    for (let i = 1; i < ring.length; i++) {
      const [ax, ay] = ring[i - 1]
      const [bx, by] = ring[i]
      if (ay > y !== by > y) xs.push(ax + ((bx - ax) * (y - ay)) / (by - ay))
    }
  xs.sort((a, b) => a - b)
  let best: [number, number] | null = null
  let width = 0
  for (let i = 0; i + 1 < xs.length; i += 2)
    if (xs[i + 1] - xs[i] > width) {
      width = xs[i + 1] - xs[i]
      best = [(xs[i] + xs[i + 1]) / 2, y]
    }
  return best
}
