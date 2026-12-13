// A4 harness (not shipped): draws the shipped icon table (src/satpov2/crafticons.ts) at a stated pixel height and device pixel ratio on a sky colour, for the pairwise difference, the
// shape tests (I3, I4) and the icon sheet render (I7). The icons are the page's own code; nothing here redraws them.
import { CRAFT_ICONS, drawIcon, iconFor, iconFrom } from '/src/satpov2/crafticons.ts'
const UNITS = 16 // an icon's height in path units
window.IC = {
  table: CRAFT_ICONS.map((i) => ({ key: i.key, label: i.label, match: i.match && i.match.source })),
  iconFor: (cls) => iconFor(cls).key,
  /** A6 (R5): the drawing (path data) the shipped lookup gives a class; every row of the shipped table. */
  pathFor: (cls) => iconFor(cls ?? undefined).path,
  rowPaths: () => CRAFT_ICONS.map((i) => i.path),
  /** The controls: a table where one class has its own drawing, and a table with a class's row missing (the lookup is the shipped one, iconFrom). */
  controlTables() {
    const own = CRAFT_ICONS.map((i) => (i.key === 'solar' ? { ...i, path: 'M0 -8 L8 8 H-8 Z' } : i)), miss = CRAFT_ICONS.filter((i) => i.key !== 'telescope')
    let threw = false, hit = null; try { hit = iconFrom(miss, 'space telescope').path } catch { threw = true }
    return { ownDrawing: { distinct: new Set(['solar orbiter', 'planetary orbiter', 'space telescope'].map((c) => iconFrom(own, c).path)).size }, missing: { threw, same: hit === iconFor('planetary orbiter').path } }
  },
  /** One icon as RGBA (alpha channel is the shape), `px` tall, on a transparent canvas, at `dpr`. */
  render(key, px, dpr = 1, bg = null, pad = 4, custom = null) {
    const icon = custom ?? CRAFT_ICONS.find((i) => i.key === key), S = Math.ceil(px + 2 * pad), c = document.createElement('canvas'); c.width = c.height = S * dpr
    const g = c.getContext('2d', { willReadFrequently: true }); g.scale(dpr, dpr)
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, S, S) }
    drawIcon(g, icon, S / 2, S / 2, px / UNITS)
    const d = g.getImageData(0, 0, c.width, c.height)
    return { w: c.width, h: c.height, data: Array.from(d.data) }
  },
  /** Bounding box height/width (css px) of the icon's opaque fill (alpha above 230 and light: the fill, not the dark outline). */
  async measure(key, px, dpr = 1) {
    const r = this.render(key, px, dpr, '#000000'), n = r.w * r.h; let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1, area = 0, sx = 0, sy = 0
    for (let i = 0; i < n; i++) { const o = i * 4; if (r.data[o] > 200) { const x = i % r.w, y = (i / r.w) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); area++; sx += x; sy += y } }
    return { w: (x1 - x0 + 1) / dpr, h: (y1 - y0 + 1) / dpr, area, cx: sx / area, cy: sy / area, fill: area / ((x1 - x0 + 1) * (y1 - y0 + 1)) }
  },
}
/** The sheet: every icon at 14, 20 and 28 px, at 1x and 2x, on `bg`, labelled by drawing order (rows icons, columns sizes). */
window.sheet = (bg) => {
  const sizes = [14, 20, 28], dprs = [1, 2], cell = 52, cv = document.getElementById('c')
  cv.style.width = `${(1 + sizes.length * dprs.length) * cell}px`; cv.style.height = `${(new Set(CRAFT_ICONS.map((i) => i.path)).size) * cell + 20}px`
  const S = 2; cv.width = parseInt(cv.style.width) * S; cv.height = parseInt(cv.style.height) * S
  const g = cv.getContext('2d'); g.scale(S, S); g.fillStyle = bg; g.fillRect(0, 0, cv.width, cv.height)
  g.fillStyle = '#9fb0cc'; g.font = '10px system-ui'
  let col = 1; for (const d of dprs) for (const s of sizes) { g.fillText(`${s}px @${d}x`, col * cell + 2, 12); col++ }
  const drawn = CRAFT_ICONS.filter((i, k) => CRAFT_ICONS.findIndex((j) => j.path === i.path) === k) // one row per distinct drawing (every class shares one now)
  drawn.forEach((icon, r) => {
    g.fillStyle = '#9fb0cc'; g.fillText('all', 2, 20 + r * cell + cell / 2)
    col = 1
    for (const d of dprs) for (const s of sizes) {
      const px = s, T = Math.ceil(px + 8), t = document.createElement('canvas'); t.width = t.height = T * d
      const tg = t.getContext('2d'); tg.scale(d, d); drawIcon(tg, icon, T / 2, T / 2, px / UNITS)
      g.drawImage(t, col * cell + (cell - T) / 2, 20 + r * cell + (cell - T) / 2, T, T); col++
    }
  })
}
