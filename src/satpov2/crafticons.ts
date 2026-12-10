// SatPOV v2 (A4): the craft icons, vector paths drawn on the 2D overlay (no image files). ONE table: swap an icon by editing its `path` (SVG path data, in a box about 16 x 16 units
// centred on 0, y down; drawn at 1 unit = 1 css px, so every icon is at least 14 px tall and the same size at every zoom). `match` is tested against the manifest's `class` field
// (read from the craft manifest, never from a craft's name); the first row that matches wins; no match is the generic icon.
export type IconKey = 'probe' | 'orbiter' | 'telescope' | 'solar' | 'generic'
export type Icon = { key: IconKey; label: string; match: RegExp | null; path: string; evenodd?: boolean }

export const CRAFT_ICONS: Icon[] = [
  // a dish on a body: a half-disc dish over a small bus, a boom out to the side
  { key: 'solar', label: 'Solar probe: heat shield with panels', match: /solar/i, path: 'M-8 -8 H8 V-5.2 H-8 Z M-3.2 -4 H3.2 L1.6 3 H-1.6 Z M-8 0 L-3.6 1.4 V6.6 L-8 5.2 Z M8 0 L3.6 1.4 V6.6 L8 5.2 Z M-.7 3 H.7 V8 H-.7 Z' },
  { key: 'telescope', label: 'Space telescope: hexagonal mirror', match: /telescope/i, evenodd: true, path: 'M8.2 0 L4.1 7.1 H-4.1 L-8.2 0 L-4.1 -7.1 H4.1 Z M6 0 L3 5.2 H-3 L-6 0 L-3 -5.2 H3 Z M4 0 L2 3.5 H-2 L-4 0 L-2 -3.5 H2 Z' },
  { key: 'orbiter', label: 'Planet orbiter: body with solar panels', match: /orbiter/i, path: 'M-8 -7.5 H-3.6 V7.5 H-8 Z M8 -7.5 H3.6 V7.5 H8 Z M-3.6 -.7 H-2.4 V.7 H-3.6 Z M3.6 -.7 H2.4 V.7 H3.6 Z M-2.4 -4 H2.4 V4 H-2.4 Z M-.6 -4 V-7.5 H.6 V-4 Z' },
  { key: 'probe', label: 'Deep-space probe: dish on a body', match: /probe/i, path: 'M-6.8 -1 A6.8 6.8 0 0 1 6.8 -1 Z M-2.4 -1 H2.4 V7.8 H-2.4 Z M2.4 2.6 L8 5.2 V6.6 L2.4 4 Z M-.6 -1 V-8 H.6 V-1 Z' },
  // anything else: a ringed diamond (a solid centre inside an outline)
  { key: 'generic', label: 'Spacecraft', match: null, evenodd: true, path: 'M0 -8 L8 0 L0 8 L-8 0 Z M0 -5.6 L-5.6 0 L0 5.6 L5.6 0 Z M0 -3.4 L-3.4 0 L0 3.4 L3.4 0 Z' },
]
const paths = new Map<Icon, Path2D>()
/** The icon for a manifest class (the generic one when none matches). */
export const iconFor = (cls: string | undefined): Icon => CRAFT_ICONS.find((i) => i.match && cls && i.match.test(cls)) ?? CRAFT_ICONS[CRAFT_ICONS.length - 1]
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
