// SatPOV v2 (A4, R5): the craft icons, vector paths drawn on the 2D overlay (no image files). ONE table: swap an icon by editing its `path` (SVG path data, in a box about 16 x 16 units
// centred on 0, y down; drawn at 1 unit = 1 css px, so every icon is at least 14 px tall and the same size at every zoom). `match` is tested against the manifest's `class` field
// (read from the craft manifest, never from a craft's name); the first row that matches wins; no match is the generic row.
export type IconKey = 'probe' | 'orbiter' | 'telescope' | 'solar' | 'generic'
export type Icon = { key: IconKey; label: string; match: RegExp | null; path: string; evenodd?: boolean }

/** R5: the one icon every craft uses (the planet-orbiter drawing of MRO and Juno: a body with a solar panel each side). */
const ORBITER = 'M-8 -7.5 H-3.6 V7.5 H-8 Z M8 -7.5 H3.6 V7.5 H8 Z M-3.6 -.7 H-2.4 V.7 H-3.6 Z M3.6 -.7 H2.4 V.7 H3.6 Z M-2.4 -4 H2.4 V4 H-2.4 Z M-.6 -4 V-7.5 H.6 V-4 Z'
// One row per class; every row points at the same drawing. To give a class its own icon later, change that row's `path` (the first row that matches wins; the last row is the fallback).
export const CRAFT_ICONS: Icon[] = [
  { key: 'solar', label: 'Spacecraft (solar probe class)', match: /solar/i, path: ORBITER },
  { key: 'telescope', label: 'Spacecraft (space telescope class)', match: /telescope/i, path: ORBITER },
  { key: 'orbiter', label: 'Spacecraft (planet orbiter class)', match: /orbiter/i, path: ORBITER },
  { key: 'probe', label: 'Spacecraft (deep-space probe class)', match: /probe/i, path: ORBITER },
  { key: 'generic', label: 'Spacecraft', match: null, path: ORBITER },
]
const paths = new Map<Icon, Path2D>()
/** The icon for a manifest class (the generic one when none matches). */
export const iconFrom = (table: Icon[], cls: string | undefined | null): Icon => table.find((i) => i.match && cls && i.match.test(cls)) ?? table[table.length - 1]
export const iconFor = (cls: string | undefined): Icon => iconFrom(CRAFT_ICONS, cls)
/** Draw an icon centred on (x, y): a dark outline round the whole shape, then the fill. `scale` 1 is 1 unit = 1 css px. */
export function drawIcon(c: CanvasRenderingContext2D, icon: Icon, x: number, y: number, scale = 1, fill = '#e4f7ff', outline = '#05070d') {
  let p = paths.get(icon)
  if (!p) { p = new Path2D(icon.path); paths.set(icon, p) }
  c.save()
  c.translate(x, y); c.scale(scale, scale); c.lineJoin = 'round'
  c.lineWidth = 3 / scale; c.strokeStyle = outline; c.stroke(p)
  c.fillStyle = fill; c.fill(p, icon.evenodd ? 'evenodd' : 'nonzero')
  c.restore()
}
