// C1 (S4): the stars of v2's sky made usable, in v2's own look: a click selects a star (a ring round it and an info card), a switch draws the constellation figures and their names, and "Find a star" turns the camera to
// one by name. Part of the sky's lazy chunk (backdrop.ts imports it); its data (the star details, the IAU names, the figures) is fetched on first use from the same site files the old tool reads (public/data/stars), and
// the card's rows are the old tool's own (src/globe/stardetails.ts, imported). The one third-party request is SIMBAD's name lookup for a star that has no IAU name (labelled exception; failure keeps "HIP n").
import * as THREE from 'three'
import { Constellation } from 'astronomy-engine'
import type { ResolvedFigure } from '../globe/constellations'
import type { NameTable, StarDetails, StarMatch } from '../globe/stardetails'
import { pickStarScored, STAR_PICK_PX, wideLimitWeight, type StarCatalog } from '../globe/stars'
import { STAR_LOOK_DEFAULT } from '../globe/glowtuning'

// The old tool's pure star modules (stardetails, constellations, simbad) are imported when first needed, so the page's own preload list does not carry them.
const oldMods = () => Promise.all([import('../globe/stardetails'), import('../globe/constellations'), import('../globe/simbad')])
type Old = Awaited<ReturnType<typeof oldMods>>
const D = '/data/stars/', PICK_TOUCH = 24 // the brief: 12 px for a mouse, 24 px on touch (the old tool's 20)
export type SkyToolsCtx = {
  host: HTMLElement
  redraw: () => void
  cat: StarCatalog
  /** the stars' directions in v2's scene axes, times `R` (3 per star) */
  pos: Float32Array
  R: number
  cap: number
  scene: THREE.Scene
  /** the camera the sky is drawn with */
  bcam: THREE.PerspectiveCamera
  renderer: THREE.WebGLRenderer
  /** a flight to a free-camera state, and the camera's pose now (mount.ts's own), to turn the view to a star */
  fly?: (s: { target: [number, number, number]; dist: number; az: number; el: number }) => void
  pose?: () => { pos: [number, number, number]; target: [number, number, number] }
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text?: string) => { const e = document.createElement(tag); e.className = cls; if (text !== undefined) e.textContent = text; return e }

export function createSkyTools(c: SkyToolsCtx) {
  const { host, cat, pos, R, cap } = c
  let details: StarDetails | null = null, names: NameTable | null = null, hipIdx: Map<number, number> | null = null, failed = false, loading: Promise<void> | null = null, old: Old | null = null
  const load = () => (loading ??= Promise.all([oldMods(), fetch(`${D}hipparcos-details.bin`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status))))), fetch(`${D}iau-names.json`).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))])
    .then(([o, b, n]) => { old = o; const [sd] = o; details = sd.readStarDetails(b, cap); hipIdx = sd.hipIndex(details); names = sd.nameTable(n) }).catch(() => { failed = true }))

  for (const old of host.querySelectorAll('.sp2-skybar, .sp2-sring, .sp2-scard:not(.sp2-satcard), .sp2-conlabel')) old.remove() // dev's double mount puts a second sky on the same host: the later one wins
  // ---- the controls (one small bar at the top right under the chip row) ----
  const bar = el('div', 'sp2-skybar'), conBtn = el('button', 'sp2-skybtn', 'Constellations'), findBtn = el('button', 'sp2-skybtn', 'Find a star')
  conBtn.type = findBtn.type = 'button'; conBtn.setAttribute('aria-pressed', 'false'); findBtn.setAttribute('aria-expanded', 'false')
  const findBox = el('div', 'sp2-skyfind'), input = el('input', 'sp2-skyinput'), list = el('ul', 'sp2-skylist')
  input.type = 'text'; input.placeholder = 'Sirius, Vega, HIP 91262…'; input.setAttribute('aria-label', 'Find a star by name'); input.autocomplete = 'off'; findBox.hidden = true
  findBox.append(input, list); bar.append(conBtn, findBtn, findBox); host.append(bar)

  // ---- the selection: a ring and a card ----
  const ring = el('div', 'sp2-sring'), card = el('div', 'sp2-scard'), head = el('div', 'sp2-scard-head'), title = el('h3', 'sp2-scard-title'), sub = el('p', 'sp2-scard-sub'), x = el('button', 'sp2-scard-x', 'Deselect'), rows = el('dl', 'sp2-scard-rows')
  ring.hidden = card.hidden = true; x.type = 'button'; head.append(title, x); card.append(head, sub, rows); card.setAttribute('role', 'region'); card.setAttribute('aria-label', 'Selected star'); host.append(ring, card)
  let sel = -1, simbadHip = 0
  const simbadCache = new Map<number, string | null>()
  const eq = (i: number) => { const d = cat.dirJ2000, ra = ((Math.atan2(d[i * 3 + 1], d[i * 3]) * 180) / Math.PI + 360) % 360, dec = (Math.asin(Math.max(-1, Math.min(1, d[i * 3 + 2]))) * 180) / Math.PI; return { ra, dec } }
  const fill = () => {
    if (sel < 0) return
    if (!old) { title.textContent = 'Star'; return }
    const [sd] = old, { ra, dec } = eq(sel), rec = details ? sd.recordAt(details, sel) : null, con = Constellation(ra / 15, dec)
    title.textContent = rec ? sd.starName(rec.hip, names) : 'Star'
    const cardRows = sd.starCardRows({ vmag: cat.mag[sel], bv: cat.bv[sel], raDeg: ra, decDeg: dec, constellation: { name: con.name, symbol: con.symbol }, record: rec, loading: !details && !failed, failed })
    if (rec) cardRows.unshift({ label: 'HIP number', value: String(rec.hip) })
    rows.replaceChildren(...cardRows.flatMap((r) => { const dt = el('dt', 'sp2-scard-l', r.label), dd = el('dd', 'sp2-scard-v', r.value + (r.estimate ? ' (estimate)' : '')); if (r.note) dd.title = r.note; return [dt, dd] }))
    const s = rec ? simbadCache.get(rec.hip) : null
    sub.textContent = s ? `SIMBAD: ${s}` : ''; sub.hidden = !s
    if (rec && !names?.byHip.has(rec.hip) && simbadHip !== rec.hip && !simbadCache.has(rec.hip)) lookup(rec.hip)
  }
  /** SIMBAD's main identifier for a star with no IAU name: one request, kept for the session; any failure leaves the catalogue name. */
  const lookup = (hip: number) => {
    simbadHip = hip
    const q = new URLSearchParams({ request: 'doQuery', lang: 'adql', format: 'json', query: `SELECT basic.main_id, basic.otype, basic.sp_type, basic.plx_value, basic.plx_err FROM ident JOIN basic ON basic.oid = ident.oidref WHERE ident.id = 'HIP ${hip}'` })
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 6000)
    fetch(`${old![2].SIMBAD_URL}?${q}`, { signal: ctl.signal }).then((r) => (r.ok ? r.json() : null)).then((j) => { const res = j ? old![2].parseSimbad(j) : null; simbadCache.set(hip, res?.name ?? null) }).catch(() => simbadCache.set(hip, null)).finally(() => { clearTimeout(t); if (sel >= 0 && details && old![0].recordAt(details, sel).hip === hip) fill() })
  }
  const select = (i: number) => { sel = i; ring.hidden = card.hidden = false; fill(); void load().then(fill); c.redraw() }
  const clear = () => { if (sel < 0) return; sel = -1; ring.hidden = card.hidden = true; c.redraw() }
  x.addEventListener('click', clear)

  // ---- constellations ----
  let con: Old[1] | null = null, figures: ResolvedFigure[] | null = null, figLoading: Promise<void> | null = null, lines: THREE.LineSegments | null = null, labels: { fig: ResolvedFigure; e: HTMLElement; centre: THREE.Vector3; extent: number }[] = [], conOn = false
  const loadFigures = () => (figLoading ??= (async () => {
    const [, cm] = await oldMods(); con = cm
    const file = cm.readFigureFile(await fetch(`${D}constellations.json`).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status))))))
    const hips = details ? details.hip : cm.readHipPrefix(await fetch(`${D}hipparcos-details.bin`, { headers: { Range: `bytes=0-${32 + 3 * file.stars - 1}` } }).then((r) => r.arrayBuffer()), file.stars)
    const byHip = new Map<number, number>(); for (let i = 0; i < Math.min(hips.length, cap); i++) byHip.set(hips[i], i)
    figures = cm.resolveFigures(file, byHip)
    const v: number[] = []
    for (const f of figures) for (let k = 0; k < f.segments.length; k++) { const s = f.segments[k]; if (s < cap) v.push(pos[s * 3], pos[s * 3 + 1], pos[s * 3 + 2]) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3))
    lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x8fb4e8, transparent: true, opacity: 0.55, depthTest: false, depthWrite: false })); lines.frustumCulled = false; lines.renderOrder = 5; lines.visible = conOn; c.scene.add(lines)
    labels = figures.filter((f) => f.stars.length).map((f) => {
      const dirs = f.stars.map((s): [number, number, number] => [pos[s * 3] / R, pos[s * 3 + 1] / R, pos[s * 3 + 2] / R]), fc = cm.figureCentre(dirs), e = el('div', 'sp2-conlabel', f.name); e.hidden = true; host.append(e)
      return { fig: f, e, centre: new THREE.Vector3(...fc.centre), extent: fc.extentDeg }
    })
    c.redraw()
  })().catch(() => { figLoading = null }))
  conBtn.addEventListener('click', () => { conOn = !conOn; conBtn.setAttribute('aria-pressed', String(conOn)); if (lines) lines.visible = conOn; void loadFigures().then(() => { if (lines) lines.visible = conOn; c.redraw() }); c.redraw() })

  // ---- find a star ----
  const aimAt = (i: number) => {
    const d = new THREE.Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]).normalize(), p = c.pose?.()
    if (!p || !c.fly) return
    const dx = p.pos[0] - p.target[0], dy = p.pos[1] - p.target[1], dz = p.pos[2] - p.target[2]
    c.fly({ target: p.target, dist: Math.max(1e-9, Math.hypot(dx, dy, dz)), az: Math.atan2(-d.z, -d.x), el: Math.asin(Math.max(-1, Math.min(1, -d.y))) })
  }
  const goTo = (m: StarMatch) => { const i = hipIdx?.get(m.hip) ?? -1; if (i < 0 || i >= cap) return; findBox.hidden = true; findBtn.setAttribute('aria-expanded', 'false'); aimAt(i); select(i) }
  const showMatches = () => {
    const q = input.value.trim()
    const sd = old?.[0]
    const ms: StarMatch[] = !names || !hipIdx || !sd ? [] : q ? sd.searchStars(q, names, (h) => (hipIdx?.get(h) ?? -1) >= 0 && (hipIdx?.get(h) ?? 0) < cap) : sd.SUGGESTED_STARS.flatMap((n) => sd.searchStars(n, names!, (h) => (hipIdx?.get(h) ?? -1) >= 0, 1))
    list.replaceChildren(...ms.map((m) => { const li = document.createElement('li'), b = el('button', 'sp2-skymatch', `${m.name} · ${m.designation || 'HIP ' + m.hip}`); b.type = 'button'; b.addEventListener('click', () => goTo(m)); li.append(b); return li }))
  }
  findBtn.addEventListener('click', () => { findBox.hidden = !findBox.hidden; findBtn.setAttribute('aria-expanded', String(!findBox.hidden)); if (!findBox.hidden) { void load().then(showMatches); input.focus() } })
  input.addEventListener('input', () => { void load().then(showMatches) })
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') (list.querySelector('button') as HTMLButtonElement | null)?.click(); if (e.key === 'Escape') findBtn.click() })

  // ---- per frame: the ring, the figure names ----
  const v3 = new THREE.Vector3()
  const toPx = (dir: THREE.Vector3, w: number, h: number) => { v3.copy(dir).applyQuaternion(c.bcam.quaternion.clone().invert()); if (v3.z >= 0) return null; v3.copy(dir).project(c.bcam); return [(v3.x * 0.5 + 0.5) * w, (-v3.y * 0.5 + 0.5) * h] as const }
  const frame = () => {
    const s = c.renderer.getSize(new THREE.Vector2()), w = s.x, h = s.y
    if (sel >= 0) { const p = toPx(new THREE.Vector3(pos[sel * 3], pos[sel * 3 + 1], pos[sel * 3 + 2]).normalize(), w, h); ring.hidden = !p; if (p) ring.style.transform = `translate(${p[0].toFixed(1)}px, ${p[1].toFixed(1)}px)` }
    if (conOn) for (const l of labels) { const p = con?.labelAllowedAtFov(l.extent, c.bcam.fov) ? toPx(l.centre, w, h) : null; l.e.hidden = !p || p[0] < 0 || p[1] < 52 || p[0] > w || p[1] > h; if (p && !l.e.hidden) l.e.style.transform = `translate(${p[0].toFixed(0)}px, ${p[1].toFixed(0)}px)` }
    else for (const l of labels) l.e.hidden = true
  }
  /** A click or tap at (x, y) css px: the nearest star under it is selected (true), or the selection is dropped (false). */
  const tap = (px: number, py: number, type: string) => {
    const s = c.renderer.getSize(new THREE.Vector2()), cam = c.bcam
    const ray = new THREE.Vector3((px / s.x) * 2 - 1, -((py / s.y) * 2 - 1), 0.5).unproject(cam).normalize()
    const lim = STAR_LOOK_DEFAULT.limitOffset * wideLimitWeight(cam.fov)
    const r = pickStarScored(pos, cat.mag, cap, [ray.x, ray.y, ray.z], cam.fov, s.y, type === 'mouse' ? STAR_PICK_PX.mouse : PICK_TOUCH, R, 12, lim)
    if (r.index >= 0) { select(r.index); return true }
    clear(); return false
  }
  // The Earth view: the engine's box takes the clicks, so a click there that is not on a satellite (earthsat.ts marks one with box.dataset.pick) and is not a drag is offered to the stars; a satellite's selection drops the star's.
  let d0: [number, number] | null = null
  const onDown = (e: PointerEvent) => { d0 = [e.clientX, e.clientY] }
  const onUp = (e: PointerEvent) => {
    const box = (e.target as Element | null)?.closest?.('.sp2-engine') as HTMLElement | null
    if (!box || !d0 || box.dataset.pick || Math.hypot(e.clientX - d0[0], e.clientY - d0[1]) > 8) return
    const r = c.renderer.domElement.getBoundingClientRect(); tap(e.clientX - r.left, e.clientY - r.top, e.pointerType)
  }
  const onSat = () => clear()
  host.addEventListener('pointerdown', onDown); host.addEventListener('pointerup', onUp); host.addEventListener('sp2-satselect', onSat)
  return {
    tap, frame, clear, select, goTo: (i: number) => { aimAt(i); select(i) }, load, loadFigures,
    get selected() { return sel },
    dispose() { host.removeEventListener('pointerdown', onDown); host.removeEventListener('pointerup', onUp); host.removeEventListener('sp2-satselect', onSat); bar.remove(); ring.remove(); card.remove(); for (const l of labels) l.e.remove(); lines?.geometry.dispose() },
    /** DEV (the gate): what the tools know now */
    state: () => ({ sel, details: !!details, names: !!names, figures: figures?.length ?? 0, conOn, ringHidden: ring.hidden, cardHidden: card.hidden }),
  }
}
