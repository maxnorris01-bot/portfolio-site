// SatPOV v2 PR 6 Stage B: the craft layer (markers, find list, info card). A lazy chunk, loaded by mount.ts after the page is up (the same pattern as backdrop.ts):
// without the manifest or its tables the page simply has no craft. Ownership rule: this layer is the ONE owner of every craft. A craft has one heliocentric position in
// doubles (a Sun-centred table vector; an orbiter's planet position from astronomy-engine, the planet marker's own source, plus its planet-centred table vector) and is
// drawn once per frame on a 2D overlay through the same pose and field of view as the planet markers. No craft is placed in the solar, planet or Moon frames, so a frame
// change cannot move or double one; while the Earth engine shows, the overlay is hidden (CSS, with the canvas) and nothing is drawn.
import type { CameraState, Pose, clampState as ClampState, project as Project } from './camera'
import { cluster, chipOf, covers, groupCraft, hermite, parseTable, rank, type Entry, type Manifest, type Table } from './crafttable'
import type { SolarView } from './view'
import type { Vec3 } from './world'
import './craft.css'

export type CraftApi = {
  host: HTMLElement
  view: SolarView
  /** Fly the free camera to a state (the mount's flight, the same one the planets use). */
  fly: (s: CameraState) => void
  /** Fly to a body and focus it (the mount's focusOn). */
  focusOn: (name: string) => void
  request: () => void
  /** The mount's own camera functions, passed in so this chunk imports nothing from the page chunk (as backdrop.ts is passed `settings`). */
  project: typeof Project
  clampState: typeof ClampState
}
type Live = { e: Entry; tb: Table; centred: boolean; planet?: string; pos: Vec3; speed: number; chip: string }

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
  const world = view.world, time = world.time, ms = time.getTime()
  const live: Live[] = []
  let drawn: { x: number; y: number; m: Live[] }[] = []
  let last: { pose: Pose; w: number; h: number } | null = null
  let merge = true, selected: Live | null = null, listOpen = false, cv: HTMLCanvasElement | null = null, cx: CanvasRenderingContext2D | null = null
  let card: HTMLElement | null = null, list: HTMLElement | null = null, findBtn: HTMLButtonElement | null = null, panel: HTMLElement | null = null, noteEl: HTMLElement | null = null
  let manifest: Manifest | null = null, off = false

  const planetPos = (n: string) => world.planets.find((p) => p.name === n)?.pos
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
        live.push({ e, tb, centred: !!planet, planet, pos: [base[0] + r[0], base[1] + r[1], base[2] + r[2]], speed: Math.hypot(...h.v), chip: chipOf(e.home) })
      } catch { /* this craft stays absent */ }
    }))
    const order = new Map(m.craft.map((e, i) => [e, i]))
    live.sort((a, b) => order.get(a.e)! - order.get(b.e)!) // the manifest's order, whatever order the tables arrived in
    return skipped
  }

  // ---- DOM: the overlay canvas, the find list, the info card, chip counts, the panel's craft ----
  const placeSheet = (s: HTMLElement) => {
    const hr = host.getBoundingClientRect(), bar = host.querySelector<HTMLElement>('.sp2-bar'), nav = host.querySelector<HTMLElement>('.sp2-nav')
    const narrow = host.clientWidth < 600, bb = bar?.getBoundingClientRect(), top = Math.max(bb && bb.height ? bb.bottom - hr.top : 0, nav ? nav.offsetTop + nav.offsetHeight : 0) + 8
    s.style.left = narrow ? '8px' : ''
    s.style.right = '8px'
    s.style.width = narrow ? '' : `${Math.min(320, host.clientWidth - 16)}px`
    const sr = s.getBoundingClientRect()
    let limit = hr.height - 8
    for (const o of host.querySelectorAll<HTMLElement>('.sp2-credit, .sp2-skycredit, .sp2-time, .sp2-satlabel, .sp2-cnote')) {
      if (o.hidden || o.offsetParent === null) continue
      const r = o.getBoundingClientRect()
      if (r.left < sr.right && r.right > sr.left) limit = Math.min(limit, r.top - hr.top - 6)
    }
    s.style.maxHeight = `${Math.max(120, limit - top)}px`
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

  const stats = (c: Live) => {
    const sunKm = len(c.pos) * AU_KM, earthKm = len(sub(c.pos, earthPos)) * AU_KM
    return { sunKm, earthKm, light: earthKm / C_KMS }
  }
  const renderCard = () => {
    const c = selected!, e = c.e, s = stats(c)
    card!.replaceChildren()
    const h = el('h2', 'sp2-ccard-title', e.name); h.id = 'sp2-ccard-title'; h.tabIndex = -1
    const row = (label: string, value: string, attr?: string, raw?: number) => { const r = el('div', 'sp2-ccard-line'); if (attr) r.dataset[attr] = String(raw); r.append(el('span', '', label), el('span', 'sp2-ccard-value', value)); return r }
    const x = el('button', 'sp2-ccard-x', 'Deselect'); x.type = 'button'
    x.addEventListener('click', () => select(null, true))
    const until = new Date(c.tb.t0 * 1000 + c.tb.step * 1000 * (c.tb.n - 1)).toISOString().slice(0, 16).replace('T', ' ') + ' UTC'
    const head = el('div', 'sp2-ccard-head'); head.append(h, x)
    card!.append(
      head, el('p', 'sp2-ccard-sub', `${e.agency} · ${e.class}`), el('p', 'sp2-ccard-status', `Status: ${statusLine(e)}`),
      row('Launched', e.launch), row('Distance from the Sun', dist(s.sunKm), 'sunKm', s.sunKm), row('Distance from the Earth', dist(s.earthKm), 'earthKm', s.earthKm),
      row(c.centred ? `Speed relative to ${c.planet}` : 'Speed relative to the Sun', `${fmt(c.speed, 2)} km/s`, 'speed', c.speed), row('Light time to Earth', lightTime(s.light), 'lightS', s.light),
      row('Data until', until, 'until', c.tb.t0 + c.tb.step * (c.tb.n - 1)), el('p', 'sp2-ccard-desc', e.description),
      el('p', 'sp2-ccard-credit', `${manifest!.attribution.credit}, retrieved ${manifest!.retrieved.slice(0, 10)}; redistribution terms unconfirmed`),
    )
    card!.setAttribute('aria-labelledby', 'sp2-ccard-title')
  }
  function select(c: Live | null, restoreFocus = false) {
    selected = c
    if (c) renderCard()
    else if (restoreFocus && card?.contains(document.activeElement)) findBtn?.focus()
    sync()
    api.request()
  }

  /** Fly to a craft: an orbiter to its planet (the planet flight), the rest by the free camera, 0.05 AU or 5% of the Sun distance away, from the side the camera is on. */
  const goTo = (c: Live) => {
    if (c.planet) return api.focusOn(c.planet)
    const from = last?.pose, p = c.pos, d = from ? norm(sub(from.pos, p)) : ([0.5, 0.6, 0.6] as Vec3), n = last ? last.w / last.h : 1.6
    api.fly(clampState({ target: p, dist: Math.max(0.05, 0.05 * len(p)), az: Math.atan2(d[2], d[0]), el: Math.asin(Math.max(-1, Math.min(1, d[1]))), far: true }, n))
  }
  const choose = (c: Live, fromKeyboard: boolean) => {
    listOpen = false
    closePanel()
    select(c)
    goTo(c)
    if (fromKeyboard) card?.querySelector<HTMLElement>('#sp2-ccard-title')?.focus()
  }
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
    card = el('div', 'sp2-ccard'); card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', 'Spacecraft details'); card.hidden = true
    host.append(list, card)
    findBtn = el('button', 'btn btn-secondary sp2-find', 'Find spacecraft'); findBtn.type = 'button'
    findBtn.setAttribute('aria-expanded', 'false'); findBtn.setAttribute('aria-controls', 'sp2-clist')
    findBtn.addEventListener('click', (ev) => { if (!listOpen) closePanel(); listOpen = !listOpen; sync(); if (listOpen && ev.detail === 0) list?.querySelector<HTMLElement>('.sp2-crow')?.focus() }) // a keyboard open moves focus to the first row
    bar?.append(findBtn)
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
    const mine = live.filter((c) => c.chip === name).sort((a, b) => rank(a.e) - rank(b.e) || a.e.name.localeCompare(b.e.name)), box = el('div', 'sp2-pcraft')
    box.append(el('h3', 'sp2-pcraft-h', 'Spacecraft'))
    if (mine.length) for (const c of mine) box.append(rowBtn(c)); else box.append(el('p', 'sp2-pcraft-none', 'no active spacecraft'))
    panel.append(box)
  }
  const note = (text: string) => { noteEl = el('p', 'sp2-cnote', text); host.append(noteEl) }

  // ---- drawing ----
  const diamond = (c: CanvasRenderingContext2D, x: number, y: number, a: number) => { c.beginPath(); c.moveTo(x, y - a); c.lineTo(x + a, y); c.lineTo(x, y + a); c.lineTo(x - a, y); c.closePath() }
  function draw(pose: Pose, w: number, h: number) {
    last = { pose, w, h }
    if (!cv || !cx) return
    const dpr = view.renderer.getPixelRatio(), W = Math.round(w * dpr), H = Math.round(h * dpr)
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H }
    cx.setTransform(dpr, 0, 0, dpr, 0, 0)
    cx.clearRect(0, 0, w, h)
    const shown: { c: Live; p: [number, number] }[] = []
    const spheres: [Vec3, number][] = [[[0, 0, 0], SUN_RADIUS_AU], ...world.planets.map((p) => [p.pos, p.radiusKm / AU_KM] as [Vec3, number])]
    for (const c of live) {
      const p = project(pose, c.pos, w, h, view.fov)
      if (!p || p[0] < -20 || p[0] > w + 20 || p[1] < -20 || p[1] > h + 20 || spheres.some(([s, r]) => hidden(pose.pos, c.pos, s, r))) continue
      shown.push({ c, p })
    }
    drawn = merge ? cluster(shown.map((s) => s.p), MERGE_PX).map((ix) => ({ x: ix.reduce((a, i) => a + shown[i].p[0], 0) / ix.length, y: ix.reduce((a, i) => a + shown[i].p[1], 0) / ix.length, m: ix.map((i) => shown[i].c) })) : shown.map((s) => ({ x: s.p[0], y: s.p[1], m: [s.c] }))
    cx.font = '600 11px system-ui, sans-serif'
    cx.lineJoin = 'miter'
    for (const d of drawn) {
      const sel = !!selected && d.m.includes(selected)
      diamond(cx, d.x, d.y, HALF); cx.lineWidth = 3; cx.strokeStyle = '#05070d'; cx.stroke(); cx.fillStyle = '#e4f7ff'; cx.fill()
      if (sel) { diamond(cx, d.x, d.y, HALF + 5); cx.lineWidth = 2; cx.strokeStyle = '#ffd24a'; cx.stroke() }
      const text = d.m.length > 1 ? `+${d.m.length}` : sel ? selected!.e.name : ''
      if (text) { cx.lineWidth = 3; cx.strokeStyle = '#05070d'; cx.fillStyle = sel ? '#ffd24a' : '#e8eefc'; cx.strokeText(text, d.x + HALF + (sel ? 9 : 5), d.y + 4); cx.fillText(text, d.x + HALF + (sel ? 9 : 5), d.y + 4) }
    }
    if (card && !card.hidden) placeSheet(card)
  }
  /** A tap on a diamond: one craft opens its card; a merged diamond flies to the home planet and opens its panel. true when it hit one. */
  function tap(x: number, y: number, type: string) {
    let best: (typeof drawn)[number] | null = null, bd = type === 'mouse' ? 14 : 22
    for (const d of drawn) { const k = Math.hypot(d.x - x, d.y - y); if (k < bd) { bd = k; best = d } }
    if (!best) return false
    if (best.m.length === 1) { closePanel(); listOpen = false; select(best.m[0]); return true }
    const chip = best.m.slice().sort((a, b) => rank(a.e) - rank(b.e))[0].chip
    listOpen = false
    api.focusOn(chip) // the mount ignores a name that is not a body (the Sun)
    openPanel(chip)
    sync()
    return true
  }

  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || e.defaultPrevented) return // the nav panel's own Esc (it prevents default) is not also a Deselect
    if (card && !card.hidden) { e.preventDefault(); select(null, true) } else if (listOpen) { e.preventDefault(); listOpen = false; sync(); findBtn?.focus() }
  }
  const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => sync())
  const stop = () => { off = true; document.removeEventListener('keydown', onKey); ro?.disconnect(); obs.disconnect(); cv?.remove(); list?.remove(); card?.remove(); findBtn?.remove(); noteEl?.remove() }
  const gl = view.renderer.domElement, obs = new MutationObserver(() => { if (!gl.isConnected) stop() }) // the mount's dispose removes its canvas (the host itself can be reused, as React StrictMode does)
  obs.observe(document.body, { childList: true, subtree: true })

  load().then((skipped) => {
    if (off || !gl.isConnected) return
    build()
    document.addEventListener('keydown', onKey)
    ro?.observe(host)
    if (!live.length) note(skipped ? 'No spacecraft data for this date.' : 'Spacecraft data unavailable.')
    else if (skipped) note(`${skipped} spacecraft hidden: no data for this date.`)
    api.request()
  })  .catch(() => { if (!off && gl.isConnected) note('Spacecraft data unavailable.') })

  if (import.meta.env.DEV) (window as unknown as { __craft: unknown }).__craft = { live, get drawn() { return drawn }, get selected() { return selected }, setMerge(v: boolean) { merge = v; api.request() }, select: (slug: string | null) => select(slug ? live.find((c) => c.e.slug === slug) ?? null : null), get card() { return card }, get list() { return list }, get last() { return last }, stats, tap, MERGE_PX, HALF }
  return { draw, tap }
}
