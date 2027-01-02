// C1 (S2, S3): the Earth view's satellites, in v2's own look. A click on a satellite dot (the engine's own pick, which already tells a click from a drag) selects it: a card (name, NORAD id, altitude, speed, period, inclination, type,
// and the sub-satellite point), the satellite's orbit for one period and a straight line from it to the Earth's centre with a marker where that line meets the surface, drawn on a canvas over the engine. "View from here" puts the
// camera at the satellite looking Down, Forward or Out (with Back), the clock running; it uses the engine's own Earth texture and sends no request (no pov mode, so none of the old tool's streamed imagery). A lazy chunk, loaded
// by the craft layer once the Earth engine exists. A click that is not on a satellite is offered to the sky's star picking.
import { degreesLat, degreesLong, eciToGeodetic, gstime, propagate, twoline2satrec } from 'satellite.js'
import type { CatalogObject } from '../globe/types'
import type { GlobeEngine } from '../globe/engine'
import { LEVEL_KM, minFovForImagery } from '../globe/gibs'
import { POV_FOV_MIN } from '../globe/pov'
import { createTiles, setToday, stats as imgStats } from './earthimg'
import { PICK_PX, pickSatellite } from './vfhpick'
import { priority, ringShows, ringSize } from './vfhbody'
import { STEPS, drawn, orbitDue, spreadGap, surfacePoint, visibleRuns } from './vfhline'
import { DEBOUNCE_MS, dayOf, imageryLabel } from './imgday' // (a static import: a chunk of its own would add one entry to the main and the page chunks' preload lists, 28 bytes each, past their budgets)

const R = 6378.135 // the WGS72 Earth radius (km), as SGP4 uses
const FOV = 40 // the Earth engine's vertical field of view in v2 (earthhandoff's E3 gate measures it against v2's own 40)
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text?: string) => { const e = document.createElement(tag); e.className = cls; if (text !== undefined) e.textContent = text; return e }
type V3 = [number, number, number]
const FOV_MAX = 90, FOV_DEF = 60 // U6: the zoom of View from here, the vertical field of view in degrees; C2f 3: the narrowest follows the satellite's height and the imagery (the old tool's own law, minFovForImagery, one image pixel at most 2 screen pixels, never under 1 degree)
const rot = (v: V3, k: V3, a: number): V3 => { const c = Math.cos(a), n = Math.sin(a), d = k[0] * v[0] + k[1] * v[1] + k[2] * v[2], x: V3 = [k[1] * v[2] - k[2] * v[1], k[2] * v[0] - k[0] * v[2], k[0] * v[1] - k[1] * v[0]]; return [v[0] * c + x[0] * n + k[0] * d * (1 - c), v[1] * c + x[1] * n + k[1] * d * (1 - c), v[2] * c + x[2] * n + k[2] * d * (1 - c)] } // Rodrigues
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a: V3) => Math.hypot(a[0], a[1], a[2])
const nrm = (a: V3): V3 => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l] }, cr = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
/** an inertial position or velocity (TEME, km) in the engine's scene axes (Earth radii: x, z, -y) */
const scene = (p: { x: number; y: number; z: number }, k = 1 / R): V3 => [p.x * k, p.z * k, -p.y * k]
const PRESETS = [['down', 'Down', 'at Earth'], ['forward', 'Ahead', 'along orbit'], ['outward', 'Out', 'to space']] as const
type Preset = (typeof PRESETS)[number][0]

/** Attach the satellite tools to an Earth engine in `box` (v2's engine box, a child of the page host); `objects()` is the catalogue the engine was given. Returns what the engine's pick callback should call. */
export function attach(engine: GlobeEngine, box: HTMLElement, objects: () => CatalogObject[]) {
  const host = box.parentElement!
  const card = el('div', 'sp2-scard sp2-satcard'), head = el('div', 'sp2-scard-head'), title = el('h3', 'sp2-scard-title'), x = el('button', 'sp2-scard-x', 'Deselect'), rows = el('dl', 'sp2-scard-rows'), acts = el('div', 'sp2-satacts')
  const eye = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="2"/></svg>'
  const viewBtn = el('button', 'sp2-satview', ''), hint = el('p', 'sp2-sathint', 'See Earth and the sky from this satellite.'), vw = el('div', 'sp2-satvw'), presets = el('div', 'sp2-satpresets'), back = el('button', 'sp2-satexit', '')
  viewBtn.innerHTML = `${eye}<span>View from here</span>`; back.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M19 12H5m6-6-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2"/></svg><span>Exit view from here</span>'
  const vname = el('p', 'sp2-satvname'), vline = el('p', 'sp2-satvline'), dhint = el('p', 'sp2-sathint sp2-satdhint', 'Look Ahead or Out to pick satellites')
  x.type = viewBtn.type = back.type = 'button'; card.hidden = true; vw.hidden = true; card.setAttribute('role', 'region'); card.setAttribute('aria-label', 'Satellite details')
  presets.setAttribute('role', 'group'); presets.setAttribute('aria-label', 'Look')
  const pbtn = PRESETS.map(([k, label, sub]) => { const b = el('button', 'sp2-look', ''); b.type = 'button'; b.dataset.preset = k; b.innerHTML = `<b>${label}</b><small>${sub}</small>`; b.addEventListener('click', () => { preset = k; yaw = pitch = 0; sync(); note({ text: `Looking ${lookName()}`, look: lookName() }) }); presets.append(b); return b })
  const lookEl = el('p', 'sp2-satlook', 'Look'); vw.append(el('p', 'sp2-satvfrom', 'You are viewing from'), vname, lookEl, presets, vline, dhint, back)
  head.append(title, x); acts.append(viewBtn, hint); card.append(head, acts, vw, rows); host.append(card)
  const cv = el('canvas', 'sp2-satcv'); cv.setAttribute('aria-hidden', 'true'); host.append(cv)
  // ---- C2g 5: the Moon in View from here (a true disc under the engine, drawn by the Earth pass): a click on it or on its name opens this card and selects no star. mount.ts sends the Moon's place, size, distance and lit fraction (`sp2-moon`) ----
  type Mn = { x?: number; y?: number; r: number; d: number; k: number; a: number; hid: boolean }
  const mc = el('div', 'sp2-scard sp2-mooncard'), mh = el('div', 'sp2-scard-head'), mx = el('button', 'sp2-scard-x', 'Deselect'), mrows = el('dl', 'sp2-scard-rows')
  let moon: Mn | null = null, moonSel = false, tap0: [number, number] | null = null
  mx.type = 'button'; mc.hidden = true; mc.setAttribute('role', 'region'); mc.setAttribute('aria-label', 'Moon details'); mh.append(el('h3', 'sp2-scard-title', 'Moon'), mx); mc.append(mh, mrows); host.append(mc)
  const moonRows = () => { if (moon) mrows.replaceChildren(...[['Distance from satellite', `${Math.round(moon.d).toLocaleString('en-US')} km`], ['Lit fraction', `${Math.round(moon.k * 100)}%`], ['Apparent size', `${moon.a.toFixed(2)}\u00b0`]].flatMap(([l, v]) => [el('dt', 'sp2-scard-l', l), el('dd', 'sp2-scard-v', v)])) }
  const deselectMoon = () => { if (!moonSel) return; moonSel = false; mc.hidden = true; host.dispatchEvent(new CustomEvent('sp2-cardclose', { detail: { id: 'moon' } })) }
  const selectMoon = () => { deselectPick(); host.querySelector<HTMLElement>('.sp2-scard:not(.sp2-satcard):not(.sp2-mooncard):not([hidden]) .sp2-scard-x')?.click(); moonSel = true; moonRows(); mc.hidden = false; host.dispatchEvent(new CustomEvent('sp2-cardopen', { detail: { id: 'moon', close: deselectMoon, opener: null } })); note({ text: 'Selected the Moon' }) }
  const moonHit = (e: PointerEvent) => { if (!moon || moon.hid || moon.x === undefined || moon.y === undefined) return false; const hr = host.getBoundingClientRect(), lab = [...host.querySelectorAll<HTMLElement>('.sp2-pname:not([hidden])')].find((t) => t.textContent === 'Moon'), lr = lab?.getBoundingClientRect(); return Math.hypot(e.clientX - hr.left - moon.x, e.clientY - hr.top - moon.y) <= Math.max(moon.r + 3, 12) || (!!lr && e.clientX >= lr.left - 3 && e.clientX <= lr.right + 3 && e.clientY >= lr.top - 3 && e.clientY <= lr.bottom + 3) }
  host.addEventListener('sp2-moon', (e) => { moon = (e as CustomEvent<Mn>).detail; if (moonSel) moonRows() })
  mx.addEventListener('click', deselectMoon)
  // ---- U6: look around (drag), zoom (wheel, pinch, buttons), reset (double-click) ----
  const zoomBox = el('div', 'sp2-zoom'), zOut = el('button', 'sp2-zbtn', '\u2212'), zIn = el('button', 'sp2-zbtn', '+'), zRead = el('span', 'sp2-zread'), hintEl = el('p', 'sp2-viewhint', 'Drag to look around \u00b7 Scroll to zoom \u00b7 Double-click to reset')
  zOut.type = zIn.type = 'button'; zOut.setAttribute('aria-label', 'Zoom out'); zIn.setAttribute('aria-label', 'Zoom in'); zRead.setAttribute('aria-live', 'off'); zoomBox.append(zOut, zRead, zIn); zoomBox.hidden = hintEl.hidden = true; host.append(zoomBox, hintEl)
  let yaw = 0, pitch = 0, fov = FOV_DEF, fovMin = 20, base: [V3, V3] | null = null
  // B5: Find a star in View from here turns the look to the star (its J2000 direction -> the engine's axes -> yaw and pitch against the Look's own frame)
  // B3: outside View from here a star selection replaces the satellite card (and its orbit and nadir line); inside the view both show
  host.addEventListener('sp2-cardopen', (e) => { const id = (e as CustomEvent<{ id: string }>).detail.id; if (id === 'star') { deselectMoon(); deselectPick(); host.dispatchEvent(new CustomEvent('sp2-navclose')) } if (id === 'star' && mode !== 'view' && sel >= 0) deselect() })
  let quiet = false // C3b2 1: Fly to here (it keeps the star selected) leaves View from here without the `satview` close that clears the star
  host.addEventListener('sp2-nav', (e) => { quiet = (e as CustomEvent<{ keep?: string }>).detail?.keep === 'star'; deselect(); quiet = false }) // C2h 3: any navigation clears the satellite too
  host.addEventListener('sp2-refocus', () => deselect()) // C2c 4: a change of focus clears the satellite, its lines and View from here
  host.addEventListener('sp2-aim', (e) => { if (mode !== 'view' || !base) return; const q = (e as CustomEvent<V3>).detail, t: V3 = nrm([q[0], q[2], -q[1]]), r0 = nrm(cr(base[0], base[1])); yaw = Math.atan2(dot(t, r0), dot(t, base[0])); pitch = Math.asin(Math.max(-1, Math.min(1, dot(t, base[1])))) })
  // ---- U7, U8: Today's clouds (a lazy chunk: GIBS's daily mosaic as the Earth's day map). On by default in View from here, off by default in the Earth view (the old tool's Globe mode has no cloud layer). ----
  const cloudBtn = el('button', 'btn btn-secondary sp2-clouds'), imgNote = el('p', 'sp2-imgnote'); cloudBtn.type = 'button'; imgNote.setAttribute('role', 'status'); imgNote.setAttribute('aria-live', 'polite'); imgNote.hidden = true; ;(host.querySelector('.sp2-clockrow') ?? host).append(imgNote); // (C3d: in the clock row, a line of its own: the row is one box and everything above it moves with its height) host.querySelector('.sp2-bar')?.append(cloudBtn)
  const cloudsOn = { view: true, globe: true } // C3i 3: the Earth view shows today's clouds too (it was off, and the control that turned it on had been lost since C3d: the line that appended the button sits inside a comment)
  let imgFailed = false, imgSeq = 0, ct = 0, dayT = 0 // ct: the clock's time (the engine sets it; 0: real now): the imagery day is its UTC day
  const clockDate = () => new Date(ct || Date.now()), credit = (d: string | null | undefined) => imageryLabel(d ?? '', dayOf(clockDate().getTime()))
  const tilesApi = createTiles(engine)
  const clouds = () => (mode === 'view' ? cloudsOn.view : cloudsOn.globe)
  // The Earth view keeps the coarse world mosaic (its own switch, off by default); View from here streams tiles (its own switch, on by default) over whatever map the Earth has.
  const applyClouds = () => {
    const on = clouds(); cloudBtn.textContent = `Today's clouds: ${on ? 'on' : 'off'}`; cloudBtn.setAttribute('aria-pressed', String(on))
    const my = ++imgSeq
    tilesApi.set(mode === 'view' && cloudsOn.view)
    if (mode === 'view') { noteTick(); void setToday(engine, clockDate(), cloudsOn.globe).catch(() => {}); return }
    if (!cloudsOn.globe) { imgNote.hidden = true; void setToday(engine, clockDate(), false).catch(() => {}); return }
    if (imgFailed) return
    imgNote.hidden = false; imgNote.textContent = "Loading today's imagery"
    void setToday(engine, clockDate(), true).then((d) => { if (my === imgSeq) imgNote.textContent = credit(d) }).catch(() => { imgFailed = true; imgNote.hidden = false; imgNote.textContent = "Couldn't load today's imagery; showing the standard map"; void setToday(engine, clockDate(), false).catch(() => {}) })
  }
  // C3d C: the clock moved to another UTC day (the engine says so): the Earth view's mosaic loads that day once things have settled (the old picture stays until it is in; a failure keeps it)
  host.addEventListener('sp2-clockday', (e) => { ct = (e as CustomEvent<number>).detail; clearTimeout(dayT); dayT = window.setTimeout(() => { if (mode === 'view' || !cloudsOn.globe || imgFailed) return; const my = ++imgSeq; void setToday(engine, clockDate(), true).then((d) => { if (my === imgSeq) imgNote.textContent = credit(d) }).catch(() => { if (my === imgSeq) imgNote.textContent = credit(imgStats().day) }) }, DEBOUNCE_MS) })
  /** View from here: the note follows the tile layer (loading, credit with the day, or the failure) */
  const noteTick = () => {
    if (mode !== 'view' || !tilesApi.isOn()) return
    const st = tilesApi.status(); if (preset === 'outward' && st.state !== 'offline' && st.drawn === 0) { imgNote.hidden = true; return } // C2g 7: looking Out no Earth tile is wanted, so the loading line has nothing to wait for
    const want = st.state === 'offline' ? "Couldn't load today's imagery; showing the standard map" : st.drawn > 0 ? credit(st.date) : "Loading today's imagery"
    if (imgNote.hidden || imgNote.textContent !== want) { imgNote.hidden = false; imgNote.textContent = want }
  }
  cloudBtn.addEventListener('click', () => { if (mode === 'view') cloudsOn.view = !cloudsOn.view; else cloudsOn.globe = !cloudsOn.globe; imgFailed = false; applyClouds(); if (mode === 'view' && !cloudsOn.view) imgNote.hidden = true })
  cloudBtn.hidden = true; cloudBtn.textContent = "Today's clouds: off"; cloudBtn.setAttribute('aria-pressed', 'false')
  const eng = () => engine as unknown as { camera: { fov: number; updateProjectionMatrix(): void } }
  const setFov = (f: number) => { fov = Math.max(fovMin, Math.min(FOV_MAX, f)); zRead.textContent = `Zoom ${fov < 10 ? fov.toFixed(1) : Math.round(fov)}\u00b0`; zOut.disabled = fov >= FOV_MAX; zIn.disabled = fov <= fovMin * 1.0001 }
  zOut.addEventListener('click', () => setFov(fov * 1.25)); zIn.addEventListener('click', () => setFov(fov / 1.25)); setFov(FOV_DEF)
  const g = cv.getContext('2d')!

  let sel = -1, rec: ReturnType<typeof twoline2satrec> | null = null, obj: CatalogObject | null = null, mode: 'globe' | 'view' = 'globe', preset: Preset = 'down', saved: { pose: ReturnType<GlobeEngine['getCameraPose']>; clock: ReturnType<GlobeEngine['getClock']>; touched: boolean } | null = null
  let raf = 0, last = 0, dev: { sat: [number, number] | null; centre: [number, number] | null; marker: [number, number] | null; orbit: ([number, number] | null)[]; orbitR: [number, number]; width: number; height: number } | null = null, centreOffset: V3 = [0, 0, 0] // (the offset is a DEV control: a line to the wrong centre)
  const E = () => engine
  let cloudsStarted = false // C3i 3: the first time the engine is on screen the Earth view's imagery is asked for (once; a later day follows the clock)
  const cloudTimer = setInterval(() => { cloudBtn.hidden = !shown(); if (!cloudsStarted && shown()) { cloudsStarted = true; applyClouds() } }, 300)
  // B1, B2: the engine's frame starts with applyFovCap(), which put the camera back to its own 40 degrees every frame, so the Earth never followed the zoom (only v2's stars did). In View from here the cap gives way to ours.
  const cap0 = (engine as unknown as { applyFovCap(): void }).applyFovCap.bind(engine); (engine as unknown as { applyFovCap(): void }).applyFovCap = () => { if (mode === 'view') { const c = eng().camera; if (c.fov !== fov) { c.fov = fov; c.updateProjectionMatrix() } } else cap0() }
  const inView = (e: Event) => mode === 'view' && (e.target as Element | null)?.tagName === 'CANVAS'
  const shown = () => box.style.visibility !== 'hidden'
  const lookName = () => (preset === 'down' ? 'down' : preset === 'forward' ? 'ahead' : 'out')
  const note = (d: { text?: string; sat?: string | null; look?: string | null }) => host.dispatchEvent(new CustomEvent('sp2-note', { detail: d }))
  const sync = () => { host.classList.toggle('sp2-vfh', mode === 'view'); zoomBox.hidden = hintEl.hidden = mode !== 'view'; acts.hidden = mode === 'view'; vw.hidden = mode !== 'view'; for (const b of pbtn) b.setAttribute('aria-pressed', String(b.dataset.preset === preset)) }
  const stateOf = (r: typeof rec, t: number) => { const d = new Date(t), pv = r ? propagate(r, d) : null; if (!pv || typeof pv.position === 'boolean' || typeof pv.velocity === 'boolean') return null; const geo = eciToGeodetic(pv.position, gstime(d)); return { P: scene(pv.position), V: scene(pv.velocity, 1 / R), pos: pv.position, vel: pv.velocity, lat: degreesLat(geo.latitude), lon: degreesLong(geo.longitude), alt: geo.height } }
  const state = (t: number) => stateOf(rec, t)
  const fmtLL = (lat: number, lon: number) => `${Math.abs(lat).toFixed(2)}° ${lat >= 0 ? 'N' : 'S'}, ${Math.abs(lon).toFixed(2)}° ${lon >= 0 ? 'E' : 'W'}`

  const factList = (o: CatalogObject, r: NonNullable<typeof rec>, s: NonNullable<ReturnType<typeof stateOf>>): [string, string][] => {
    const periodMin = (2 * Math.PI) / r.no, incl = (r.inclo * 180) / Math.PI, speed = Math.hypot(s.vel.x, s.vel.y, s.vel.z)
    const type = `${o.object_type ?? 'unknown'}${o.active_payload ? ', active payload' : ''}`
    const list: [string, string][] = [['Altitude', `${s.alt.toFixed(0)} km`], ['Speed', `${speed.toFixed(2)} km/s`], ['Period', `${periodMin.toFixed(1)} min`], ['Inclination', `${incl.toFixed(2)}°`], ['Under the satellite', fmtLL(s.lat, s.lon)], ['Type', type]]
    if (o.satcat_owner?.name) list.push(['Owner', o.satcat_owner.name])
    list.push(['NORAD ID', String(o.norad_id)])
    return list
  }
  const fill = () => {
    if (!obj || !rec) return
    const s = state(E().simTimeMs()); if (!s) return
    title.textContent = vname.textContent = obj.name
    vline.textContent = `Altitude ${s.alt.toFixed(0)} km. Under the satellite: ${fmtLL(s.lat, s.lon)}.`
    rows.replaceChildren(...factList(obj, rec, s).flatMap(([l, v]) => [el('dt', 'sp2-scard-l', l), el('dd', 'sp2-scard-v', v)]))
  }
  // ---- C3i 5: another satellite picked from View from here: its card (the right-hand slot), a ring at its dot, and View from here on it hops the viewpoint (no leaving the view) ----
  const pcard = el('div', 'sp2-scard sp2-satcard sp2-pickcard'), phead = el('div', 'sp2-scard-head'), ptitle = el('h3', 'sp2-scard-title'), px = el('button', 'sp2-scard-x', 'Deselect'), prows = el('dl', 'sp2-scard-rows'), pacts = el('div', 'sp2-satacts'), pview = el('button', 'sp2-satview', ''), phint = el('p', 'sp2-sathint', 'See Earth and the sky from this satellite.'), pring = el('div', 'sp2-sring')
  pview.innerHTML = viewBtn.innerHTML; pview.type = px.type = 'button'; pcard.hidden = pring.hidden = true; pcard.setAttribute('role', 'region'); pcard.setAttribute('aria-label', 'Selected satellite'); pring.setAttribute('role', 'img')
  phead.append(ptitle, px); pacts.append(pview, phint); pcard.append(phead, pacts, prows); const bring = el('div', 'sp2-sring sp2-bring'), hring = el('div', 'sp2-sring sp2-hring'); bring.hidden = hring.hidden = dhint.hidden = true; bring.setAttribute('aria-hidden', 'true'); hring.setAttribute('aria-hidden', 'true')
  host.append(pcard, pring, bring, hring)
  let vsel = -1, vrec: ReturnType<typeof twoline2satrec> | null = null, vobj: CatalogObject | null = null, lastCam: { f: V3; u: V3; pos: V3 } | null = null, orb: { i: number; at: number; P3: (V3 | null)[] } | null = null // (orb: the picked satellite's orbit loop, built around a time and kept until the time has moved a quarter of a sample step)
  const pfill = () => { if (!vobj || !vrec) return; const s = stateOf(vrec, E().simTimeMs()); if (!s) return; ptitle.textContent = vobj.name; pring.setAttribute('aria-label', `${vobj.name}, selected satellite`); prows.replaceChildren(...factList(vobj, vrec, s).flatMap(([l, v]) => [el('dt', 'sp2-scard-l', l), el('dd', 'sp2-scard-v', v)])) }
  const deselectPick = () => { if (vsel < 0) return; vsel = -1; orb = null; vobj = null; vrec = null; pcard.hidden = pring.hidden = true; host.dispatchEvent(new CustomEvent('sp2-cardclose', { detail: { id: 'vpick' } })) }
  const selectPick = (i: number) => {
    const o = objects()[i]; if (!o || i === sel) return
    host.dispatchEvent(new CustomEvent('sp2-navclose'))
    const r = twoline2satrec(o.tle_line1, o.tle_line2); if (r.error) return
    deselectMoon(); vsel = i; vobj = o; vrec = r; pfill(); pcard.hidden = false
    host.dispatchEvent(new CustomEvent('sp2-cardopen', { detail: { id: 'vpick', close: deselectPick, opener: null } })); note({ text: `Selected ${o.name}` }); loop()
  }
  /** View from here on the selected satellite: the viewpoint moves to it; the clock, the look preset and the zoom stay */
  const hop = () => { if (vsel < 0 || !vobj || !vrec) return; const i = vsel, o = vobj, r = vrec; deselectPick(); sel = i; obj = o; rec = r; yaw = pitch = 0; fill(); note({ text: `Viewing from ${o.name}, looking ${lookName()}`, sat: o.name, look: lookName() }); loop() }
  px.addEventListener('click', deselectPick); pview.addEventListener('click', hop)
  let lastProj: ((x: number, y: number, z: number) => [number, number] | null) | null = null, hov: [number, number] | null = null, hovDirty = false, hovT = 0, hoverPos: [number, number] | null = null, hintT = 0, selBody: string | null = null
  host.addEventListener('sp2-navopen', (e) => { selBody = (e as CustomEvent<string | null>).detail }) // C3k: the open planet or Sun panel (topnav.ts) is the selected body
  /** the satellite under a click in View from here (within PICK_PX of its dot; not one behind the Earth, not the viewing one) */
  const satAt = (cx: number, cy: number, touch: boolean): number | null => {
    const en = engine as unknown as { positions: Float32Array; rgba: ArrayLike<number>; satrecs: unknown[] }, cam = eng().camera as unknown as { updateMatrixWorld(): void; projectionMatrix: { elements: number[] }; matrixWorldInverse: { elements: number[] }; position: { x: number; y: number; z: number } }
    cam.updateMatrixWorld(); const br = box.getBoundingClientRect(), P = cam.projectionMatrix.elements, M = cam.matrixWorldInverse.elements, m = new Array<number>(16).fill(0)
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) for (let k = 0; k < 4; k++) m[c * 4 + r] += P[k * 4 + r] * M[c * 4 + k]
    const project = (x: number, y: number, z: number): [number, number] | null => { const w = m[3] * x + m[7] * y + m[11] * z + m[15]; if (w <= 0) return null; return [((m[0] * x + m[4] * y + m[8] * z + m[12]) / w + 1) * 0.5 * br.width, (1 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w) * 0.5 * br.height] }
    lastProj = project
    return pickSatellite(en.positions, (i) => en.rgba[i * 4 + 3] > 0 && en.satrecs[i] !== null, project, [cam.position.x, cam.position.y, cam.position.z], cx - br.left, cy - br.top, touch ? PICK_PX.touch : PICK_PX.mouse, sel, true)
  }
  /** C3j 2: the planet or the Sun under a tap in View from here (backdrop.ts answers in the event's detail) */
  type BodyPos = { x: number; y: number; r: number; behind: boolean }
  let lastBodyPos: BodyPos | null = null
  const bodyAt = (cx: number, cy: number, touch: boolean): string | null => { const br = box.getBoundingClientRect(), d = { x: cx - br.left, y: cy - br.top, touch, name: null as string | null, pos: null as BodyPos | null }; host.dispatchEvent(new CustomEvent('sp2-vfhbody', { detail: d })); lastBodyPos = d.name ? d.pos : null; return d.name }
  /** C3k: where a named body is on screen (css px of the box), for the ring on the selected planet or the Sun */
  const bodyAtName = (name: string): BodyPos | null => { const d = { x: -1e6, y: -1e6, touch: false, name: null as string | null, at: name, pos: null as BodyPos | null }; host.dispatchEvent(new CustomEvent('sp2-vfhbody', { detail: d })); return d.pos }
  /** C3k: a satellite's dot on screen (css px of the box), from the projection the last pick used */
  const satXY = (k: number): [number, number] | null => { const en = engine as unknown as { positions: Float32Array }; return lastProj ? lastProj(en.positions[k * 3], en.positions[k * 3 + 1], en.positions[k * 3 + 2]) : null }
  /** C3k: whether any satellite can be picked on screen now (in the box, not behind the Earth, not hidden, not the viewing one) */
  const anySat = (): boolean => {
    satAt(-1e6, -1e6, false); if (!lastProj) return true
    const en = engine as unknown as { positions: Float32Array; rgba: ArrayLike<number>; satrecs: unknown[] }, br = box.getBoundingClientRect(), n = Math.floor(en.positions.length / 3)
    for (let i = 0; i < n; i++) {
      if (i === sel || !(en.rgba[i * 4 + 3] > 0) || en.satrecs[i] === null) continue
      const x = en.positions[i * 3], y = en.positions[i * 3 + 1], z = en.positions[i * 3 + 2]; if (x === 0 && y === 0 && z === 0) continue
      const s = lastProj(x, y, z); if (!s || s[0] < 0 || s[1] < 0 || s[0] > br.width || s[1] > br.height) continue
      return true
    }
    return false
  }
  /** the body's own panel (the one the solar-system chips open, with its Navigate here) opens in the right-hand slot (topnav.ts); a picked satellite, a star and the Moon card give way */
  const selectBody = (name: string) => { deselectPick(); deselectMoon(); host.dispatchEvent(new CustomEvent('sp2-bodysel', { detail: name })); host.dispatchEvent(new CustomEvent('sp2-navselect', { detail: name })); note({ text: `Selected ${name}` }) }
  const stop = () => { cancelAnimationFrame(raf); raf = 0; g.clearRect(0, 0, cv.width, cv.height); dev = null }
  const deselect = () => { deselectPick(); if (sel < 0) return; if (mode === 'view') exitView(); sel = -1; obj = null; rec = null; card.hidden = true; stop(); host.dispatchEvent(new CustomEvent('sp2-cardclose', { detail: { id: 'sat' } })); note({ text: 'Deselected', sat: null }); if (import.meta.env.DEV) (window as unknown as { __earthsat: unknown }).__earthsat = state_() }
  const select = (i: number) => {
    const o = objects()[i]; if (!o) return
    sel = i; obj = o; rec = twoline2satrec(o.tle_line1, o.tle_line2); if (rec.error) { deselect(); return }
    card.hidden = false; mode = 'globe'; preset = 'down'; sync(); fill(); loop() // (a new satellite is Down too)
    host.dispatchEvent(new CustomEvent('sp2-cardopen', { detail: { id: 'sat', close: deselect, opener: null } })); note({ text: `Selected ${o.name}`, sat: o.name, look: null })
  }
  const enterView = () => {
    const e = E(); saved = { pose: e.getCameraPose(), clock: e.getClock(), touched: e.getClock().kind === 'scrub' }; mode = 'view'; preset = 'down'; yaw = pitch = 0; setFov(FOV_DEF); applyClouds() // C2c 5: View from here always opens looking Down
    const c0 = e.getClock(); e.setClock({ kind: 'scrub', speed: c0.kind === 'scrub' ? c0.speed : 1, anchorSimMs: e.simTimeMs(), anchorRealMs: Date.now() }, true) // the clock runs from here (C3i 1: at the page clock's speed: a paused clock stays paused, 10x stays 10x; the engine's own clock only when the page clock was never touched)
    sync(); loop()
    host.dispatchEvent(new CustomEvent('sp2-cardopen', { detail: { id: 'satview', close: () => { exitView(); loop() }, opener: viewBtn } })); note({ text: `Viewing from ${obj?.name}, looking ${lookName()}`, look: lookName() }); back.focus()
  }
  const exitView = () => { const e = E(); mode = 'globe'; deselectMoon(); deselectPick(); if (saved) { e.setCameraPose(saved.pose.position, saved.pose.up, saved.pose.target); if (!saved.touched) e.setClock(saved.clock, true); saved = null } sync(); applyClouds(); if (!quiet) host.dispatchEvent(new CustomEvent('sp2-cardclose', { detail: { id: 'satview' } })); note({ text: 'Exited view from here', look: null }); viewBtn.focus(); eng().camera.fov = FOV; eng().camera.updateProjectionMatrix(); host.dispatchEvent(new CustomEvent('sp2-viewcam', { detail: null })) } // (C3i 1: a clock the page has touched (a scrub clock) keeps running as the page set it: Pause, Play and the rate pressed in View from here stay)
  host.addEventListener('click', (e) => { if (mode === 'view' && (e.target as Element | null)?.closest?.('.sp2-moons')) { exitView(); loop() } }, true) // C3b 1: Show moons in View from here first leaves it (as Exit view from here does), the satellite stays selected; the page's own handler then flies out as in the Earth view
  x.addEventListener('click', deselect); viewBtn.addEventListener('click', enterView); back.addEventListener('click', () => { exitView(); loop() })
  // Escape: the sky's tools keep the stack of open cards (each announces itself above) and close the newest first

  /** a point in scene axes to css px in the engine's view (null behind the camera) */
  const project = (p: V3, c: { f: V3; r: V3; u: V3; pos: V3 }, w: number, h: number, fv = FOV): [number, number] | null => {
    const v = sub(p, c.pos), zc = dot(v, c.f); if (zc <= 1e-6) return null
    const t = Math.tan((fv * Math.PI) / 360)
    return [(dot(v, c.r) / zc / (t * (w / h)) * 0.5 + 0.5) * w, (-dot(v, c.u) / zc / t * 0.5 + 0.5) * h]
  }
  const hiddenByEarth = (c: V3, p: V3) => { const d = sub(p, c), L = len(d), u: V3 = [d[0] / L, d[1] / L, d[2] / L], b = dot(c, u), disc = b * b - (dot(c, c) - 1); if (disc <= 0) return false; const t = -b - Math.sqrt(disc); return t > 0 && t < L - 1e-4 }
  const frame = () => {
    raf = 0
    if (sel < 0 || !rec) return
    if (!shown()) { cv.style.visibility = 'hidden'; card.hidden = true; pcard.hidden = pring.hidden = true; raf = requestAnimationFrame(frame); return } // the engine is not on screen: keep the selection, show nothing
    card.hidden = false; cv.style.visibility = ''
    const e = E(), t = e.simTimeMs(), s = state(t); if (!s) { raf = requestAnimationFrame(frame); return }
    if (mode === 'view') {
      const Ph = nrm(s.P), Vh = nrm(s.V), pos = s.P
      const dir = preset === 'down' ? ([-Ph[0], -Ph[1], -Ph[2]] as V3) : preset === 'outward' ? Ph : nrm([Vh[0] * Math.cos(0.35) - Ph[0] * Math.sin(0.35), Vh[1] * Math.cos(0.35) - Ph[1] * Math.sin(0.35), Vh[2] * Math.cos(0.35) - Ph[2] * Math.sin(0.35)])
      const up = preset === 'forward' ? Ph : Vh
      const up0 = cr(nrm(cr(dir as V3, up as V3)), dir as V3); base = [dir as V3, up0] // (the Look's own frame: the up vector squared against the forward one)
      let d2 = dir as V3, u2 = up0
      const r2 = nrm(cr(d2, u2)); d2 = rot(d2, u2, -yaw); const r3 = rot(r2, u2, -yaw); d2 = rot(d2, r3, pitch); u2 = rot(u2, r3, pitch) // the look: turn about the up axis, then tip about the new right axis
      e.setCameraPose(pos, u2, [pos[0] + d2[0], pos[1] + d2[1], pos[2] + d2[2]])
      const alt = (len(pos) - 1) * 6378.137, off = tilesApi.status().state === 'offline'; fovMin = off ? POV_FOV_MIN : minFovForImagery(alt, LEVEL_KM(tilesApi.maxLevel()), Math.max(1, box.clientHeight)); if (fov < fovMin) setFov(fov) // (the old tool's limit for this height; offline it keeps the old 15 degrees)
      const cam = eng().camera; if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix() }
      tilesApi.frame(); noteTick()
      lastCam = { f: d2 as V3, u: u2, pos }
      host.dispatchEvent(new CustomEvent('sp2-viewcam', { detail: { f: d2, u: u2, fov, p: pos } })) // the star sky beneath turns with it
    }
    const br = box.getBoundingClientRect(), hr = host.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1)
    const w = br.width, h = br.height
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr) }
    cv.style.left = `${br.left - hr.left}px`; cv.style.top = `${br.top - hr.top}px`; cv.style.width = `${w}px`; cv.style.height = `${h}px`
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h)
    if (mode === 'view' && vsel >= 0 && vrec && lastCam) { // C3i 5: the ring at the selected satellite's dot (hidden behind the Earth or the camera)
      const vs = stateOf(vrec, t), f = lastCam.f, r = nrm(cr(f, lastCam.u)), pp = vs ? project(vs.P, { f, r, u: cr(r, f), pos: lastCam.pos }, w, h, fov) : null, behind = !!vs && hiddenByEarth(lastCam.pos, vs.P)
      pcard.hidden = false; pring.hidden = !pp; if (pp) pring.style.transform = `translate(${(pp[0] + br.left - hr.left).toFixed(1)}px, ${(pp[1] + br.top - hr.top).toFixed(1)}px)`
      // C3j 1: the picked satellite's orbit loop and the line to the Earth's centre, as in the Earth view (the colours and widths are the same), projected with the viewing camera; nothing behind the Earth
      if (vs && drawn(vsel, sel)) { // (C3k: a satellite seen through the Earth is picked too, so its ring, orbit and line are drawn, fainter)
        g.globalAlpha = behind ? 0.6 : 1
        const t0 = import.meta.env.DEV ? performance.now() : 0, cb = { f, r, u: cr(r, f), pos: lastCam.pos }, period = ((2 * Math.PI) / vrec.no) * 60000
        if (!orb || orb.i !== vsel || orbitDue(orb.at, t, period)) { const P3: (V3 | null)[] = []; for (let k = 0; k <= STEPS; k++) { const q = propagate(vrec, new Date(t - period / 2 + (k * period) / STEPS)); P3.push(q && typeof q.position !== 'boolean' ? scene(q.position) : null) } orb = { i: vsel, at: t, P3: spreadGap(P3) } }
        const pts = orb.P3.map((q) => (q ? project(q, cb, w, h, fov) : null)), vis = orb.P3.map((q) => !!q && !hiddenByEarth(lastCam!.pos, q))
        g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = 2; g.strokeStyle = 'rgba(228,247,255,0.9)'; g.beginPath()
        for (const run of visibleRuns(pts, vis)) { g.moveTo(run[0][0], run[0][1]); for (let k = 1; k < run.length; k++) g.lineTo(run[k][0], run[k][1]) }
        g.stroke()
        const sp = project(vs.P, cb, w, h, fov), sf = surfacePoint(vs.P, lastCam.pos), mp = project(sf.point, cb, w, h, fov), cp = project([0, 0, 0], cb, w, h, fov)
        if (sp && mp) { g.strokeStyle = 'rgba(255,210,74,0.95)'; g.lineWidth = 2; g.beginPath(); g.moveTo(sp[0], sp[1]); g.lineTo(mp[0], mp[1]); g.stroke() }
        if (mp && cp) { g.setLineDash([4, 4]); g.lineWidth = 1.5; g.strokeStyle = 'rgba(255,210,74,0.6)'; g.beginPath(); g.moveTo(mp[0], mp[1]); g.lineTo(cp[0], cp[1]); g.stroke(); g.setLineDash([]) }
        if (cp) { g.beginPath(); g.arc(cp[0], cp[1], 2.5, 0, 6.2832); g.fillStyle = 'rgba(255,210,74,0.9)'; g.fill() }
        if (mp && sf.visible) { g.lineWidth = 2; g.strokeStyle = '#ffd24a'; g.beginPath(); g.arc(mp[0], mp[1], 5, 0, 6.2832); g.stroke() }
        g.globalAlpha = 1
        if (import.meta.env.DEV) { const c = ((window as unknown as { __pickCost?: { n: number; sum: number; max: number } }).__pickCost ??= { n: 0, sum: 0, max: 0 }), d = performance.now() - t0; c.n++; c.sum += d; c.max = Math.max(c.max, d); (window as unknown as { __pickDraw: unknown }).__pickDraw = { sp, mp, cp, runs: visibleRuns(pts, vis).length, marker: !!(mp && sf.visible) } }
      }
    } else { pcard.hidden = true; pring.hidden = true }
    // C3k: the ring on the selected planet or the Sun, the hover ring and cursor, and the Look Down hint (View from here only)
    if (mode === 'view' && selBody) { const bp = bodyAtName(selBody); if (bp && ringShows(bp, w, h)) { const dd = ringSize(bp.r); bring.hidden = false; bring.style.width = bring.style.height = `${dd.toFixed(0)}px`; bring.style.margin = `${(-dd / 2).toFixed(1)}px 0 0 ${(-dd / 2).toFixed(1)}px`; bring.style.transform = `translate(${(bp.x + br.left - hr.left).toFixed(1)}px, ${(bp.y + br.top - hr.top).toFixed(1)}px)` } else bring.hidden = true } else bring.hidden = true
    if (mode === 'view' && hov && ptrs.size === 0) {
      if (hovDirty || ++hovT % 12 === 0) { hovDirty = false; const k = satAt(hov[0], hov[1], false); let hp: [number, number] | null = k !== null ? satXY(k) : null; if (!hp) { const nm = bodyAt(hov[0], hov[1], false); if (nm && lastBodyPos) hp = [lastBodyPos.x, lastBodyPos.y] } hoverPos = hp }
      if (hoverPos) { hring.hidden = false; hring.style.transform = `translate(${(hoverPos[0] + br.left - hr.left).toFixed(1)}px, ${(hoverPos[1] + br.top - hr.top).toFixed(1)}px)` } else hring.hidden = true
      box.style.cursor = hoverPos ? 'pointer' : ''
    } else { hring.hidden = true; hoverPos = null; if (box.style.cursor) box.style.cursor = '' }
    if (mode === 'view' && preset === 'down') { if (performance.now() - hintT > 500) { hintT = performance.now(); dhint.hidden = anySat() } } else dhint.hidden = true
    if (mode === 'globe') {
      const pose = e.getCameraPose(), f = nrm(sub(pose.target, pose.position)), r = nrm(cr(f, pose.up)), u = cr(r, f), c = { f, r, u, pos: pose.position as V3 }
      const out: ([number, number] | null)[] = []
      // the orbit: one period (361 points from half a period before to half after, so the loop closes), hidden where the Earth is in the way
      const period = ((2 * Math.PI) / rec.no) * 60000, pts: ([number, number] | null)[] = [], vis: boolean[] = []
      let rMin = Infinity, rMax = 0
      const P3: (V3 | null)[] = []
      for (let k = 0; k <= 360; k++) { const q = propagate(rec, new Date(t - period / 2 + (k * period) / 360)); P3.push(q && typeof q.position !== 'boolean' ? scene(q.position) : null) }
      // the first and last samples are one period apart, so a perturbed orbit (J2 turns the plane) does not meet itself: the gap is shared out between the two ends, nothing at the satellite (the middle sample)
      const a0 = P3[0], a1 = P3[360]
      if (a0 && a1) { const gap = sub(a1, a0); for (let k = 0; k <= 360; k++) { const q = P3[k]; if (!q) continue; const wgt = Math.abs(k - 180) / 180 * (k < 180 ? 0.5 : -0.5); P3[k] = [q[0] + gap[0] * wgt, q[1] + gap[1] * wgt, q[2] + gap[2] * wgt] } }
      for (let k = 0; k <= 360; k++) { const p = P3[k]; if (!p) { pts.push(null); vis.push(false); continue } const rr = len(p); rMin = Math.min(rMin, rr); rMax = Math.max(rMax, rr); pts.push(project(p, c, w, h)); vis.push(!hiddenByEarth(c.pos, p)) }
      g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = 2; g.strokeStyle = 'rgba(228,247,255,0.9)'
      g.beginPath(); let pen = false
      for (let k = 0; k <= 360; k++) { const p = pts[k]; if (p && vis[k]) { if (pen) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); pen = true } else pen = false }
      g.stroke(); out.push(...pts)
      // the line to the centre: solid from the satellite to the surface, thinner and dashed through the planet to the centre; the marker where it meets the surface
      const sp = project(s.P, c, w, h), cp = project(centreOffset, c, w, h), Ph = nrm(s.P), mp = project(Ph, c, w, h), markerVisible = !hiddenByEarth(c.pos, Ph)
      if (sp && cp) {
        g.strokeStyle = 'rgba(255,210,74,0.95)'; g.lineWidth = 2
        if (mp) { g.beginPath(); g.moveTo(sp[0], sp[1]); g.lineTo(mp[0], mp[1]); g.stroke(); g.setLineDash([4, 4]); g.lineWidth = 1.5; g.strokeStyle = 'rgba(255,210,74,0.6)'; g.beginPath(); g.moveTo(mp[0], mp[1]); g.lineTo(cp[0], cp[1]); g.stroke(); g.setLineDash([]) }
        g.beginPath(); g.arc(cp[0], cp[1], 2.5, 0, 6.2832); g.fillStyle = 'rgba(255,210,74,0.9)'; g.fill()
        if (mp && markerVisible) { g.lineWidth = 2; g.strokeStyle = '#ffd24a'; g.beginPath(); g.arc(mp[0], mp[1], 5, 0, 6.2832); g.stroke() }
        g.lineWidth = 2; g.strokeStyle = '#e4f7ff'; g.beginPath(); g.arc(sp[0], sp[1], 7, 0, 6.2832); g.stroke()
      }
      if (import.meta.env.DEV) dev = { sat: sp, centre: cp, marker: mp && markerVisible ? mp : null, orbit: out, orbitR: [rMin, rMax], width: w, height: h }
    } else if (import.meta.env.DEV) dev = null
    if (t - last > 400 || performance.now() - last > 400) { last = performance.now(); fill(); pfill() }
    raf = requestAnimationFrame(frame)
  }
  const loop = () => { if (!raf) raf = requestAnimationFrame(frame) }
  const state_ = () => ({ sel, mode, preset, cardHidden: card.hidden, dev })
  const ptrs = new Map<number, [number, number]>()
  let pinch = 0
  const onDown = (e: PointerEvent) => { delete box.dataset.pick; if (inView(e)) { tap0 = [e.clientX, e.clientY]; ptrs.set(e.pointerId, [e.clientX, e.clientY]); if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]) } } }
  const onLeave = () => { hov = null }
  const onMove = (e: PointerEvent) => {
    if (mode === 'view' && e.pointerType === 'mouse' && ptrs.size === 0 && inView(e)) { hov = [e.clientX, e.clientY]; hovDirty = true } else if (ptrs.size > 0 || !inView(e)) hov = null // C3k: hover
    const q = ptrs.get(e.pointerId); if (!q || mode !== 'view') return
    if (ptrs.size === 1) { const k = (fov * Math.PI) / 180 / Math.max(200, box.clientHeight); yaw += (e.clientX - q[0]) * k; pitch = Math.max(-1.5, Math.min(1.5, pitch + (e.clientY - q[1]) * k)) } // dragging moves the sky with the pointer
    ptrs.set(e.pointerId, [e.clientX, e.clientY])
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch > 0 && d > 0) setFov(fov * (pinch / d)); pinch = d }
  }
  const onUp = (e: PointerEvent) => { ptrs.delete(e.pointerId); pinch = 0; if (mode === 'view' && e.type === 'pointerup' && tap0 && inView(e) && Math.hypot(e.clientX - tap0[0], e.clientY - tap0[1]) < 6 && moonHit(e)) { box.dataset.pick = '1'; selectMoon() } else if (mode === 'view' && e.type === 'pointerup' && tap0 && inView(e) && Math.hypot(e.clientX - tap0[0], e.clientY - tap0[1]) < 6) { const touch = e.pointerType === 'touch', k = satAt(e.clientX, e.clientY, touch), nm = k === null ? bodyAt(e.clientX, e.clientY, touch) : null, hit = priority({ moon: false, sat: k !== null, body: nm !== null, star: false }); if (hit !== 'none') { box.dataset.pick = '1'; if (hit === 'sat') selectPick(k!); else selectBody(nm!) } } tap0 = null } // (C3i 5: a tap on a satellite's dot is the satellite's: a satellite beats a star; C3k: the release is no longer swallowed (the engine clears its pointer on it, or the view kept following the mouse): box.dataset.pick tells the star picker to leave the tap alone) // (a tap on the Moon is the Moon's: no star under it is picked) // (C3j 2: the order is the Moon (above), a satellite, a planet or the Sun, a star (left to the sky tools))
  const onWheel = (e: WheelEvent) => { if (!inView(e)) return; e.preventDefault(); e.stopPropagation(); setFov(fov * Math.exp(e.deltaY * 0.0014)) }
  const onDbl = (e: MouseEvent) => { if (inView(e)) { yaw = pitch = 0; setFov(FOV_DEF) } }
  box.addEventListener('pointerleave', onLeave); box.addEventListener('pointerdown', onDown, true); box.addEventListener('pointermove', onMove, true); box.addEventListener('pointerup', onUp, true); box.addEventListener('pointercancel', onUp, true); box.addEventListener('wheel', onWheel, { capture: true, passive: false }); box.addEventListener('dblclick', onDbl, true)
  if (import.meta.env.DEV) (window as unknown as { __earthsatApi: unknown }).__earthsatApi = { look: (y: number, pt: number) => { yaw = y; pitch = pt }, vpick: (x: number, y: number) => satAt(x, y, false), vstate: () => ({ vsel, sel, hidden: pcard.hidden }), state: state_, select, deselect, enterView, exitView, setPreset: (p: Preset) => { preset = p; sync() }, setFov, setCentreOffset: (o: V3) => { centreOffset = o } }
  return {
    /** the engine's pick (a click on a satellite dot, or on nothing: null) */
    pick(i: number | null) { if (mode === 'view') return; if (i === null) { if (sel >= 0 && mode === 'globe') deselect() } else { box.dataset.pick = '1'; select(i) } },
    dispose() { box.removeEventListener('pointerleave', onLeave); bring.remove(); hring.remove(); pcard.remove(); pring.remove(); stop(); clearInterval(cloudTimer); cloudBtn.remove(); imgNote.remove(); card.remove(); mc.remove(); host.classList.remove('sp2-vfh'); cv.remove(); zoomBox.remove(); hintEl.remove(); box.removeEventListener('pointerdown', onDown, true); box.removeEventListener('pointermove', onMove, true); box.removeEventListener('pointerup', onUp, true); box.removeEventListener('pointercancel', onUp, true); box.removeEventListener('wheel', onWheel, true); box.removeEventListener('dblclick', onDbl, true) },
  }
}
