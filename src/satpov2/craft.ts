// SatPOV v2 PR 6 Stage B: the craft layer (markers, find list, info card). A lazy chunk, loaded by mount.ts after the page is up (the same pattern as backdrop.ts):
// without the manifest or its tables the page simply has no craft. Ownership rule: this layer is the ONE owner of every craft. A craft has one heliocentric position in
// doubles (a Sun-centred table vector; an orbiter's planet position from astronomy-engine, the planet marker's own source, plus its planet-centred table vector) and is
// drawn once per frame on a 2D overlay through the same pose and field of view as the planet markers. No craft is placed in the solar, planet or Moon frames, so a frame
// change cannot move or double one; while the Earth engine shows, the overlay is hidden (CSS, with the canvas) and nothing is drawn.
import { Body, MakeTime, RotateVector, RotationAxis, Rotation_ECL_EQJ, Vector } from 'astronomy-engine'
import type { CameraState, Pose, clampState as ClampState, project as Project } from './camera'
import { GM, chipOf, cluster, covers, groupCraft, heldState, hermite, inTransit, parseTable, pathDue, period, rank, stretch, tEnd, type Entry, type Manifest, type Table } from './crafttable'
import { CRAFT_IMAGES, CRAFT_NOTES, imageCredit } from './craftimages'
import { drawIcon, iconFor, CRAFT_ICONS } from './crafticons'
import type { SolarView } from './view'
import type { Vec3 } from './world'
import { panelSlot } from './slot'
import './craft.css'

export type CraftApi = {
  host: HTMLElement
  view: SolarView
  /** Fly the free camera to a state (the mount's flight, the same one the planets use). */
  fly: (s: CameraState, label?: string, keep?: string) => void
  /** Fly to a body and focus it (the mount's focusOn); `aim`: the slug of a craft of that body, which becomes the look-at point. */
  focusOn: (name: string, aim?: string) => void
  request: () => void
  /** Fly back to the whole-system view (the mount's Back). */
  back: () => void
  /** The mount's own camera functions, passed in so this chunk imports nothing from the page chunk (as backdrop.ts is passed `settings`). */
  project: typeof Project
  clampState: typeof ClampState
  /** The mount's flight clock (ms): the distance shells' crossing flash and fades run on it. */
  now?: () => number
}
type PathPt = { t: number; p: Vec3; a: number }
type Live = { e: Entry; tb: Table; centred: boolean; planet?: string; pos: Vec3; speed: number; relKm: number; chip: string; rv: Vec3; vv: Vec3; ellipse: boolean; long?: boolean; built?: number; held?: { body: string; date: string; first?: boolean }; ex?: 'extrapolate' | 'freeze'; path?: PathPt[]; tpath?: PathPt[]; win?: { from: number; to: number; clipped: boolean } }

const BASE = 'https://satellite-conjunction-screening.fly.storage.tigris.dev/craft/v1/'
const AU_KM = 149597870.7, SUN_RADIUS_AU = 695700 / AU_KM
const len = (a: Vec3) => Math.hypot(a[0], a[1], a[2]), sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], norm = (a: Vec3): Vec3 => { const l = len(a); return [a[0] / l, a[1] / l, a[2] / l] }
export const MERGE_PX = 12, HALF = 7, C_KMS = 299792.458

async function get(url: string) { // at most two attempts per file
  for (let i = 0; ; i++) { try { const r = await fetch(url); if (r.ok) return r; if (i) throw new Error(String(r.status)) } catch (e) { if (i) throw e } }
}
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text?: string) => { const e = document.createElement(tag); e.className = cls; if (text !== undefined) e.textContent = text; return e }
const fmt = (v: number, d = 0) => v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const dist = (km: number) => `${fmt(km / AU_KM, 3)} AU (${km >= 1e9 ? fmt(km / 1e9, 2) + ' billion' : km >= 1e6 ? fmt(km / 1e6, 1) + ' million' : fmt(km)} km)`
const lightTime = (s: number) => (s >= 3600 ? `${Math.floor(s / 3600)} h ${Math.round((s % 3600) / 60)} min` : s >= 60 ? `${Math.floor(s / 60)} min ${Math.round(s % 60)} s` : `${fmt(s, 1)} s`)
const statusLine = (e: Entry) => (e.status_confirmed ? `${cap(e.status)} (${e.status_date})` : `${cap(e.status)}, status not confirmed (checked ${e.checked})`)
const clickEvent = () => new MouseEvent('click', { bubbles: true, detail: 1 }) // detail 1: not a keyboard activation, so the nav does not move focus

/** Does the segment camera -> p pass through a sphere (centre c, radius r, AU) before p? */
function hidden(cam: Vec3, p: Vec3, c: Vec3, r: number) {
  const d = sub(p, cam), L2 = d[0] * d[0] + d[1] * d[1] + d[2] * d[2], o = sub(c, cam)
  const t = (o[0] * d[0] + o[1] * d[1] + o[2] * d[2]) / L2
  if (t <= 0 || t >= 1) return false
  return Math.hypot(o[0] - d[0] * t, o[1] - d[1] * t, o[2] - d[2] * t) < r
}

export function craft(api: CraftApi) {
  const { host, view, project, clampState } = api
  const world = view.world, time = world.time; let ms = time.getTime()
  const live: Live[] = []
  let drawn: { x: number; y: number; m: Live[]; lead?: [number, number] }[] = []
  let last: { pose: Pose; w: number; h: number } | null = null
  let merge = true, selected: Live | null = null, listOpen = false, cv: HTMLCanvasElement | null = null, cx: CanvasRenderingContext2D | null = null
  let card: HTMLElement | null = null, list: HTMLElement | null = null, findBtn: HTMLButtonElement | null = null, panel: HTMLElement | null = null, noteEl: HTMLElement | null = null
  let manifest: Manifest | null = null, off = false

  const planetPos = (n: string) => (n === 'Moon' ? world.moon?.pos : world.planets.find((p) => p.name === n)?.pos) // A16 (Q3): a craft centred on the Moon hangs on the viewer's Moon position; an unknown centre leaves the craft absent
  const earthPos = planetPos('Earth')!

  async function load() {
    const m = (await (await get(BASE + 'manifest.json')).json()) as Manifest
    if (!m || !Array.isArray(m.craft)) throw new Error('manifest')
    manifest = m
    let skipped = 0
    await Promise.all(m.craft.map(async (e) => {
      try {
        const ref = e.table ?? e.table_centred, planet = e.table ? undefined : (e.centre?.name ?? ref?.centre)
        if (!ref || (planet && !planetPos(planet))) return
        // Hidden when the clock is outside the table, or the table has already run out by the real now.
        if (!(ms >= Date.parse(ref.start) && ms <= Date.parse(ref.coverage_end)) || Date.parse(ref.coverage_end) < Date.now()) { skipped++; return }
        const tb = parseTable(await (await get(BASE + ref.file)).arrayBuffer())
        if (!tb || !covers(tb, ms)) { skipped++; return }
        const h = hermite(tb, ms)!, v = (a: number[]): Vec3 => [a[0] / AU_KM, a[2] / AU_KM, -a[1] / AU_KM] // ecliptic ICRF km to v2's axes (x, z, -y), AU
        const base = planet ? planetPos(planet)! : ([0, 0, 0] as Vec3), r = v(h.p)
        live.push({ e, tb, centred: !!planet, planet, pos: [base[0] + r[0], base[1] + r[1], base[2] + r[2]], speed: Math.hypot(...h.v), relKm: Math.hypot(...h.p), chip: chipOf(e), rv: h.p, vv: h.v, ellipse: false })
      } catch { /* this craft stays absent */ }
    }))
    // Bound orbiters get an osculating ellipse: those drawn around a planet (planet-centred table) or in orbit around the Sun (the Sun chip), when the energy is negative.
    for (const c of live) c.ellipse = (c.centred || c.chip === 'Sun') && period(c.relKm, c.speed, GM[c.planet ?? 'Sun']) !== Infinity
    // C1 (S3): a planet orbiter whose period is longer than the data (Juno: 53 d against 42 d) shows the tabulated path over the data window, and says so, instead of an ellipse the data cannot back
    for (const c of live) c.long = c.ellipse && c.centred && period(c.relKm, c.speed, GM[c.planet!]) > (c.tb.n - 1) * c.tb.step
    const order = new Map(m.craft.map((e, i) => [e, i]))
    live.sort((a, b) => order.get(a.e)! - order.get(b.e)!) // the manifest's order, whatever order the tables arrived in
    return skipped
  }

  // ---- the path: one osculating period each way from the table state (the central body's GM), clipped to the table; unbound or long paths show the whole table ----
  const toWorld = (c: Live, t: number): Vec3 => {
    const h = hermite(c.tb, t * 1000)!, base = c.planet ? planetPos(c.planet)! : ([0, 0, 0] as Vec3) // an orbiter's orbit hangs on the planet's CURRENT position
    return [base[0] + h.p[0] / AU_KM, base[1] + h.p[2] / AU_KM, base[2] - h.p[1] / AU_KM]
  }
  /** The tabulated path (the table's own nodes, from the Hermite evaluation): for craft that are not bound to the body they are shown at (the Voyagers, New Horizons, JWST, Clipper). */
  const tablePathOf = (c: Live): PathPt[] => {
    if (c.tpath) return c.tpath
    const tb = c.tb, now = ms / 1000, win = stretch(tb, now, period(c.relKm, c.speed, GM[c.planet ?? 'Sun']))
    const ts = new Set<number>([win.from, win.to, now])
    for (let i = Math.ceil((8 * (win.from - tb.t0)) / tb.step); i <= Math.floor((8 * (win.to - tb.t0)) / tb.step); i++) ts.add(tb.t0 + (i * tb.step) / 8) // P3: eight points on the Hermite curve per table step, so a halo orbit (JWST) turns a fraction of a degree at each vertex, not 3
    // Comet fade: bright at the craft, fading along the path behind it, and a short fading lead ahead (the direction reads from the fade).
    const alpha = (t: number) => (t <= now ? 0.1 + 0.8 * (1 - (now - t) / Math.max(1e-9, now - win.from)) ** 1.5 : 0.02 + 0.88 * Math.exp((-9 * (t - now)) / Math.max(1e-9, win.to - now)))
    c.win = win; c.built = ms
    return (c.tpath = [...ts].sort((a, b) => a - b).filter((t) => t >= win.from && t <= win.to).map((t) => ({ t, p: toWorld(c, t), a: alpha(t) })))
  }
  /**
   * B3 (O2): the osculating ellipse of a bound orbiter (Parker, Solar Orbiter, Juno, MRO, BepiColombo: a planet-centred table or a Sun orbit) at this moment, from the craft's position and velocity and the central
   * body's GM: 720 points evenly spaced in true anomaly (0.5 degree steps), the first behind the craft's position and the last ON it, then a short lead ahead; comet-faded behind the craft.
   */
  const ellipseOf = (c: Live): PathPt[] => {
    if (c.path) return c.path
    const mu = GM[c.planet ?? 'Sun'], r = c.rv, v = c.vv, rl = Math.hypot(...r)
    const cr = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dt = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
    const h = cr(r, v), hl = Math.hypot(...h), hh = h.map((x) => x / hl) as Vec3, vh = cr(v, h)
    const ev = [0, 1, 2].map((k) => vh[k] / mu - r[k] / rl) as Vec3, e = Math.hypot(...ev), p = (hl * hl) / mu
    const rh = r.map((x) => x / rl) as Vec3, yh = cr(hh, rh), eh = (e > 1e-9 ? ev.map((x) => x / e) : rh) as Vec3, nu0 = Math.atan2(dt(cr(eh, rh), hh), dt(eh, rh))
    const base = c.planet ? planetPos(c.planet)! : ([0, 0, 0] as Vec3), N = 720, LEAD = 0.5, step = (2 * Math.PI) / N, out: PathPt[] = []
    for (let k = -N; k <= Math.round(LEAD / step); k++) {
      const phi = k * step, rr = p / (1 + e * Math.cos(nu0 + phi)), cs = Math.cos(phi), sn = Math.sin(phi)
      const x = [0, 1, 2].map((j) => rr * (cs * rh[j] + sn * yh[j]))
      const a = k <= 0 ? 0.1 + 0.8 * (1 - -phi / (2 * Math.PI)) ** 1.5 : 0.02 + 0.88 * Math.exp((-9 * phi) / LEAD)
      out.push({ t: ms / 1000, p: [base[0] + x[0] / AU_KM, base[1] + x[2] / AU_KM, base[2] - x[1] / AU_KM], a })
    }
    c.built = ms
    return (c.path = out)
  }
  const pathOf = (c: Live): PathPt[] => (c.ellipse && !c.long ? ellipseOf(c) : tablePathOf(c))
  const NS = 'http://www.w3.org/2000/svg'
  const sv = (tag: string, attrs: Record<string, string | number>, text?: string) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, String(attrs[k])); if (text) e.textContent = text; return e }
  /** A small log ruler (or log bar): reference ticks with labels, the value as a diamond or a bar. The values are in the accessible name and in data attributes. */
  const ruler = (caption: string, aria: string, lo: number, hi: number, ticks: [number, string][], value: number, bar: boolean, data: Record<string, number>) => {
    const box = el('div', 'sp2-cg'), X = (v: number) => 6 + (288 * Math.log(Math.min(hi, Math.max(lo, v)) / lo)) / Math.log(hi / lo)
    const g = sv('svg', { viewBox: '0 0 300 46', role: 'img', 'aria-label': aria, class: 'sp2-cg-svg' })
    for (const k in data) g.setAttribute('data-' + k, String(data[k]))
    g.append(sv('line', { x1: 6, x2: 294, y1: 24, y2: 24, stroke: '#5d6c8c', 'stroke-width': 1 }))
    ticks.forEach(([v, l], i) => { g.append(sv('line', { x1: X(v), x2: X(v), y1: 20, y2: 28, stroke: '#9aa8c4', 'stroke-width': 1 }), sv('text', { x: X(v) < 30 ? 2 : X(v) > 270 ? 298 : X(v), y: i % 2 ? 41 : 14, 'text-anchor': X(v) < 30 ? 'start' : X(v) > 270 ? 'end' : 'middle', 'font-size': 8.5, fill: '#b9c6df' }, l)) })
    if (bar) g.append(sv('rect', { x: 6, y: 19, width: X(value) - 6, height: 10, fill: '#e4f7ff', opacity: 0.85 }))
    else g.append(sv('polygon', { points: `${X(value)},17 ${X(value) + 7},24 ${X(value)},31 ${X(value) - 7},24`, fill: '#e4f7ff', stroke: '#05070d', 'stroke-width': 1.5 }))
    box.append(el('p', 'sp2-cg-cap', caption), g)
    return box
  }
  const PLANET_A: [number, string][] = [[0.387, 'Mer'], [0.723, 'Ven'], [1, 'Ear'], [1.524, 'Mar'], [5.203, 'Jup'], [9.537, 'Sat'], [19.19, 'Ura'], [30.07, 'Nep']] // semi-major axes, AU

  /** C3c2 W 1, 5: the clock moved to `t` (unix ms): every craft is placed at its table's state for t (held at the table's first or last sample outside it, flagged with the body and the date of that sample), and a path is rebuilt only when the clock has left the part of it that is drawn:
   *  an osculating ellipse after one 720th of its period (its comet fade starts at the craft), a tabulated path after one 200th of its window or when t leaves the window. Positions change in place (the arrays keep their identity). Returns the number of paths dropped. */
  let xm: typeof import('./extrap') | null = null
  const mark = (c: Live) => (xm && c.held && c.ex ? xm.labelMark(c.ex) : '')
  const heldLine = (c: Live) => { const e = card?.querySelector<HTMLElement>('.sp2-ccard-held'); if (!e) return; const t = !xm || !c.held ? '' : c.ex === 'extrapolate' ? xm.EXTRAP_STATUS : xm.frozenStatus(c.held.body, c.held.date, c.held.first); if (e.textContent !== t) e.textContent = t; e.hidden = !t }
  const retime = (t: number) => {
    ms = t; let rebuilt = 0
    for (const c of live) {
      const { T, held } = heldState(c.tb, t), base = c.planet ? planetPos(c.planet)! : ([0, 0, 0] as Vec3)
      let h = hermite(c.tb, T)!
      c.held = held ? { body: c.planet ?? 'Sun', date: held, first: t < c.tb.t0 * 1000 } : undefined
      // C3d D: past its table's end a craft is extrapolated from its orbit when the back test of extrap.ts allows it, else it stays at the last sample (flagged either way); the module loads the first time one is needed
      if (held && t > tEnd(c.tb) * 1000) {
        if (!xm) { void import('./extrap').then((m) => { xm = m; retime(ms) }) } else { c.ex ??= xm.decide(c.tb, hermite, GM[c.planet ?? 'Sun'], xm.pxPerKmOf(c.planet, len(c.pos))); if (c.ex === 'extrapolate') h = xm.extrapolate(c.tb, hermite, GM[c.planet ?? 'Sun'], t) ?? h }
      } else c.ex = held ? 'freeze' : undefined // (before the table's first row: held at it, said so)
      if (c === selected) heldLine(c)
      c.pos[0] = base[0] + h.p[0] / AU_KM; c.pos[1] = base[1] + h.p[2] / AU_KM; c.pos[2] = base[2] - h.p[1] / AU_KM; c.rv = h.p as Vec3; c.vv = h.v as Vec3; c.speed = Math.hypot(...h.v); c.relKm = Math.hypot(...h.p)
      const ell = c.ellipse && !c.long, span = ell ? (period(c.relKm, c.speed, GM[c.planet ?? 'Sun']) * 1000) / 720 : c.win ? ((c.win.to - c.win.from) * 1000) / 200 : Infinity
      if ((c.path || c.tpath) && pathDue(t, c.built ?? t, span, ell ? null : c.win)) { c.path = c.tpath = undefined; rebuilt++ }
    }
    return rebuilt
  }
  // ---- DOM: the overlay canvas, the find list, the info card, chip counts, the panel's craft ----
  const placeSheet = (s: HTMLElement) => {
    const hr = host.getBoundingClientRect(), bar = host.querySelector<HTMLElement>('.sp2-bar'), nav = host.querySelector<HTMLElement>('.sp2-nav')
    const narrow = host.clientWidth < 600, bb = bar?.getBoundingClientRect(); let top = Math.max(bb && bb.height ? bb.bottom - hr.top : 0, nav ? nav.offsetTop + nav.offsetHeight : 0) + 8
    for (const m of host.querySelectorAll<HTMLElement>('.sp2-moons, .sp2-clouds, .sp2-cycle, .sp2-sunsc')) if (!m.hidden && m.offsetParent) top = Math.max(top, m.getBoundingClientRect().bottom - hr.top + 8) // (under the Earth and moon buttons too)
    s.style.left = narrow ? '8px' : ''
    s.style.right = '8px'
    s.style.width = narrow ? '' : `${Math.min(320, host.clientWidth - 16)}px`
    const sr = s.getBoundingClientRect()
    let limit = hr.height - 8
    for (const o of host.querySelectorAll<HTMLElement>('.sp2-credit, .sp2-skycredit, .sp2-time, .sp2-satlabel, .sp2-cnote, .sp2-skybar > *')) {
      if (o.hidden || o.offsetParent === null) continue
      const r = o.getBoundingClientRect()
      if (r.left < sr.right && r.right > sr.left) limit = Math.min(limit, r.top - hr.top - 6)
    }
    s.style.maxHeight = `${Math.max(64, limit - top)}px`
    // Wide: under the Back, Reset and Grid row on the right. Narrow: a sheet anchored above the caption and credits at the bottom.
    s.style.top = narrow ? 'auto' : `${top}px`
    s.style.bottom = narrow ? `${hr.height - limit}px` : ''
  }
  const sync = () => {
    panel = panel ?? host.querySelector<HTMLElement>('.sp2-panel')
    const panelOpen = !!panel && !panel.hidden
    if (panelOpen) listOpen = false // one overlay at a time: the nav panel, the find list or the card share the side
    if (list) { list.hidden = !listOpen; findBtn?.setAttribute('aria-expanded', String(listOpen)); if (listOpen) placeSheet(list) }
    if (card) { card.hidden = !(selected && !listOpen && !panelOpen); if (!card.hidden) placeSheet(card) }
  }
  const closePanel = () => { const o = host.querySelector('.sp2-chip[aria-expanded="true"]'); o?.dispatchEvent(clickEvent()) }
  const openPanel = (chip: string) => { const c = host.querySelector(`.sp2-chip[data-chip="${chip}"]`); if (c && c.getAttribute('aria-expanded') !== 'true') c.dispatchEvent(clickEvent()) }

  /** C1 (S3): the planetocentric latitude and longitude (east positive) under a craft that orbits a planet or the Moon: its planet-centred table vector (ecliptic J2000) turned to the equator, then into the body's own axes from the IAU rotation (pole and prime meridian by astronomy-engine). */
  const subpoint = (c: Live): { lat: number; lon: number } => {
    const t = MakeTime(new Date(ms)), ax = RotationAxis(c.planet === 'Moon' ? Body.Moon : (c.planet as unknown as Body), t), r = RotateVector(Rotation_ECL_EQJ(), new Vector(c.rv[0], c.rv[1], c.rv[2], t)), n: Vec3 = [ax.north.x, ax.north.y, ax.north.z]
    const q = norm([-n[1], n[0], 0]), W = (ax.spin * Math.PI) / 180, nq: Vec3 = [n[1] * q[2] - n[2] * q[1], n[2] * q[0] - n[0] * q[2], n[0] * q[1] - n[1] * q[0]]
    const xb: Vec3 = [Math.cos(W) * q[0] + Math.sin(W) * nq[0], Math.cos(W) * q[1] + Math.sin(W) * nq[1], Math.cos(W) * q[2] + Math.sin(W) * nq[2]], yb: Vec3 = [n[1] * xb[2] - n[2] * xb[1], n[2] * xb[0] - n[0] * xb[2], n[0] * xb[1] - n[1] * xb[0]], rv: Vec3 = [r.x, r.y, r.z], dt = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
    return { lat: (Math.asin(dt(rv, n) / len(rv)) * 180) / Math.PI, lon: (Math.atan2(dt(rv, yb), dt(rv, xb)) * 180) / Math.PI }
  }
  const fmtLL = (c: Live) => { const s = subpoint(c); return `${Math.abs(s.lat).toFixed(2)}° ${s.lat >= 0 ? 'N' : 'S'}, ${Math.abs(s.lon).toFixed(2)}° ${s.lon >= 0 ? 'E' : 'W'}` }
  const stats = (c: Live) => {
    const sunKm = len(c.pos) * AU_KM, earthKm = len(sub(c.pos, earthPos)) * AU_KM
    return { sunKm, earthKm, light: earthKm / C_KMS }
  }
  const iso = (t: number) => new Date(t * 1000).toISOString().slice(0, 10)
  const pathLine = (c: Live) => {
    // O3 / O4: a bound orbiter's line is the osculating orbit at this moment; the others show the tabulated path and the card says "path", not "orbit".
    if (c.ellipse && !c.long) { const p = el('p', 'sp2-ccard-path', 'Osculating orbit at this moment'); p.dataset.path = 'osculating'; return p }
    tablePathOf(c); const w = c.win!, p = el('p', 'sp2-ccard-path', c.long ? `Orbit longer than the data: its ${(period(c.relKm, c.speed, GM[c.planet!]) / 86400).toFixed(1)} day period against ${(((c.tb.n - 1) * c.tb.step) / 86400).toFixed(1)} days of data, so the line is the path shown: ${iso(w.from)} to ${iso(w.to)}` : `Path shown: ${iso(w.from)} to ${iso(w.to)}`); p.dataset.path = c.long ? 'clipped' : 'path'; return p
  }
  const graphics = (c: Live, s: ReturnType<typeof stats>) => {
    const jup = len(sub(planetPos('Jupiter')!, earthPos)) * AU_KM / C_KMS, rel = c.centred ? c.planet : 'the Sun'
    return [
      ruler('Distance from the Sun (log scale, AU)', `Distance from the Sun ${dist(s.sunKm)}, marked on a log ruler from 0.05 to 300 AU with the planets at their mean distances`, 0.05, 300, PLANET_A, s.sunKm / AU_KM, false, { 'sun-km': s.sunKm }),
      ruler(`Speed relative to ${rel} (log scale, km/s)`, `Speed ${fmt(c.speed, 2)} km/s relative to ${rel}, on a log bar against the ISS 7.66 km/s, Earth around the Sun 29.78 km/s and solar escape speed at 1 AU 42.1 km/s`, 0.5, 300, [[7.66, 'ISS 7.66'], [29.78, 'Earth 29.78'], [42.1, 'escape 42.1']], c.speed, true, { speed: c.speed }),
      ruler('Light time to Earth (log scale)', `Light time to Earth ${lightTime(s.light)}, on a log scale against the Moon 1.3 s, the Sun 8.3 min and Jupiter ${lightTime(jup)} now`, 1, 2e5, [[1.3, 'Moon 1.3 s'], [499, 'Sun 8.3 min'], [jup, `Jupiter ${lightTime(jup)}`]], s.light, false, { 'light-s': s.light, 'jupiter-s': jup }),
    ]
  }
  const renderCard = () => {
    const c = selected!, e = c.e, s = stats(c)
    card!.replaceChildren()
    const h = el('h2', 'sp2-ccard-title', e.name); h.id = 'sp2-ccard-title'; h.tabIndex = -1
    const row = (label: string, value: string, attr?: string, raw?: number) => { const r = el('div', 'sp2-ccard-line'); if (attr) r.dataset[attr] = String(raw); r.append(el('span', '', label), el('span', 'sp2-ccard-value', value)); return r }
    const x = el('button', 'sp2-ccard-x', 'Deselect'); x.type = 'button'
    x.addEventListener('click', () => deselect())
    const until = new Date(c.tb.t0 * 1000 + c.tb.step * 1000 * (c.tb.n - 1)).toISOString().slice(0, 16).replace('T', ' ') + ' UTC'
    const head = el('div', 'sp2-ccard-head'); head.append(h, x)
    const nb = navBtn(c); nb.classList.add('sp2-ccard-nav')
    // A5: the picture, first in the card (16:9, its space kept by width and height), loaded only now that the card opens; a failed load removes the slot.
    const im = CRAFT_IMAGES[e.slug]
    if (im) {
      const fig = el('figure', 'sp2-ccard-fig'), img = el('img', 'sp2-ccard-img'); img.src = im.file; img.alt = im.alt; img.width = 480; img.height = 270; img.loading = 'lazy'; img.decoding = 'async'
      img.addEventListener('error', () => fig.remove()); fig.append(img, el('figcaption', 'sp2-ccard-figcap', imageCredit(im))); card!.append(fig)
    }
    card!.append(
      head, nb, el('p', 'sp2-ccard-sub', `${e.agency} · ${e.class}`), el('p', 'sp2-ccard-status', `Status: ${statusLine(e)}`), (() => { const p = el('p', 'sp2-ccard-held'); p.hidden = true; return p })(),
      ...(CRAFT_NOTES[e.slug] ? [el('p', 'sp2-ccard-datanote', CRAFT_NOTES[e.slug])] : []),
      ...graphics(c, s),
      row('Launched', e.launch), row('Distance from the Sun', dist(s.sunKm), 'sunKm', s.sunKm), row('Distance from the Earth', dist(s.earthKm), 'earthKm', s.earthKm),
      row(c.centred ? `Speed relative to ${c.planet}` : 'Speed relative to the Sun', `${fmt(c.speed, 2)} km/s`, 'speed', c.speed), ...(c.centred ? [row(`Under the craft (${c.planet})`, fmtLL(c), 'sublatlon')] : []), row('Light time to Earth', lightTime(s.light), 'lightS', s.light),
      row('Data until', until, 'until', c.tb.t0 + c.tb.step * (c.tb.n - 1)), pathLine(c), el('p', 'sp2-ccard-desc', e.description),
      el('p', 'sp2-ccard-credit', `${manifest!.attribution.credit}, retrieved ${manifest!.retrieved.slice(0, 10)}; redistribution terms unconfirmed`),
    )
    card!.setAttribute('aria-labelledby', 'sp2-ccard-title'); heldLine(c) // (C3f: a craft selected while the clock is past its data says so at once, not at the next tick)
  }
  function select(c: Live | null, restoreFocus = false) {
    selected = c
    if (c) renderCard()
    else if (restoreFocus && card?.contains(document.activeElement)) findBtn?.focus()
    sync()
    api.request()
  }

  /** B5 (B3): Deselect (the card's button, Esc). With a planet focus (Juno at Jupiter) it only deselects; a craft in deep space (no focus) also flies back to the whole-system view, the same flight as Back. */
  let navigatedDeep = false // set when Navigate here flew to a deep-space craft; only then does Deselect fly home
  const deselect = () => { select(null, true); if (!lastFocused && backOnDeselect && navigatedDeep) api.back(); navigatedDeep = false }
  /**
   * A6 (F2): Navigate here. Selecting never moves the camera; this does. A craft bound to a planet (Juno, MRO, BepiColombo) is flown to itself: the camera centres on the craft from the side away from its planet, at 1.5 times the
   * craft's distance from the planet's centre (at least 1.5 planet radii, so near perijove the camera still keeps clear of the planet), so the planet stays in frame behind it. Every other craft keeps the old Fly there framing: the free camera
   * 0.05 AU or 5% of the Sun distance away, from the side the camera is on.
   */
  const navigate = (c: Live) => {
    select(c)
    const n = last ? last.w / last.h : 1.6
    if (c.planet) { api.focusOn(c.planet, c.e.slug); return } // C2h 2: a craft of a body: the camera goes to that body as for its chip, with the craft at the centre (the same distance when the body is already the focus)
    const from = last?.pose, p = c.pos, d = from ? norm(sub(from.pos, p)) : ([0.5, 0.6, 0.6] as Vec3)
    navigatedDeep = true
    api.fly(clampState({ target: p, dist: Math.max(0.05, 0.05 * len(p)), az: Math.atan2(d[2], d[0]), el: Math.asin(Math.max(-1, Math.min(1, d[1]))), far: true }, n), `Flying to ${c.e.name}`, c.e.slug)
  }
  /** Selecting only selects: the card opens (and the craft is drawn), the camera stays where it is. */
  const choose = (c: Live, fromKeyboard: boolean) => {
    listOpen = false
    closePanel()
    select(c)
    if (fromKeyboard) card?.querySelector<HTMLElement>('#sp2-ccard-title')?.focus()
  }
  const NAV = 'Navigate here'
  const navBtn = (c: Live) => { const b = el('button', 'btn btn-secondary sp2-cnav', NAV); b.type = 'button'; b.dataset.craft = c.e.slug; b.addEventListener('click', () => { closePanel(); listOpen = false; navigate(c) }); return b }
  const rowBtn = (c: Live) => {
    const b = el('button', 'sp2-crow'); b.type = 'button'; b.dataset.craft = c.e.slug
    b.append(el('span', 'sp2-crow-name', c.e.name), el('span', 'sp2-crow-sub', c.e.status_confirmed ? cap(c.e.status) : `${cap(c.e.status)}, not confirmed`))
    b.addEventListener('click', (ev) => choose(c, ev.detail === 0))
    return b
  }
  function build() {
    const bar = host.querySelector<HTMLElement>('.sp2-bar')
    cv = el('canvas', 'sp2-craft'); cv.setAttribute('aria-hidden', 'true')
    host.querySelector('.sp2-canvas')?.after(cv)
    cx = cv.getContext('2d')
    if (!live.length) return
    list = el('div', 'sp2-clist'); list.id = 'sp2-clist'; list.setAttribute('role', 'region'); list.setAttribute('aria-label', 'Find spacecraft'); list.hidden = true
    for (const g of groupCraft(live.map((c) => c.e))) {
      const hd = el('h3', 'sp2-clist-h', g.home), ul = el('ul', 'sp2-clist-ul')
      for (const e of g.items) { const li = el('li', ''); li.append(rowBtn(live.find((c) => c.e === e)!)); ul.append(li) }
      list.append(hd, ul)
    }
    liveEl = el('p', 'sp2-sr'); liveEl.setAttribute('role', 'status'); liveEl.setAttribute('aria-live', 'polite'); host.append(liveEl)
    card = el('div', 'sp2-ccard'); card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', 'Spacecraft details'); card.hidden = true
    host.append(list, card)
    findBtn = el('button', 'btn btn-secondary sp2-find', 'Find spacecraft'); findBtn.type = 'button'
    findBtn.setAttribute('aria-expanded', 'false'); findBtn.setAttribute('aria-controls', 'sp2-clist')
    findBtn.addEventListener('click', (ev) => { if (!listOpen) closePanel(); listOpen = !listOpen; sync(); if (listOpen) host.dispatchEvent(new CustomEvent('sp2-dropopen', { detail: 'craft' })); if (listOpen && ev.detail === 0) list?.querySelector<HTMLElement>('.sp2-crow')?.focus() }) // a keyboard open moves focus to the first row
    const backEl = bar?.querySelector('.sp2-back'); if (backEl) bar!.insertBefore(findBtn, backEl); else bar?.append(findBtn) // C2d 3: the header order is Find a star, Find spacecraft, Back to solar system (also the Tab order)
    host.addEventListener('sp2-dropopen', (e) => { if ((e as CustomEvent<string>).detail !== 'craft' && listOpen) { listOpen = false; sync() } }) // the Find a star list opened: only one dropdown at a time
    // N5: in the Sun view a 'Show spacecraft' button (like Show moons) frames the Sun-orbit craft (Parker, Solar Orbiter) with the free-camera flight.
    if (live.some((c) => c.chip === 'Sun')) {
      sunBtn = el('button', 'btn btn-secondary sp2-sunsc', 'Show spacecraft'); sunBtn.type = 'button'; sunBtn.hidden = true
      sunBtn.addEventListener('click', () => {
        const mine = live.filter((c) => c.chip === 'Sun'), mid = [0, 1, 2].map((k) => mine.reduce((a, c) => a + c.pos[k], 0) / mine.length) as Vec3, rad = Math.max(...mine.map((c) => len(sub(c.pos, mid)))), d = last ? norm(sub(last.pose.pos, [0, 0, 0])) : ([0.5, 0.6, 0.6] as Vec3)
        pinned = 'Sun'
        api.fly(clampState({ target: mid, dist: Math.max(0.05, 2.6 * rad), az: Math.atan2(d[2], d[0]), el: Math.max(0.6, Math.asin(Math.max(-1, Math.min(1, d[1])))), far: true }, last ? last.w / last.h : 1.6))
      })
      bar?.append(sunBtn)
    }
    // Chip counts (a badge from CSS: the chip's text is unchanged) and each panel's craft.
    const counts = new Map<string, number>()
    for (const c of live) counts.set(c.chip, (counts.get(c.chip) ?? 0) + 1)
    for (const [chip, n] of counts) { const b = host.querySelector<HTMLElement>(`.sp2-chip[data-chip="${chip}"]`); if (b) { b.dataset.craft = String(n); b.setAttribute('aria-label', `${chip}, ${n} spacecraft`) } }
    panel = host.querySelector<HTMLElement>('.sp2-panel')
    if (panel) new MutationObserver(() => { decorate(); sync() }).observe(panel, { childList: true, attributes: true, attributeFilter: ['hidden'] })
  }
  function decorate() {
    if (!panel || panel.hidden || panel.querySelector('.sp2-pcraft')) return
    const name = panel.querySelector('.sp2-panel-title')?.textContent
    if (!name) return
    const box = el('div', 'sp2-pcraft')
    if (name === 'System') {
      // B5 (S1, S2): only the craft in transit (not at a planet or the Sun), from the manifest's own fields; the count is the number of rows listed.
      const grp = live.filter((c) => inTransit(c.e)).sort((a, b) => rank(a.e) - rank(b.e) || a.e.name.localeCompare(b.e.name))
      box.append(el('h3', 'sp2-pcraft-h', 'Spacecraft in transit'))
      const sum = el('p', 'sp2-pcraft-sum', `${grp.length} in transit`); sum.dataset.tracked = String(grp.length); box.append(sum)
      for (const c of grp) { const r = el('div', 'sp2-crowbox'); r.append(rowBtn(c), navBtn(c)); box.append(r) }
    } else {
      const mine = live.filter((c) => c.chip === name).sort((a, b) => rank(a.e) - rank(b.e) || a.e.name.localeCompare(b.e.name))
      box.append(el('h3', 'sp2-pcraft-h', 'Spacecraft'))
      if (mine.length) for (const c of mine) { const r = el('div', 'sp2-crowbox'); r.append(rowBtn(c), navBtn(c)); box.append(r) }
      else box.append(el('p', 'sp2-pcraft-none', 'no active spacecraft'))
    }
    panel.append(box)
  }
  const note = (text: string) => { noteEl = el('p', 'sp2-cnote', text); host.append(noteEl) }

  // ---- drawing ----
  /** A craft is drawn only while its planet is the focused view, or while it is the selected craft (so the whole-system view shows none unless one is selected). */
  type Rect = [number, number, number, number]
  let labelRects: { slug: string; rect: Rect }[] = [], labelsOn = true, labelRule = true // DEV: labelRule false (no collision rule) is the gate's control
  let prevFocused: string | undefined
  let lastFocused: string | undefined, backOnDeselect = true // the focus of the last frame; DEV: backOnDeselect false is the B4 behaviour (the gate's control)
  let showAll = false // DEV only (the gate's control and geometry checks)
  let pinned: string | null = null // 'Show spacecraft' in the Sun view keeps the Sun's craft drawn after the camera leaves the Sun's focus
  const visible = (focused?: string) => live.filter((c) => showAll || c === selected || (!!focused && (c.chip === focused || c.planet === focused)) || (!!pinned && c.chip === pinned) || (!!lastFl && c.centred)) // A16 (Q5): the markers of craft that orbit a planet or the Moon stay during flights
  let nameRect: [number, number, number, number] | null = null, nudge = true // nudge: DEV control switch for the B2 behaviour
  let liveEl: HTMLElement | null = null, lastFl: Fl | null = null
  let sunBtn: HTMLButtonElement | null = null, navEl: HTMLElement | null = null, lines: { slug: string; k: number }[] = []
  /** A13 (T4): no visible readout while a flight runs (the AU counter is gone); the visually hidden polite live region carries one message at the start and one at arrival. */
  let flying = '', appear = -1 // appear: the travel progress at which the craft flown to first appeared
  type Fl = { from: Vec3; to: Vec3; label: string; p: number; hold: number; body?: string; calm: boolean; fromR: number; toR: number }
  function flightNote(fl: Fl | null | undefined) {
    if (!liveEl) return
    const key = fl ? fl.label : ''
    if (key !== flying) { liveEl.textContent = fl ? fl.label : flying.replace(/^Flying (back )?to /, 'Arrived at ').replace('Arrived at the whole-system view', 'Back at the whole-system view'); flying = key }
  }
  /** A13 (T2): while the lock holds (1.2 s) the target's marker and name pulse softly three times: opacity eased between 100% and 45% (2.5 a second); none under reduced motion. The target body's name is a DOM label (the mount's), the craft's is drawn here. */
  let pulsed: HTMLElement | null = null, pulse: number | undefined
  function draw(pose: Pose, w: number, h: number, focused?: string, fl?: Fl | null) {
    flightNote(fl)
    pulse = fl && fl.hold >= 0 && !fl.calm ? 1 - 0.55 * (0.5 - 0.5 * Math.cos(6 * Math.PI * fl.hold)) : undefined
    if (pulsed && (pulse === undefined || pulsed.textContent !== fl?.body)) { pulsed.style.opacity = ''; pulsed = null }
    if (pulse !== undefined && fl?.body && !pulsed) pulsed = [...host.querySelectorAll<HTMLElement>('.sp2-pname')].find((e) => e.textContent === fl.body) ?? null
    if (pulsed) pulsed.style.opacity = String(pulse)
    if (!fl) appear = -1
    lastFl = fl ?? null
    last = { pose, w, h }
    lastFocused = focused
    if (!cv || !cx) return
    if (focused !== prevFocused && focused && selected && selected.chip !== focused && selected.planet !== focused) select(null) // a NEW focus planet clears the selection unless it is the craft's own home (a craft selected while another planet was already focused stays selected)
    prevFocused = focused
    if (pinned && ((focused && focused !== pinned) || (!focused && len(pose.pos) > 20))) pinned = null // another planet, or back at the whole-system view
    if (sunBtn) sunBtn.hidden = focused !== 'Sun'
    const dpr = view.renderer.getPixelRatio(), W = Math.round(w * dpr), H = Math.round(h * dpr)
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H }
    cx.setTransform(dpr, 0, 0, dpr, 0, 0)
    cx.clearRect(0, 0, w, h)
    navEl = navEl ?? host.querySelector<HTMLElement>('.sp2-nav')
    cx.save(); cx.beginPath(); const top = navEl ? navEl.offsetTop + navEl.offsetHeight : 0; cx.rect(0, top, w, h - top); cx.clip() // nothing is drawn under the chip bar
    const vis = visible(focused), shown: { c: Live; p: [number, number] }[] = []
    const spheres: [Vec3, number][] = [[[0, 0, 0], SUN_RADIUS_AU], ...world.planets.map((p) => [p.pos, p.radiusKm / AU_KM] as [Vec3, number])]
    for (const c of vis) {
      const p = project(pose, c.pos, w, h, view.fov)
      if (!p || p[0] < -20 || p[0] > w + 20 || p[1] < -20 || p[1] > h + 20 || spheres.some(([s, r]) => hidden(pose.pos, c.pos, s, r))) continue
      shown.push({ c, p })
    }
    drawn = merge ? cluster(shown.map((s) => s.p), MERGE_PX).map((ix) => ({ x: ix.reduce((a, i) => a + shown[i].p[0], 0) / ix.length, y: ix.reduce((a, i) => a + shown[i].p[1], 0) / ix.length, m: ix.map((i) => shown[i].c) })) : shown.map((s) => ({ x: s.p[0], y: s.p[1], m: [s.c] }))
    // C3 P1.3: in a focus view a glyph never sits on a body's dot (the Earth or the Moon in Show moons, where a craft orbits at the same pixel): it moves 19 px away, straight up when the two coincide, with a thin line back to the dot.
    if (focused) { const dots = [[0, 0, 0] as Vec3, ...world.planets.map((q) => q.pos), ...(world.moon ? [world.moon.pos] : [])].map((q) => project(pose, q, w, h, view.fov)).filter((q): q is [number, number] => !!q)
      for (const d of drawn) { const o = dots.find((q) => Math.hypot(d.x - q[0], d.y - q[1]) < HALF + 8); if (!o) continue; let ux = d.x - o[0], uy = d.y - o[1]; const l = Math.hypot(ux, uy); if (l < 1) { ux = 0; uy = -1 } else { ux /= l; uy /= l } d.x = o[0] + ux * (HALF + 12); d.y = o[1] + uy * (HALF + 12); d.lead = o } }
    // Orbit lines: the selected craft's at full strength, the other craft of the focused planet fainter; hidden behind a planet's disc; segments with an end behind the camera are skipped.
    cx.lineCap = 'round'; cx.lineWidth = 1.6
    lines = vis.map((c) => ({ slug: c.e.slug, k: c === selected ? 1 : 0.4 }))
    for (const c of vis) {
      const raw = pathOf(c), k = c === selected ? 1 : 0.4
      // A15 (O2): the path is refined for the view (points added where the projected line would turn by more than 0.3 degrees)
      // and fades out with the PATH distance from the craft (5 camera distances), so the far part of a loop, a hook at the vanishing point in an end-on view, is not drawn (A15b)
      const rp = raw.map((q) => q.p), i0 = rp.reduce((bi, q, i) => (Math.hypot(q[0] - c.pos[0], q[1] - c.pos[1], q[2] - c.pos[2]) < Math.hypot(rp[bi][0] - c.pos[0], rp[bi][1] - c.pos[1], rp[bi][2] - c.pos[2]) ? i : bi), 0)
      const cum = [0]; for (let i = 1; i < rp.length; i++) cum.push(cum[i - 1] + Math.hypot(rp[i][0] - rp[i - 1][0], rp[i][1] - rp[i - 1][1], rp[i][2] - rp[i - 1][2]))
      const fl = 5 * Math.max(1e-9, Math.hypot(pose.pos[0] - c.pos[0], pose.pos[1] - c.pos[1], pose.pos[2] - c.pos[2]))
      const rf0 = view.refine(rp, raw.map((q) => q.a), false, (p) => { const s = project(pose, p, w, h, view.fov); return s ? [s[0], s[1]] : null }, w, h, 2400, cum.map((v) => Math.abs(v - cum[i0]))), keep = rf0.p.map((_, i) => view.pathFade(rf0.b[i], fl))
      const rf = { p: rf0.p.filter((_, i) => keep[i] > 0), a: rf0.a.map((a, i) => a * keep[i]).filter((_, i) => keep[i] > 0) }, pts = rf.p.map((p, i) => ({ p, a: rf.a[i] }))
      if (import.meta.env.DEV) (lineDbg[c.e.slug] = rf.p)
      const sp = pts.map((q) => { const p = project(pose, q.p, w, h, view.fov); return p && !spheres.some(([s, r]) => hidden(pose.pos, q.p, s, r)) ? p : null })
      for (let i = 0; i + 1 < pts.length; i++) { const a = sp[i], b = sp[i + 1]; if (!a || !b) continue; cx.strokeStyle = `rgba(228,247,255,${(((pts[i].a + pts[i + 1].a) / 2) * k).toFixed(3)})`; cx.beginPath(); cx.moveTo(a[0], a[1]); cx.lineTo(b[0], b[1]); cx.stroke() }
    }
    // C1 (S3): a craft that orbits a planet or the Moon: a straight line from it to the body's centre (solid to the surface, dashed through the body), a ring where the line meets the surface, hidden behind the disc as the other lines are
    nadir = null
    if (selected && selected.centred && vis.includes(selected)) {
      const c = selected, cen = planetPos(c.planet!)!, rAU = (c.planet === 'Moon' ? 1737.4 : (world.planets.find((q) => q.name === c.planet)?.radiusKm ?? 0)) / AU_KM, dv = sub(c.pos, cen), dl = len(dv), mk: Vec3 = [cen[0] + (dv[0] / dl) * rAU, cen[1] + (dv[1] / dl) * rAU, cen[2] + (dv[2] / dl) * rAU]
      const sp = project(pose, c.pos, w, h, view.fov), cp = project(pose, cen, w, h, view.fov), mp = project(pose, mk, w, h, view.fov), mvis = !hidden(pose.pos, mk, cen, rAU * 0.995)
      if (sp && cp) {
        cx.lineCap = 'round'; cx.lineWidth = 2; cx.strokeStyle = 'rgba(255,210,74,0.95)'
        if (mp) { cx.beginPath(); cx.moveTo(sp[0], sp[1]); cx.lineTo(mp[0], mp[1]); cx.stroke(); cx.setLineDash([4, 4]); cx.lineWidth = 1.5; cx.strokeStyle = 'rgba(255,210,74,0.6)'; cx.beginPath(); cx.moveTo(mp[0], mp[1]); cx.lineTo(cp[0], cp[1]); cx.stroke(); cx.setLineDash([]) }
        cx.beginPath(); cx.arc(cp[0], cp[1], 2.5, 0, Math.PI * 2); cx.fillStyle = 'rgba(255,210,74,0.9)'; cx.fill()
        if (mp && mvis) { cx.lineWidth = 2; cx.strokeStyle = '#ffd24a'; cx.beginPath(); cx.arc(mp[0], mp[1], 5, 0, Math.PI * 2); cx.stroke() }
        cx.lineWidth = 1.6
        if (import.meta.env.DEV) nadir = { slug: c.e.slug, sat: sp, centre: cp, marker: mp && mvis ? mp : null, markerWorld: mk, centreWorld: cen, radiusAU: rAU }
      }
    }
    cx.font = '600 11px system-ui, sans-serif'
    cx.lineJoin = 'miter'
    nameRect = null
    for (const d of drawn) {
      const sel = !!selected && d.m.includes(selected)
      // A13 (T3): the craft being flown to is drawn at half size and grows to full size by arrival: over the last 30% of the travel, or from its first appearance if that is later. T2: while the lock holds its icon, ring and name pulse.
      if (fl && sel && appear < 0) appear = fl.p
      const q = Math.max(appear, 0.7), gt = fl && sel && !fl.calm ? Math.min(1, Math.max(0, (fl.p - q) / (1 - q))) : 1, gs = fl && sel && !fl.calm ? 0.5 + 0.5 * gt * gt * (3 - 2 * gt) : 1
      cx.globalAlpha = sel && pulse !== undefined ? pulse : 1
      cx.font = `600 ${11 * gs}px system-ui, sans-serif`
      if (d.lead) { cx.lineWidth = 1; cx.strokeStyle = 'rgba(228,247,255,0.55)'; cx.beginPath(); cx.moveTo(d.lead[0], d.lead[1]); cx.lineTo(d.x, d.y); cx.stroke() }
      drawIcon(cx, d.m.length === 1 ? iconFor(d.m[0].e.class) : CRAFT_ICONS[CRAFT_ICONS.length - 1], d.x, d.y, gs) // A4: the craft's class icon; a merged group is the generic one
      if (sel) { cx.beginPath(); cx.arc(d.x, d.y, (HALF + 6) * gs, 0, Math.PI * 2); cx.lineWidth = 2; cx.strokeStyle = '#ffd24a'; cx.stroke() }
      const text = d.m.length > 1 ? `+${d.m.length}` : sel ? selected!.e.name + mark(selected!) : ''
      if (text && sel && d.m.length === 1) { const tw = cx.measureText(text).width; nameRect = [d.x + HALF + 9, d.y - 8, d.x + HALF + 9 + tw, d.y + 7] }
      if (text) { cx.lineWidth = 3; cx.strokeStyle = '#05070d'; cx.fillStyle = sel ? '#ffd24a' : '#e8eefc'; cx.strokeText(text, d.x + HALF + (sel ? 9 : 5), d.y + 4); cx.fillText(text, d.x + HALF + (sel ? 9 : 5), d.y + 4) }
      cx.globalAlpha = 1
    }
    cx.font = '600 11px system-ui, sans-serif'
    // B5 (L1, L2): every other visible craft shows its name beside its marker, unless the label would overlap something. Priority: the selected craft's name (drawn above), then the planet names (DOM),
    // then the other craft names in marker order. Hidden when it would cross a marker, the chip bar, a button, a panel or card, the view's edge, or an earlier label.
    labelRects = []
    if (labelsOn) {
      const hr = host.getBoundingClientRect(), box = (e: Element): Rect => { const r = e.getBoundingClientRect(); return [r.left - hr.left, r.top - hr.top, r.right - hr.left, r.bottom - hr.top] }
      const solid: Rect[] = [...host.querySelectorAll('.sp2-bar > :not([hidden]), .sp2-panel:not([hidden]), .sp2-ccard:not([hidden]), .sp2-clist:not([hidden]), .sp2-time, .sp2-pname:not([hidden])')].map(box)
      for (const d of drawn) solid.push([d.x - HALF - 2, d.y - HALF - 2, d.x + HALF + 2, d.y + HALF + 2])
      if (nameRect) solid.push([nameRect[0] - 2, nameRect[1] - 1, nameRect[2] + 2, nameRect[3] + 1])
      for (const d of drawn) {
        if (d.m.length !== 1 || d.m[0] === selected) continue
        const text = d.m[0].e.name + mark(d.m[0]), x = d.x + HALF + 5, tw = cx.measureText(text).width, r: Rect = [x - 1, d.y - 8, x + tw + 2, d.y + 8]
        if (labelRule && (r[0] < 0 || r[2] > w || r[1] < top || r[3] > h || solid.some((q) => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1]))) continue
        cx.lineWidth = 3; cx.strokeStyle = '#05070d'; cx.strokeText(text, x, d.y + 4); cx.fillStyle = '#e8eefc'; cx.fillText(text, x, d.y + 4)
        solid.push(r); labelRects.push({ slug: d.m[0].e.slug, rect: r })
      }
    }
    cx.restore()
    // L2: a planet's name that would sit under the selected craft's name is hidden (the planet and its marker stay).
    if (nudge || !nameRect) { const hr = host.getBoundingClientRect(); for (const e of host.querySelectorAll<HTMLElement>('.sp2-pname')) { e.style.visibility = ''; if (!nameRect || !nudge || e.hidden) continue; const r = e.getBoundingClientRect(), x0 = r.left - hr.left, x1 = r.right - hr.left, y0 = r.top - hr.top, y1 = r.bottom - hr.top; if (x0 < nameRect[2] && x1 > nameRect[0] && y0 < nameRect[3] && y1 > nameRect[1]) e.style.visibility = 'hidden' } }
    if (card && !card.hidden) placeSheet(card)
  }
  /** A tap on a diamond: one craft opens its card; a merged diamond opens the home planet's panel (no flight). true when it hit one. */
  function tap(x: number, y: number, type: string, planet?: unknown) {
    let best: (typeof drawn)[number] | null = null, bd = type === 'mouse' ? 14 : 22
    for (const d of drawn) { const k = Math.hypot(d.x - x, d.y - y); if (k < bd) { bd = k; best = d } }
    if (!best) { if (!planet) view.layers.sky?.tap?.(x, y, type); return false } // C1 (S4): nothing of ours under the click and no planet either: a star
    if (best.m.length === 1) { closePanel(); listOpen = false; select(best.m[0]); return true }
    const chip = best.m.slice().sort((a, b) => rank(a.e) - rank(b.e))[0].chip
    listOpen = false
    if (chip === 'System') return true // the System chip is the reset, not a panel
    // C1 (N1): a click selects, it does not fly: the home planet's panel opens (its Navigate here flies)
    openPanel(chip)
    sync()
    return true
  }

  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || e.defaultPrevented) return // the nav panel's own Esc (it prevents default) is not also a Deselect
    if (card && !card.hidden) { e.preventDefault(); deselect() } else if (listOpen) { e.preventDefault(); listOpen = false; sync(); findBtn?.focus() }
  }
  const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => sync())
  let stopNav = () => {}
  const unslot = panelSlot(host), stop = () => { off = true; unslot(); stopNav(); document.removeEventListener('keydown', onKey); ro?.disconnect(); obs.disconnect(); cv?.remove(); list?.remove(); card?.remove(); findBtn?.remove(); sunBtn?.remove(); noteEl?.remove(); shells?.dispose() }
  const gl = view.renderer.domElement, obs = new MutationObserver(() => { if (!gl.isConnected) stop() }) // the mount's dispose removes its canvas (the host itself can be reused, as React StrictMode does)
  obs.observe(document.body, { childList: true, subtree: true })

  load().then((skipped) => {
    if (off || !gl.isConnected) return
    if (import.meta.env.DEV) exportDev()
    build()
    document.addEventListener('keydown', onKey)
    ro?.observe(host)
    if (!live.length) note(skipped ? 'No spacecraft data for this date.' : 'Spacecraft data unavailable.')
    else if (skipped) note(`${skipped} spacecraft hidden: no data for this date.`)
    api.request()
  })  .catch(() => { if (!off && gl.isConnected) note('Spacecraft data unavailable.') })

  // DEV hook for the gates: set by the instance that is on the page (React StrictMode mounts twice in dev; the first, disposed instance must not own it).
  const lineDbg: Record<string, Vec3[]> = {}
  let nadir: { slug: string; sat: [number, number]; centre: [number, number]; marker: [number, number] | null; markerWorld: Vec3; centreWorld: Vec3; radiusAU: number } | null = null
  const exportDev = () => { if (import.meta.env.DEV) (window as unknown as { __craft: unknown }).__craft = { live, iconKeys: () => live.map((c) => [c.e.slug, iconFor(c.e.class).key]), iconPaths: () => live.map((c) => [c.e.slug, iconFor(c.e.class).path]), get drawn() { return drawn }, get nadir() { return nadir }, subpoint: (slug: string) => { const c = live.find((q) => q.e.slug === slug); return c ? subpoint(c) : null }, periodOf: (slug: string) => { const c = live.find((q) => q.e.slug === slug); return c ? { period: period(c.relKm, c.speed, GM[c.planet ?? 'Sun']), window: (c.tb.n - 1) * c.tb.step, long: !!c.long, ellipse: c.ellipse, centred: c.centred } : null }, get lineDbg() { return lineDbg }, get selected() { return selected }, setMerge(v: boolean) { merge = v; api.request() }, setShowAll(v: boolean) { showAll = v; api.request() }, setNudge(v: boolean) { nudge = v; if (!v) host.querySelectorAll<HTMLElement>('.sp2-pname').forEach((e) => { e.style.visibility = '' }); api.request() }, get nameRect() { return nameRect }, pin: (v: string | null) => { pinned = v }, get lines() { return lines }, get labelRects() { return labelRects }, get shells() { return shells?.info }, setShells(v: boolean) { shells?.setOff?.(!v); api.request() }, setFinalOnly(v: boolean) { shells?.setFinalOnly?.(v); api.request() }, get pulse() { return pulse }, setLabelRule(v: boolean) { labelRule = v; api.request() }, setLabels(v: boolean) { labelsOn = v; api.request() }, setBackOnDeselect(v: boolean) { backOnDeselect = v }, select: (slug: string | null) => select(slug ? live.find((c) => c.e.slug === slug) ?? null : null), get card() { return card }, get list() { return list }, get last() { return last }, stats, tap, pathOf, tablePathOf, visible, MERGE_PX, HALF } }
  /** O1: undefined with nothing selected; else the planet the selected craft goes round (its chip), or null for a craft in deep space or round the Sun. */
  const selectedHome = (): string | null | undefined => (selected ? (world.planets.some((q) => q.name === selected!.chip) ? selected.chip : null) : undefined)
  /** A13 (T5): after the view has rendered, the distance spheres (long-haul flights, camera beyond 30 AU), clear of the boxes the page draws. */
  type ShellLayer = { render(pose: Pose, w: number, h: number, fl: Fl | null, avoid: () => Rect[]): void; info: unknown; setOff?(v: boolean): void; setFinalOnly?(v: boolean): void; dispose(): void }
  const sa = { host, view, now: api.now!, request: api.request }
  let shells: ShellLayer | null = null
  // A14a2: the bands (default), the wireframe back-up (exactly ?shells=wire) and the sphere back-up (exactly ?shells=sphere) are each their own lazy chunk
  if (api.now) (location.search === '?shells=wire' ? import('./shells-wire') : location.search === '?shells=sphere' ? import('./shells-sphere') : import('./shells')).then((m) => { if (off) return; shells = m.createShells(sa) as unknown as ShellLayer; api.request() })
  function shellPass(pose: Pose, w: number, h: number) {
    if (!shells) return
    shells.render(pose, w, h, lastFl, () => {
      const hr = host.getBoundingClientRect(), box = (e: Element): Rect => { const r = e.getBoundingClientRect(); return [r.left - hr.left, r.top - hr.top, r.right - hr.left, r.bottom - hr.top] }
      const rs: Rect[] = [...host.querySelectorAll('.sp2-nav, .sp2-bar > :not([hidden]), .sp2-panel:not([hidden]), .sp2-ccard:not([hidden]), .sp2-clist:not([hidden]), .sp2-credit:not([hidden]), .sp2-skycredit, .sp2-time, .sp2-pname:not([hidden])')].map(box)
      for (const d of drawn) rs.push([d.x - 40, d.y - 40, d.x + 140, d.y + 40]) // a craft marker and its name
      return rs
    })
  }
  // C2h 3: every navigation (the mount's `sp2-nav`) clears the craft selection unless the craft is the target, and the star card; a star selected (any route) clears the craft selection
  const onNav = (e: Event) => { const k = (e as CustomEvent<{ keep?: string }>).detail?.keep; if (selected && selected.e.slug !== k) select(null); if (k !== 'star') host.querySelector<HTMLElement>('.sp2-scard:not(.sp2-satcard):not(.sp2-mooncard):not([hidden]) .sp2-scard-x')?.click() }
  const onStar = (e: Event) => { if ((e as CustomEvent<{ id: string }>).detail.id === 'star' && selected) select(null) }
  // C3 F1: the star card's distance line says which kind of distance it is (parallax, uncertain, or estimated with its +/-): the same rule the flight uses (stardist.ts, in a lazy chunk read when a star card first opens)
  const starCard = () => host.querySelector<HTMLElement>('.sp2-scard:not(.sp2-satcard):not(.sp2-mooncard)')
  const fixDist = () => { if (starCard()) void import('./flydata').then(async (m) => m.sync(host, await m.loadStars())) } // the card's Fly to here button and (in the star mode) its distance from here follow every change of the card
  let flyBtn: HTMLButtonElement | null = null
  const addFly = (c: HTMLElement) => { if (flyBtn?.parentElement === c) return; const f = flyBtn = el('button', 'sp2-satview sp2-flybtn', ''), hint = el('p', 'sp2-sathint sp2-flyhint', 'Travel to this star.'); f.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M4 12h15m-6-6 6 6-6 6" fill="none" stroke="currentColor" stroke-width="2"/></svg><span>Fly to here</span>'; f.type = 'button'; f.addEventListener('click', () => { const k = starCard(); if (k) void import('./flydata').then((m) => m.press(f, { host, view, hip: +(k.dataset.hip ?? 0), name: k.querySelector('.sp2-scard-title')?.textContent ?? 'the star', request: api.request })) }); const hd = c.querySelector('.sp2-scard-head'); if (hd) hd.after(f, hint); else c.append(f, hint) }
  let starObs: MutationObserver | null = null
  const onStar2 = (e: Event) => { onStar(e); if ((e as CustomEvent<{ id: string }>).detail.id !== 'star') return; requestAnimationFrame(() => { const c = starCard(); if (c) addFly(c); if (c && !starObs) { starObs = new MutationObserver(fixDist); starObs.observe(c, { childList: true, subtree: true }) } fixDist() }) }
  host.addEventListener('sp2-nav', onNav); host.addEventListener('sp2-cardopen', onStar2)
  stopNav = () => { host.removeEventListener('sp2-nav', onNav); host.removeEventListener('sp2-cardopen', onStar2); starObs?.disconnect() }
  return { retime, held: () => live.filter((c) => c.held).map((c) => [c.e.slug, c.held!.body, c.held!.date]), draw, tap, selectedHome, shells: shellPass, posOf: (slug: string): Vec3 | null => live.find((c) => c.e.slug === slug)?.pos ?? null, rects: (): Rect[] => [...drawn.map((d): Rect => [d.x - HALF - 2, d.y - HALF - 2, d.x + HALF + 2, d.y + HALF + 2]), ...labelRects.map((l) => l.rect)] }
}
