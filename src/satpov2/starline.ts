// C3b2 2: the selected star's line to the Sun. The star is at `s`, the Sun's drawn centre at `f` (css px in a w x h map, either may be outside); the part of the segment inside the map is drawn,
// so a Sun off the map leaves the line running from the star toward it and stopping at the map's edge (Liang-Barsky); a segment that misses the map draws nothing (a segment parallel to an edge and outside it is clipped away by the canvas).
export function clipSeg(s: readonly [number, number], f: readonly [number, number], w: number, h: number): [number, number, number, number] | null {
  let a = 0, b = 1
  for (const [q, e, m] of [[s[0], f[0], w], [s[1], f[1], h]]) {
    const d = e - q
    if (d) { const u = -q / d, v = (m - q) / d; a = Math.max(a, Math.min(u, v)); b = Math.min(b, Math.max(u, v)) }
  }
  return a < b ? [s[0] + (f[0] - s[0]) * a, s[1] + (f[1] - s[1]) * a, s[0] + (f[0] - s[0]) * b, s[1] + (f[1] - s[1]) * b] : null
}

// C3b3 4: the selected star's line to the Sun, from every angle: the shorter great-circle arc on the sky from the star's direction `s` to the Sun's `q` (unit vectors in camera space, forward -z), sampled along the chord
// (the same arc), near-plane clipped like the constellation lines (the part behind the camera is cut where the arc crosses the plane) and projected to css px in a w x h map (t = tan of half the vertical field).
// The canvas cuts what leaves the map, so the line ends at the Sun's drawn place when the Sun is on the map and runs off the map's edge when it is not, also when the Sun is behind the camera.
// No arc when the star is within 1 degree of the exact opposite of the Sun (the arc is undefined). Returns [x0, y0, x1, y1, ...] or null.
export function arcLine(s: readonly number[], q: readonly number[], w: number, h: number, t: number): number[] | null {
  if (s[0] * q[0] + s[1] * q[1] + s[2] * q[2] < -0.99985) return null
  const out: number[] = [], E = 0.02, pj = (v: number[]) => out.push((v[0] / -v[2] / (t * (w / h)) * 0.5 + 0.5) * w, (-v[1] / -v[2] / t * 0.5 + 0.5) * h)
  for (let k = 0, p: number[] | null = null; k <= 64; k++) {
    const v = s.map((x, i) => x + (q[i] - x) * (k / 64)), fr = v[2] < -E
    if (p && p[2] < -E !== fr) { const u = (-E - p[2]) / (v[2] - p[2]); pj([p[0] + (v[0] - p[0]) * u, p[1] + (v[1] - p[1]) * u, -E]) }
    if (fr) pj(v)
    p = v
  }
  return out.length >= 4 ? out : null
}
