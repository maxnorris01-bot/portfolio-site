// C1 (S4) and C2 (U1, U3, U4, U5, U9, U11): the stars of v2's sky made usable, in v2's own look: a click selects a star (a ring and a card on the RIGHT), a switch draws the constellation figures and their names, "Find a star" turns the
// camera to one by name. Part of the sky's lazy chunk (backdrop.ts imports it); its data (the star details, the IAU names, the figures) is fetched on first use from the same site files the old tool reads (public/data/stars), and the card's
// rows come from the old tool's own code (src/globe/stardetails.ts, imported on first use). The one third-party request: SIMBAD's name lookup for a star with no IAU name (labelled exception; failure keeps "HIP n").
// The page-wide pieces that every card shares live here too (the sky chunk is always loaded): the live region, the canvas's accessible name, and the Escape stack (a card announces itself with `sp2-cardopen`).
import * as THREE from 'three'
import { Constellation } from 'astronomy-engine'
import type { ResolvedFigure } from '../globe/constellations'
import type { NameTable, StarDetails, StarMatch } from '../globe/stardetails'
import { pickStarScored, STAR_PICK_PX, wideLimitWeight, type StarCatalog } from '../globe/stars'
import { STAR_LOOK_DEFAULT } from '../globe/glowtuning'
import { arcLine } from './starline'
import type { SolarView } from './view'
import { createAvoid } from './avoid'

// The old tool's pure star modules (stardetails, constellations, simbad) are imported when first needed, so the page's own preload list does not carry them.
const oldMods = () => Promise.all([import('../globe/stardetails'), import('../globe/constellations'), import('../globe/simbad')])
type Old = Awaited<ReturnType<typeof oldMods>>
const D = '/data/stars/', PICK_TOUCH = 24 // the brief: 12 px for a mouse, 24 px on touch (the old tool's 20)
/** the genitive of each constellation, for "γ Pegasi" */
const GEN: Record<string, string> = { And: 'Andromedae', Ant: 'Antliae', Aps: 'Apodis', Aqr: 'Aquarii', Aql: 'Aquilae', Ara: 'Arae', Ari: 'Arietis', Aur: 'Aurigae', Boo: 'Bootis', Cae: 'Caeli', Cam: 'Camelopardalis', Cnc: 'Cancri', CVn: 'Canum Venaticorum', CMa: 'Canis Majoris', CMi: 'Canis Minoris', Cap: 'Capricorni', Car: 'Carinae', Cas: 'Cassiopeiae', Cen: 'Centauri', Cep: 'Cephei', Cet: 'Ceti', Cha: 'Chamaeleontis', Cir: 'Circini', Col: 'Columbae', Com: 'Comae Berenices', CrA: 'Coronae Australis', CrB: 'Coronae Borealis', Crv: 'Corvi', Crt: 'Crateris', Cru: 'Crucis', Cyg: 'Cygni', Del: 'Delphini', Dor: 'Doradus', Dra: 'Draconis', Equ: 'Equulei', Eri: 'Eridani', For: 'Fornacis', Gem: 'Geminorum', Gru: 'Gruis', Her: 'Herculis', Hor: 'Horologii', Hya: 'Hydrae', Hyi: 'Hydri', Ind: 'Indi', Lac: 'Lacertae', Leo: 'Leonis', LMi: 'Leonis Minoris', Lep: 'Leporis', Lib: 'Librae', Lup: 'Lupi', Lyn: 'Lyncis', Lyr: 'Lyrae', Men: 'Mensae', Mic: 'Microscopii', Mon: 'Monocerotis', Mus: 'Muscae', Nor: 'Normae', Oct: 'Octantis', Oph: 'Ophiuchi', Ori: 'Orionis', Pav: 'Pavonis', Peg: 'Pegasi', Per: 'Persei', Phe: 'Phoenicis', Pic: 'Pictoris', Psc: 'Piscium', PsA: 'Piscis Austrini', Pup: 'Puppis', Pyx: 'Pyxidis', Ret: 'Reticuli', Sge: 'Sagittae', Sgr: 'Sagittarii', Sco: 'Scorpii', Scl: 'Sculptoris', Sct: 'Scuti', Ser: 'Serpentis', Sex: 'Sextantis', Tau: 'Tauri', Tel: 'Telescopii', Tri: 'Trianguli', TrA: 'Trianguli Australis', Tuc: 'Tucanae', UMa: 'Ursae Majoris', UMi: 'Ursae Minoris', Vel: 'Velorum', Vir: 'Virginis', Vol: 'Volantis', Vul: 'Vulpeculae' }
type V3 = [number, number, number]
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
  view: SolarView
  /** the camera's pose now (mount.ts's own) */
  pose?: () => { pos: V3; target: V3 }
  /** U9: turn the view to (az, el) keeping the focus (mount.ts's own); false when it cannot (the Earth engine is showing) */
  aim?: (az: number, el: number) => boolean
}

const get = (u: string) => fetch(u).then((r) => (r.ok ? r : Promise.reject(new Error(String(r.status)))))
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text?: string) => { const e = document.createElement(tag); e.className = cls; if (text !== undefined) e.textContent = text; return e }

export function createSkyTools(c: SkyToolsCtx) {
  const { host, cat, pos, R, cap, view } = c
  let details: StarDetails | null = null, names: NameTable | null = null, hipIdx: Map<number, number> | null = null, failed = false, loading: Promise<void> | null = null, old: Old | null = null
  const load = () => (loading ??= Promise.all([oldMods(), get(`${D}hipparcos-details.bin`).then((r) => r.arrayBuffer()), get(`${D}iau-names.json`).then((r) => r.json())])
    .then(([o, b, n]) => { old = o; const [sd] = o; details = sd.readStarDetails(b, cap); hipIdx = sd.hipIndex(details); names = sd.nameTable(n) }).catch(() => { failed = true }))

  for (const o of host.querySelectorAll('.sp2-skybar, .sp2-findstar, .sp2-skyfind, .sp2-sring, .sp2-scard:not(.sp2-satcard), .sp2-conlabel, .sp2-sr-sky')) o.remove() // dev's double mount puts a second sky on the same host: the later one wins
  // ---- the live region and the canvas's accessible name (U11) ----
  const sr = el('p', 'sp2-sr sp2-sr-sky'); sr.setAttribute('role', 'status'); sr.setAttribute('aria-live', 'polite'); host.append(sr)
  const emit = (n: string, d?: unknown) => host.dispatchEvent(new CustomEvent(n, d === undefined ? undefined : { detail: d }))
  const isE = () => host.classList.contains('sp2-eshown'), tanF = () => Math.tan((c.bcam.fov * Math.PI) / 360), qInv = () => c.bcam.quaternion.clone().invert(), size = () => view.renderer.getSize(new THREE.Vector2())
  const announce = (t: string) => { sr.textContent = ''; setTimeout(() => { sr.textContent = t }, 30) }
  const cv = view.renderer.domElement; cv.setAttribute('role', 'img')
  let satName: string | null = null, viewLook: string | null = null, selName = ''
  const label = () => {
    const chip = host.querySelector('.sp2-chip[aria-current]')?.textContent?.trim(), where = !chip || chip === 'System' ? 'Solar system view' : `${chip} view`, bits: string[] = []
    if (satName) bits.push(`${satName} selected`)
    if (selName) bits.push(`star ${selName} selected`)
    cv.setAttribute('aria-label', `${where}${bits.length ? ', ' + bits.join(', ') : ''}${viewLook ? `, looking ${viewLook}` : ''}`)
  }
  // ---- the Escape stack: the most recently opened card closes first (a second Escape the next one) and focus returns to the control that opened it ----
  type Entry = { id: string; close: () => void; opener: HTMLElement | null }
  const stack: Entry[] = []
  const onOpen = (e: Event) => { const d = (e as CustomEvent<Entry>).detail, i = stack.findIndex((q) => q.id === d.id); if (i >= 0) stack.splice(i, 1); stack.push(d); if (d.id === 'sat' || d.id === 'vpick') clear() } // C3i 5: a satellite picked from View from here clears the star card too; B3: selecting a satellite clears the star card (a satellite is only selected outside View from here)
  const onClose = (e: Event) => { const id = (e as CustomEvent<{ id: string }>).detail.id, i = stack.findIndex((q) => q.id === id); if (i >= 0) stack.splice(i, 1); if (id === 'satview') clear() } // B3: leaving View from here keeps the satellite card and clears the star card
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && !e.defaultPrevented && !findBox.hidden) { e.preventDefault(); closeFind(); findBtn.focus(); return } // B6: Escape closes the star list wherever the focus is
    if (e.key !== 'Escape' || e.defaultPrevented || !stack.length) return
    if (document.activeElement instanceof HTMLInputElement && findBox.contains(document.activeElement)) return // Escape in the search closes the search first
    const v = stack.findIndex((q) => q.id === 'satview'), at = stack[stack.length - 1]?.id === 'vpick' ? stack.length - 1 : v >= 0 ? v : stack.length - 1, top = stack.splice(at, 1)[0]; e.preventDefault(); top.close(); top.opener?.focus() // a satellite picked in View from here closes first (C3i 5), then View from here exits, then the newest card
  }
  const onNote = (e: Event) => { const d = (e as CustomEvent<{ text?: string; sat?: string | null; look?: string | null }>).detail; if (d.text) announce(d.text); if (d.sat !== undefined) satName = d.sat; if (d.look !== undefined) viewLook = d.look; label() }
  const onBody = () => clear(); host.addEventListener('sp2-bodysel', onBody) /* C3j 2: a planet or the Sun picked from View from here clears the star */; host.addEventListener('sp2-cardopen', onOpen); host.addEventListener('sp2-cardclose', onClose); host.addEventListener('sp2-note', onNote); window.addEventListener('keydown', onKey)

  // ---- the controls: "Constellations" alone in the small bar at the bottom centre; "Find a star" is a header button (C2d 3), its list a dropdown under it ----
  const bar = el('div', 'sp2-skybar'), conBtn = el('button', 'sp2-skybtn', 'Constellations'), findBtn = el('button', 'btn btn-secondary sp2-find sp2-findstar', 'Find a star')
  conBtn.type = findBtn.type = 'button'; conBtn.setAttribute('aria-pressed', 'false'); findBtn.setAttribute('aria-expanded', 'false'); findBtn.setAttribute('aria-label', 'Find a star')
  const findBox = el('div', 'sp2-skyfind'), input = el('input', 'sp2-skyinput'), list = el('ul', 'sp2-skylist')
  input.type = 'text'; input.placeholder = 'Sirius, Vega, HIP 91262…'; input.setAttribute('aria-label', 'Find a star by name'); input.autocomplete = 'off'; findBox.hidden = true
  findBox.append(input, list); bar.append(conBtn); host.append(bar, findBox)
  const hdr = host.querySelector('.sp2-bar'); if (hdr) hdr.prepend(findBtn); else bar.append(findBtn) // (first in the header's tab order after the chips; Find spacecraft and Back follow)
  const avoid = createAvoid(host, findBox, findBtn)
  const closeFind = () => { findBox.hidden = true; findBtn.setAttribute('aria-expanded', 'false'); avoid.go() }
  const onDrop = (e: Event) => { if ((e as CustomEvent<string>).detail !== 'star' && !findBox.hidden) closeFind() } // one dropdown at a time (craft.ts announces its own)
  host.addEventListener('sp2-dropopen', onDrop)

  // ---- the selection: a ring and a card ----
  const ring = el('div', 'sp2-sring'), card = el('div', 'sp2-scard'), head = el('div', 'sp2-scard-head'), title = el('h3', 'sp2-scard-title'), sub = el('p', 'sp2-scard-sub'), x = el('button', 'sp2-scard-x', 'Deselect'), rows = el('dl', 'sp2-scard-rows')
  ring.hidden = card.hidden = true; x.type = 'button'; head.append(title, x); card.append(head, sub, rows); card.setAttribute('role', 'region'); card.setAttribute('aria-label', 'Star details'); host.append(ring, card)
  let sel = -1, simbadHip = 0, conBefore: boolean | null = null, con: Old[1] | null = null, figures: ResolvedFigure[] | null = null, figLoading: Promise<void> | null = null, lines: THREE.LineSegments | null = null, conOn = false, viaCard = false
  const simbadCache = new Map<number, string | null>()
  const eq = (i: number) => { const d = cat.dirJ2000, ra = ((Math.atan2(d[i * 3 + 1], d[i * 3]) * 180) / Math.PI + 360) % 360, dec = (Math.asin(Math.max(-1, Math.min(1, d[i * 3 + 2]))) * 180) / Math.PI; return { ra, dec } }
  // C2d 2: the figure of a star is the figure of the constellation its card names (the IAU boundary the card uses), not only a figure the star is one of the stars of: a star inside Ophiuchus that is not on its stick figure still lights Ophiuchus's lines.
  let fcSel = -2, fcN = -1, fcFig: ResolvedFigure | null = null, conName = '', conHint: HTMLElement | null = null, hintText = ''
  const figOf = (i: number) => {
    if (!figures) return null
    if (fcSel !== i || fcN !== figures.length) { const { ra, dec } = eq(i), cn = Constellation(ra / 15, dec); fcFig = figures.find((f) => f.abbr === cn.symbol) ?? null; fcSel = i; fcN = figures.length; conName = cn.name }
    return fcFig
  }
  const setHint = (t: string) => { if (t === hintText) return; hintText = t; if (conHint) conHint.textContent = t }
  const fill = () => {
    if (sel < 0) return
    if (!old) { title.textContent = 'Star'; return }
    const [sd] = old, { ra, dec } = eq(sel), rec = details ? sd.recordAt(details, sel) : null, cn = Constellation(ra / 15, dec), iau = rec ? names?.byHip.get(rec.hip) : undefined
    title.textContent = selName = rec ? sd.starName(rec.hip, names) : 'Star'; card.setAttribute('aria-label', `Star: ${selName}`)
    const desig = iau && iau[2] ? `${iau[2]}${GEN[iau[3]] ? ' ' + GEN[iau[3]] : ''}` : '', s = rec ? simbadCache.get(rec.hip) : null
    sub.textContent = [desig, rec && selName !== `HIP ${rec.hip}` ? `HIP ${rec.hip}` : '', s ? `SIMBAD: ${s}` : ''].filter(Boolean).join(' \u00b7 '); sub.hidden = !sub.textContent; card.dataset.hip = rec ? String(rec.hip) : '' // (a star named by its number says it once, in the header; the number stays in data-hip)
    const my = sel // C3c U2: the card's body (summary, scale strips, facts, source) is its own lazy chunk; the name and Deselect above show at once
    void import('./starcard').then((m) => m.render({ sd, hip: rec?.hip ?? null, vmag: cat.mag[sel], bv: cat.bv[sel], rec, cn, conOn, hint: hintText, toggle: () => { viaCard = true; setCon(!conOn) }, loading: !details && !failed, card, rows, sub, stale: () => sel !== my })).then((h) => { if (h) conHint = h })
    if (rec && !names?.byHip.has(rec.hip) && simbadHip !== rec.hip && !simbadCache.has(rec.hip)) lookup(rec.hip)
    label()
  }
  /** SIMBAD's main identifier for a star with no IAU name: one request, kept for the session; any failure leaves the catalogue name. */
  const lookup = (hip: number) => {
    simbadHip = hip
    const q = new URLSearchParams({ request: 'doQuery', lang: 'adql', format: 'json', query: `SELECT basic.main_id, basic.otype, basic.sp_type, basic.plx_value, basic.plx_err FROM ident JOIN basic ON basic.oid = ident.oidref WHERE ident.id = 'HIP ${hip}'` })
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 6000)
    fetch(`${old![2].SIMBAD_URL}?${q}`, { signal: ctl.signal }).then((r) => (r.ok ? r.json() : null)).then((j) => { const res = j ? old![2].parseSimbad(j) : null; simbadCache.set(hip, res?.name ?? null) }).catch(() => simbadCache.set(hip, null)).finally(() => { clearTimeout(t); if (sel >= 0 && details && old![0].recordAt(details, sel).hip === hip) fill() })
  }
  const select = (i: number, from: HTMLElement | null = null, keyboard = false) => {
    if (sel < 0) conBefore = conOn
    sel = i; ring.hidden = card.hidden = false; viaCard = false; fill()
    void load().then(() => { fill(); announce(`Selected star ${selName || 'star'}`); void loadFigures().then(() => { fill(); syncHi(); c.redraw() }) }); syncHi(); c.redraw() // B4: the highlight follows the selection now, not at the next frame (the frame runs after the sky is drawn)
    emit('sp2-cardopen', { id: 'star', close: clear, opener: from })
    if (keyboard) x.focus()
  }
  const clear = () => {
    if (sel < 0) return
    sel = -1; selName = ''; ring.hidden = card.hidden = true
    if (viaCard && conBefore !== null) setCon(conBefore) // Deselect puts the switch back as it was before the card turned it on
    conBefore = null; viaCard = false; hi.visible = false; hiFig = -1; hintText = ''; conHint = null; lastCover = null
    emit('sp2-cardclose', { id: 'star' }); announce('Deselected'); label(); c.redraw()
  }
  x.addEventListener('click', clear)

  // ---- constellations (U4, U5) ----
  const hi = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1, depthTest: false, depthWrite: false })); hi.frustumCulled = false; hi.renderOrder = 6; hi.visible = false; c.scene.add(hi)
  let labels: { fig: ResolvedFigure; e: HTMLElement; centre: THREE.Vector3; extent: number }[] = [], hiFig = -1
  const loadFigures = () => (figLoading ??= (async () => {
    const [, cm] = await oldMods(); con = cm
    const file = cm.readFigureFile(await get(`${D}constellations.json`).then((r) => r.json()))
    const hips = details ? details.hip : cm.readHipPrefix(await fetch(`${D}hipparcos-details.bin`, { headers: { Range: `bytes=0-${32 + 3 * file.stars - 1}` } }).then((r) => r.arrayBuffer()), file.stars)
    const byHip = new Map<number, number>(); for (let i = 0; i < Math.min(hips.length, cap); i++) byHip.set(hips[i], i)
    figures = cm.resolveFigures(file, byHip)
    const v: number[] = []
    for (const f of figures) for (let k = 0; k < f.segments.length; k++) { const s = f.segments[k]; if (s < cap) v.push(pos[s * 3], pos[s * 3 + 1], pos[s * 3 + 2]) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3))
    // U5: the general lines are brighter than before (colour 0xf0f6ff at opacity 1, where it was 0x8fb4e8 at 0.55); the selected star's figure is drawn over them in white
    lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xf0f6ff, transparent: true, opacity: 1, depthTest: false, depthWrite: false })); lines.frustumCulled = false; lines.renderOrder = 5; lines.visible = conOn; c.scene.add(lines)
    labels = figures.filter((f) => f.stars.length).map((f) => {
      const dirs = f.stars.map((s): [number, number, number] => [pos[s * 3] / R, pos[s * 3 + 1] / R, pos[s * 3 + 2] / R]), fc = cm.figureCentre(dirs), e = el('div', 'sp2-conlabel', f.name); e.hidden = true; host.append(e)
      return { fig: f, e, centre: new THREE.Vector3(...fc.centre), extent: fc.extentDeg }
    })
    c.redraw()
  })().catch(() => { figLoading = null }))
  const syncHi = () => {
    const f = sel >= 0 ? figOf(sel) : null
    if (!f) { hi.visible = false; hiFig = -1; return }
    if (hiFig !== f.index) { hiFig = f.index; const v: number[] = []; for (const s of f.segments) if (s < cap) v.push(pos[s * 3], pos[s * 3 + 1], pos[s * 3 + 2]); hi.geometry.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); hi.geometry.computeBoundingSphere() }
    hi.visible = true
  }
  // C3d P1b: the stars' places moved (skypar.ts): the figures' lines and names follow
  const repos = () => {
    if (lines) { const a = lines.geometry.getAttribute('position') as THREE.BufferAttribute; let j = 0; for (const f of figures ?? []) for (const s of f.segments) if (s < cap) a.setXYZ(j++, pos[s * 3], pos[s * 3 + 1], pos[s * 3 + 2]); a.needsUpdate = true }
    hiFig = -1; if (con) for (const l of labels) { const fc = con.figureCentre(l.fig.stars.map((s): [number, number, number] => [pos[s * 3] / R, pos[s * 3 + 1] / R, pos[s * 3 + 2] / R])); l.centre.set(...fc.centre); l.extent = fc.extentDeg }
  }
  const setCon = (on: boolean) => { conOn = on; conBtn.setAttribute('aria-pressed', String(on)); if (lines) lines.visible = on; void loadFigures().then(() => { if (lines) lines.visible = conOn; fill(); c.redraw() }); fill(); c.redraw() }
  conBtn.addEventListener('click', () => { viaCard = false; if (sel < 0) conBefore = null; setCon(!conOn) })

  // ---- find a star: turn the view to it, keeping the focus, the chip and the buttons (U9) ----
  // C2c 4: any change of focus (a chip, Navigate here, Find spacecraft, Back to solar system) clears every selection: the star (card, figure, ring), the satellite and its lines and View from here (earthsat.ts hears sp2-refocus), and the star list.
  // Find a star never changes the focus, so it never clears. The signal is the nav's active chip.
  const chipNow = () => host.querySelector('.sp2-chip[aria-current]')?.textContent ?? ''
  let chip0 = chipNow()
  const mo = new MutationObserver(() => { const n = chipNow(); if (n === chip0) return; chip0 = n; clear(); closeFind(); emit('sp2-refocus') })
  mo.observe(host, { subtree: true, attributes: true, attributeFilter: ['aria-current'] })
  // C2c 3: the turn is a pan with the duration and the easing of the pan phase of "Navigate here" (camera.ts: PAN = 39.5 degrees/s peak, 1.0 to 4.5 s, none under 3 degrees, ramps 0.2 of the time at each end (0.1 when it would pass 4.5 s), panEase;
  // copied here because camera.ts is in the page chunk). Any drag, wheel, tap or key on the page cancels it.
  const panEase = (x: number, r: number) => { const g = (y: number) => { const a = Math.min(1, y / r); return r * (a * a * a - (a * a * a * a) / 2) }; const v = x < r ? g(x) : x > 1 - r ? 1 - r - g(1 - x) : x - r / 2; return Math.min(1, Math.max(0, v / (1 - r))) }
  let panRaf = 0, vcf: V3 | null = null
  const cancelPan = () => { cancelAnimationFrame(panRaf); panRaf = 0 }
  const onVc = (e: Event) => { const d = (e as CustomEvent<{ f: V3 } | null>).detail; vcf = d ? [d.f[0], -d.f[2], d.f[1]] : null } // (the look's forward vector in the engine's axes -> equatorial)
  host.addEventListener('sp2-viewcam', onVc)
  for (const t of ['pointerdown', 'wheel', 'keydown'] as const) host.addEventListener(t, cancelPan, { capture: true, passive: true })
  const slerp = (a: THREE.Vector3, b: THREE.Vector3, t: number) => { const w = Math.acos(Math.min(1, Math.max(-1, a.dot(b)))); if (w < 1e-6) return b.clone(); const k = Math.sin(w); return a.clone().multiplyScalar(Math.sin((1 - t) * w) / k).add(b.clone().multiplyScalar(Math.sin(t * w) / k)).normalize() }
  // C2d 4: where the star ends. In every view that pans (not View from here: there the star still goes to the centre) the focused body stays at the centre of the screen and the camera turns so that the star ends near a corner of the free scene area,
  // with its constellation figure inside it. The corner is the quadrant the star is in now (lower left when it is behind the camera or within 10 degrees of the look direction); the star card (top right) always covers the upper right corner and the
  // satellite card (top left) the upper left when it is open, so the nearest free corner is used then. The star goes 70 percent of the way from the centre to the corner, moved into the free area so that its figure fits (when it cannot, the
  // figure is centred in the free area). The turn is the pan of C2c; only its end differs. The look direction F that puts the star at a pixel is solved from the camera's own frame (right = F x up, up = right x F).
  const placeStar = (A: THREE.Vector3, S: THREE.Vector3, fig: ResolvedFigure | null) => {
    const sz = size(), w = sz.x, h = sz.y, t = tanF(), asp = w / h
    if (!basisOf(S)) return null
    const hr = host.getBoundingClientRect(), hb = parseFloat(host.style.getPropertyValue('--sp2-hb')) || 56, sb = host.querySelector<HTMLElement>('.sp2-skybar > *'), skyTop = sb && !sb.hidden && sb.offsetWidth ? sb.getBoundingClientRect().top - hr.top : h - 86
    const sat = host.querySelector<HTMLElement>('.sp2-satcard'), satOn = !!sat && !sat.hidden && sat.offsetWidth > 0, wide = w > 600
    const cur = toPx(S, w, h), ang = (A.angleTo(S) * 180) / Math.PI
    let v: 'U' | 'D' = 'D', hz: 'L' | 'R' = 'L'
    if (cur && ang >= 10) { v = cur[1] < h / 2 ? 'U' : 'D'; hz = cur[0] < w / 2 ? 'L' : 'R' }
    const covered = (a: 'U' | 'D', b: 'L' | 'R') => a === 'U' && (b === 'R' || satOn)
    if (covered(v, hz)) { // the nearest free corner: the lower one on the same side (the screen is wider than tall), else the upper one on the other side
      const cands: ['U' | 'D', 'L' | 'R'][] = [['D', hz], [v, hz === 'L' ? 'R' : 'L'], ['D', hz === 'L' ? 'R' : 'L']]
      const dist = (q: ['U' | 'D', 'L' | 'R']) => (q[0] !== v ? h : 0) + (q[1] !== hz ? w : 0)
      const ok = cands.filter((q) => !covered(q[0], q[1])).sort((a, b) => dist(a) - dist(b)); [v, hz] = ok[0] ?? ['D', hz]
    }
    const x0 = 24 + (satOn ? sat!.getBoundingClientRect().right - hr.left + 8 : 0), x1 = wide ? w - 12 - 304 - 24 : w - 24, y0 = hb + 24 + (wide ? 0 : Math.min(330, 0.45 * h)), y1 = skyTop - 24
    let tx = w / 2 + 0.7 * (hz === 'L' ? -1 : 1) * (w / 2), ty = h / 2 + 0.7 * (v === 'U' ? -1 : 1) * (h / 2)
    // the look direction (the camera's yaw az and pitch el as the mount keeps them: the camera sits at dirOf(az, el) from the focus and looks back at it; el within 84 degrees) that puts S at pixel (px, py): damped Gauss-Newton on the two angles, starting from "S at the centre";
    // a spot that needs a pitch past the limit lands as near to it as the limit allows
    const dirAE = (az: number, el: number) => new THREE.Vector3(-Math.cos(el) * Math.cos(az), -Math.sin(el), -Math.cos(el) * Math.sin(az))
    const px2 = (az: number, el: number, o: [number, number]) => { const F = dirAE(az, el), bs = basisOf(F), d = S.dot(F); if (!bs || d <= 0.02) { o[0] = o[1] = 1e5; return false } o[0] = (S.dot(bs.r) / d / (t * asp) * 0.5 + 0.5) * w; o[1] = (-S.dot(bs.u) / d / t * 0.5 + 0.5) * h; return true }
    const solve = (px: number, py: number) => {
      const LIM = (84 * Math.PI) / 180, o: [number, number] = [0, 0], o2: [number, number] = [0, 0], o3: [number, number] = [0, 0]
      let az = Math.atan2(-S.z, -S.x), el = Math.max(-LIM, Math.min(LIM, Math.asin(Math.max(-1, Math.min(1, -S.y)))))
      const err = (a: number, e: number) => { px2(a, e, o); return Math.hypot(o[0] - px, o[1] - py) }
      let cur = err(az, el)
      for (let k = 0; k < 40 && cur > 0.25; k++) {
        const e0 = 1e-4; px2(az, el, o); const r0x = o[0] - px, r0y = o[1] - py
        px2(az + e0, el, o2); px2(az, el + e0, o3)
        const a = (o2[0] - o[0]) / e0, b = (o3[0] - o[0]) / e0, c2 = (o2[1] - o[1]) / e0, d = (o3[1] - o[1]) / e0, det = a * d - b * c2
        if (Math.abs(det) < 1e-9) break
        const daz = -(d * r0x - b * r0y) / det, del = -(-c2 * r0x + a * r0y) / det
        let f = 1, ok = false
        for (let q = 0; q < 6; q++, f /= 2) { const na = az + daz * f, ne = Math.max(-LIM, Math.min(LIM, el + del * f)), ce = err(na, ne); if (ce < cur) { az = na; el = ne; cur = ce; ok = true; break } }
        if (!ok) break
      }
      return dirAE(az, el)
    }
    const clamp = (x: number, a: number, b: number) => (b < a ? (a + b) / 2 : Math.min(b, Math.max(a, x)))
    for (let it = 0; it < 6; it++) {
      tx = clamp(tx, x0, x1); ty = clamp(ty, y0, y1)
      const pj = fig ? basisProj(solve(tx, ty), w, h) : null, cv = fig && pj ? cover(fig, w, h, undefined, pj) : null
      if (!cv?.box) break
      const [bx0, by0, bx1, by1] = [Math.min(cv.box[0], tx), Math.min(cv.box[1], ty), Math.max(cv.box[2], tx), Math.max(cv.box[3], ty)]
      const fit = (lo: number, hi: number, a: number, b: number) => (hi - lo > b - a ? (a + b) / 2 - (lo + hi) / 2 : lo < a ? a - lo : hi > b ? b - hi : 0)
      const dx = fit(bx0, bx1, x0, x1), dy = fit(by0, by1, y0, y1)
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) break
      tx += dx; ty += dy
    }
    const F = solve(clamp(tx, x0, x1), clamp(ty, y0, y1))
    const pj = basisProj(F, w, h), pct = fig && pj ? cover(fig, w, h, undefined, pj).pct : null, so: [number, number] = [0, 0]
    if (pj) pj(S, so); else { so[0] = tx; so[1] = ty }
    return { F, info: { corner: v + hz, tx: Math.round(so[0]), ty: Math.round(so[1]), el: Math.round((Math.asin(F.y) * 180) / Math.PI), free: [x0, y0, x1, y1].map(Math.round), pct: pct === null ? null : Math.round(pct * 10) / 10, ang: Math.round(ang * 10) / 10 } }
  }
  const aimAt = (i: number) => {
    cancelPan()
    const eShown = isE(), ps = c.pose?.()
    let A: THREE.Vector3, B: THREE.Vector3, apply: (v: THREE.Vector3) => void, placeInfo: unknown = null
    if (eShown) { // View from here turns its own look (earthsat.ts hears sp2-aim); the Earth view proper keeps its orbit camera on the Earth
      if (!vcf) return
      A = new THREE.Vector3(...vcf).normalize(); B = new THREE.Vector3(cat.dirJ2000[i * 3], cat.dirJ2000[i * 3 + 1], cat.dirJ2000[i * 3 + 2]).normalize()
      apply = (v) => emit('sp2-aim', [v.x, v.y, v.z])
    } else { // the focus, the chip and the buttons stay as they are: only the angles change
      if (!ps) return
      A = new THREE.Vector3(ps.target[0] - ps.pos[0], ps.target[1] - ps.pos[1], ps.target[2] - ps.pos[2]).normalize(); B = new THREE.Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]).normalize()
      const pl = placeStar(A, B, figOf(i)); if (pl) { B = pl.F; placeInfo = pl.info } // C2d 4: the star ends near a corner, the focused body stays at the centre
      apply = (v) => void c.aim?.(Math.atan2(-v.z, -v.x), Math.asin(Math.max(-1, Math.min(1, -v.y))))
    }
    const th = (Math.acos(Math.min(1, Math.max(-1, A.dot(B)))) * 180) / Math.PI
    if (th < 3) { apply(B); return }
    let r = 0.2, ms = (th / (39.5 * (1 - r))) * 1000; if (ms > 4500) { r = 0.1; ms = (th / (39.5 * (1 - r))) * 1000 }
    ms = Math.round(Math.min(4500, Math.max(1000, ms)))
    const t0 = performance.now()
    if (import.meta.env.DEV) (window as unknown as { __pan: unknown }).__pan = { ms, th, r, t0, place: placeInfo }
    const step = () => { const x = Math.min(1, (performance.now() - t0) / ms); apply(slerp(A, B, panEase(x, r))); panRaf = x < 1 ? requestAnimationFrame(step) : 0 }
    panRaf = requestAnimationFrame(step)
  }
  const goTo = (m: StarMatch, kb = false) => { const i = hipIdx?.get(m.hip) ?? -1; if (i < 0 || i >= cap) return; closeFind(); void loadFigures().then(() => { aimAt(i); select(i, findBtn, kb) }) } // (the figure is read first: the star's end position fits it in)
  const showMatches = () => {
    const q = input.value.trim(), sd = old?.[0]
    const ms: StarMatch[] = !names || !hipIdx || !sd ? [] : q ? sd.searchStars(q, names, (h) => (hipIdx?.get(h) ?? -1) >= 0 && (hipIdx?.get(h) ?? 0) < cap) : sd.SUGGESTED_STARS.flatMap((n) => sd.searchStars(n, names!, (h) => (hipIdx?.get(h) ?? -1) >= 0, 1))
    list.replaceChildren(...ms.map((m) => { const li = document.createElement('li'), b = el('button', 'sp2-skymatch', `${m.name} · ${m.designation || 'HIP ' + m.hip}`); b.type = 'button'; b.addEventListener('click', (e) => goTo(m, e.detail === 0)); li.append(b); return li }))
  }
  // B6: a click anywhere outside the star bar closes the list (Escape in the box and the Find a star button already did)
  const onOut = (e: PointerEvent) => { if (!findBox.hidden && !findBox.contains(e.target as Node) && !findBtn.contains(e.target as Node)) closeFind() }
  document.addEventListener('pointerdown', onOut, true)
  findBtn.addEventListener('click', () => { findBox.hidden = !findBox.hidden; findBtn.setAttribute('aria-expanded', String(!findBox.hidden)); avoid.now(); if (!findBox.hidden) { emit('sp2-dropopen', 'star'); void load().then(showMatches); input.focus({ preventScroll: true }) } })
  input.addEventListener('input', () => { void load().then(showMatches) })
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') (list.querySelector('button') as HTMLButtonElement | null)?.click(); if (e.key === 'Escape') { e.stopPropagation(); findBtn.click(); findBtn.focus() } })

  // ---- the discs of the bodies in front of the sky, for the names (U5): the page's own pose (hooked from the view) and the world's Sun, planets and Moon ----
  const bodies = () => { const w = view.world, out: { p: V3; r: number }[] = [{ p: [0, 0, 0], r: 695700 / 149597870.7 }]; for (const q of w.planets) out.push({ p: q.pos, r: q.radiusKm / 149597870.7 }); for (const m of w.satellites ?? []) out.push({ p: m.pos, r: m.radiusKm / 149597870.7 }); return out }
  const behindDisc = (px: number, py: number, w: number, h: number) => {
    const ps = c.pose?.(); if (!ps) return false
    const fov = (c.bcam.fov * Math.PI) / 360, q = qInv(), v = new THREE.Vector3()
    for (const b of bodies()) {
      v.set(b.p[0] - ps.pos[0], b.p[1] - ps.pos[1], b.p[2] - ps.pos[2]); const d = v.length(); if (d < 1e-12 || b.r / d >= 1) return true
      v.applyQuaternion(q); if (v.z >= 0) continue
      const cx = ((v.x / -v.z / (Math.tan(fov) * (w / h))) * 0.5 + 0.5) * w, cy = ((-v.y / -v.z / Math.tan(fov)) * 0.5 + 0.5) * h, rp = (Math.tan(Math.asin(Math.min(1, b.r / d))) / Math.tan(fov)) * (h / 2)
      if (Math.hypot(px - cx, py - cy) < rp + 6) return true
    }
    return false
  }

  // ---- per frame: the ring, the figure names ----
  const v3 = new THREE.Vector3()
  const toPx = (dir: THREE.Vector3, w: number, h: number) => { v3.copy(dir).applyQuaternion(qInv()); if (v3.z >= 0) return null; v3.copy(dir).project(c.bcam); return [(v3.x * 0.5 + 0.5) * w, (-v3.y * 0.5 + 0.5) * h] as const }
  let eDisc: { d: THREE.Vector3; a: number } | null = null // View from here: the Earth's disc as the satellite sees it (direction in scene axes, angular radius)
  const setEarth = (d: THREE.Vector3 | null, a: number) => { eDisc = d && { d, a } }
  // C2c 2: while the Earth engine shows (View from here, the Earth view) its picture hides the sky beneath it, so the SELECTED star's figure is also drawn on a canvas above the engine: a dark halo under a light core so it reads over bright cloud, and its name
  // over the Earth too. The Constellations switch is not changed (the other figures stay behind the Earth).
  const ov = el('canvas', 'sp2-ovcv'); ov.setAttribute('aria-hidden', 'true'); host.append(ov)
  const og = ov.getContext('2d')!; let ovOn = false
  // C2d 2: how much of a figure is on screen (percent of its length, sampled every 3 degrees along each segment: a segment is a straight line on the screen, a great circle through the camera's centre of projection), and the on-screen sample nearest the figure's centre (where its name goes when the centre itself is off screen).
  const HEAD = 52, STEP = 3
  type Cover = { pct: number; label: [number, number] | null; box: [number, number, number, number] | null }
  type Proj = (p: THREE.Vector3, o: [number, number]) => boolean
  let lastCover: Cover | null = null, lastRing: [number, number] | null = null
  /** a direction to screen pixels with the camera the sky is drawn with */
  const camProj = (w: number, h: number): Proj => {
    const qi = qInv(), t = tanF(), asp = w / h, q = new THREE.Vector3()
    return (p, o) => { q.copy(p).applyQuaternion(qi); if (q.z >= 0) return false; o[0] = (q.x / -q.z / (t * asp) * 0.5 + 0.5) * w; o[1] = (-q.y / -q.z / t * 0.5 + 0.5) * h; return true }
  }
  const UPV = new THREE.Vector3(0, 1, 0)
  /** the camera's right and up vectors for a look direction F (the mount's camera looks along F with world up); null straight up or down */
  const basisOf = (F: THREE.Vector3) => { const r = new THREE.Vector3().crossVectors(F, UPV); if (r.lengthSq() < 1e-10) return null; r.normalize(); return { r, u: new THREE.Vector3().crossVectors(r, F) } }
  const basisProj = (F: THREE.Vector3, w: number, h: number): Proj | null => {
    const bs = basisOf(F); if (!bs) return null; const t = tanF(), asp = w / h
    return (p, o) => { const d = p.dot(F); if (d <= 0.02) return false; o[0] = (p.dot(bs.r) / d / (t * asp) * 0.5 + 0.5) * w; o[1] = (-p.dot(bs.u) / d / t * 0.5 + 0.5) * h; return true }
  }
  const cover = (f: ResolvedFigure, w: number, h: number, centre?: THREE.Vector3, pj: Proj = camProj(w, h)): Cover => {
    const a = new THREE.Vector3(), b = new THREE.Vector3(), p = new THREE.Vector3(), o: [number, number] = [0, 0]
    let tot = 0, on = 0, best = Infinity, lab: [number, number] | null = null, box: [number, number, number, number] | null = null
    for (let k = 0; k + 1 < f.segments.length; k += 2) {
      const s0 = f.segments[k], s1 = f.segments[k + 1]; if (s0 >= cap || s1 >= cap) continue
      a.set(pos[s0 * 3], pos[s0 * 3 + 1], pos[s0 * 3 + 2]).normalize(); b.set(pos[s1 * 3], pos[s1 * 3 + 1], pos[s1 * 3 + 2]).normalize()
      const ang = a.angleTo(b), n = Math.max(1, Math.ceil((ang * 180) / Math.PI / STEP)), wg = ang / n
      for (let j = 0; j <= n; j++) { // (the ends too, for the box)
        p.copy(a).lerp(b, j / n).normalize()
        if (!pj(p, o)) { if (j < n) tot += wg; continue }
        if (Math.abs(o[0]) < 4 * w && Math.abs(o[1]) < 4 * h) box = box ? [Math.min(box[0], o[0]), Math.min(box[1], o[1]), Math.max(box[2], o[0]), Math.max(box[3], o[1])] : [o[0], o[1], o[0], o[1]]
        if (j === n) continue
        tot += wg
        if (o[0] >= 0 && o[0] <= w && o[1] >= HEAD && o[1] <= h) { on += wg; if (centre) { const d = p.angleTo(centre); if (d < best) { best = d; lab = [o[0], o[1]] } } }
      }
    }
    return { pct: tot ? (100 * on) / tot : 0, label: lab, box }
  }
  let CB: typeof import('./conbehind') | null = null
  const tmpB = new THREE.Vector3()
  /** the discs in front of the sky as the camera sees them (the same bodies the names hide behind): unit direction and angular radius */
  const occluders = () => { const ps = c.pose?.(), out: { c: [number, number, number]; lim: number }[] = []; if (!ps || !CB || (import.meta.env.DEV && (window as unknown as { __conBehindOff?: boolean }).__conBehindOff)) return out; if (eDisc) { out.push({ c: [eDisc.d.x, eDisc.d.y, eDisc.d.z], lim: eDisc.a }); return out } /* View from here: the Earth's disc as the satellite sees it (the engine's own camera) is the occluder */ for (const b of bodies()) { const dx = b.p[0] - ps.pos[0], dy = b.p[1] - ps.pos[1], dz = b.p[2] - ps.pos[2], d = Math.hypot(dx, dy, dz), lim = CB.limbAngle(b.r, d); if (lim > 0) out.push({ c: [dx / d, dy / d, dz / d], lim }) } return out }
  const drawOv = (w: number, h: number, fig: ResolvedFigure | null, line: number[] | null) => {
    const figOn = !!fig && isE()
    if (!figOn && !line) { if (ovOn) { og.clearRect(0, 0, ov.width, ov.height); ovOn = false } return }
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    if (ov.width !== Math.round(w * dpr) || ov.height !== Math.round(h * dpr)) { ov.width = Math.round(w * dpr); ov.height = Math.round(h * dpr); ov.style.width = `${w}px`; ov.style.height = `${h}px` }
    og.setTransform(dpr, 0, 0, dpr, 0, 0); og.clearRect(0, 0, w, h); ovOn = true
    // C2d 4: the thin line from the selected star to the focused body (the Sun in the system view): 1.5 px, white at 0.35, no label
    if (line) { og.lineWidth = 1.5; og.strokeStyle = 'rgba(255,255,255,0.35)'; og.lineCap = 'butt'; og.beginPath(); og.moveTo(line[0], line[1]); for (let k = 2; k < line.length; k += 2) og.lineTo(line[k], line[k + 1]); og.stroke() }
    if (!figOn) return
    // every segment that reaches the screen is drawn: its ends are taken to the near plane when one is behind the camera
    // C3h item 0: the parts of the figure behind a body's disc (the Earth seen from a satellite or from the Earth view; the same bodies the names already hide behind) are drawn dashed and fainter (conbehind.ts, loaded the first time it is needed)
    const qi = qInv(), t = tanF(), asp = w / h, A = new THREE.Vector3(), B = new THREE.Vector3(), E = 0.02, segs: number[][] = [], faint: number[][] = []
    const occ = CB ? occluders() : [], a0 = new THREE.Vector3(), b0 = new THREE.Vector3()
    if (!CB) void import('./conbehind').then((m) => { CB = m; c.redraw() })
    const one = (P: THREE.Vector3, Q: THREE.Vector3, out: number[][]) => {
      A.copy(P).applyQuaternion(qi); B.copy(Q).applyQuaternion(qi)
      if (A.z > -E && B.z > -E) return
      if (A.z > -E) A.lerp(B, (-E - A.z) / (B.z - A.z)); else if (B.z > -E) B.lerp(A, (-E - B.z) / (A.z - B.z))
      out.push([(A.x / -A.z / (t * asp) * 0.5 + 0.5) * w, (-A.y / -A.z / t * 0.5 + 0.5) * h, (B.x / -B.z / (t * asp) * 0.5 + 0.5) * w, (-B.y / -B.z / t * 0.5 + 0.5) * h])
    }
    let blockedLen = 0, totalLen = 0, totalRuns = 0
    for (let k = 0; k + 1 < fig!.segments.length; k += 2) {
      const s0 = fig!.segments[k], s1 = fig!.segments[k + 1]; if (s0 >= cap || s1 >= cap) continue
      a0.set(pos[s0 * 3], pos[s0 * 3 + 1], pos[s0 * 3 + 2]).normalize(); b0.set(pos[s1 * 3], pos[s1 * 3 + 1], pos[s1 * 3 + 2]).normalize()
      if (!CB || !occ.length) { one(a0, b0, segs); continue }
      const r = CB.splitSegment([a0.x, a0.y, a0.z], [b0.x, b0.y, b0.z], occ); blockedLen += r.blocked; totalLen += r.total; totalRuns += r.runs.length
      if (!r.blocked) { one(a0, b0, segs); continue } // (nothing of this segment is behind a disc: drawn exactly as before)
      for (const run of r.runs) for (let m = 0; m + 1 < run.pts.length; m++) one(v3.set(...run.pts[m]), tmpB.set(...run.pts[m + 1]), run.blocked ? faint : segs)
    }
    if (import.meta.env.DEV) (window as unknown as { __conBehind?: unknown }).__conBehind = { blockedDeg: (blockedLen * 180) / Math.PI, totalDeg: (totalLen * 180) / Math.PI, pct: totalLen ? (100 * blockedLen) / totalLen : 0, occluders: occ.length, occ: occ.map((o) => [...o.c, o.lim]), runs: totalRuns }
    if (import.meta.env.DEV) (window as unknown as { __ovSegs?: unknown }).__ovSegs = { n: segs.length, faint: faint.length, sum: segs.reduce((q, g) => q + g[0] * 1.1 + g[1] * 1.3 + g[2] * 1.7 + g[3] * 1.9, 0), occ: occ.length }
    og.save(); og.beginPath(); og.rect(0, HEAD, w, h - HEAD); og.clip() // (nothing under the header)
    og.lineCap = 'round'
    const strokeAll = (list: number[][], lw: number, col: string, dash: number[]) => { // (the visible parts: one subpath per segment exactly as before; the dashed ones run on along a polyline so the pattern continues)
      og.setLineDash(dash); og.lineWidth = lw; og.strokeStyle = col; og.beginPath(); let ex = NaN, ey = NaN
      for (const g of list) { if (!dash.length || Math.abs(g[0] - ex) > 0.01 || Math.abs(g[1] - ey) > 0.01) og.moveTo(g[0], g[1]); og.lineTo(g[2], g[3]); ex = g[2]; ey = g[3] }
      og.stroke()
    }
    if (faint.length && CB) for (const p of [CB.BLOCKED.halo, CB.BLOCKED.core]) strokeAll(faint, p.width, p.colour, CB.BLOCKED.dash)
    for (const [lw, col] of [[5, 'rgba(5,7,13,0.85)'], [2, '#ffffff']] as const) strokeAll(segs, lw, col, [])
    og.setLineDash([]); og.restore()
  }
  const frame = (off = false) => {
    if (off) { ring.hidden = true; for (const l of labels) l.e.hidden = true; return } // the Earth engine is showing: its own sky; no names or ring of ours over it
    const s = size(), w = s.x, h = s.y
    syncHi()
    let sp: [number, number] | null = null
    if (sel >= 0) { const p = toPx(new THREE.Vector3(pos[sel * 3], pos[sel * 3 + 1], pos[sel * 3 + 2]).normalize(), w, h); ring.hidden = !p; sp = p ? [p[0], p[1]] : null; if (p) ring.style.transform = `translate(${p[0].toFixed(1)}px, ${p[1].toFixed(1)}px)` }
    lastRing = sp
    // C2d 4, C3b2 2: the line to the Sun, in the views that pan (not the Earth engine's)
    let line: number[] | null = null
    const ps = c.pose?.()
    if (sel >= 0 && ps && !isE()) { const qi = qInv(), dir = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).normalize().applyQuaternion(qi).toArray(); line = arcLine(dir(pos[sel * 3], pos[sel * 3 + 1], pos[sel * 3 + 2]), dir(-ps.pos[0], -ps.pos[1], -ps.pos[2]), w, h, tanF()) } // C3b3 4: the line joins the star to the SUN along the shorter great-circle arc, from every angle (the Sun behind the camera too)
    if (import.meta.env.DEV) (window as unknown as { __starLine?: unknown }).__starLine = line && { pts: line, w, h }
    const t0 = import.meta.env.DEV ? performance.now() : 0
    drawOv(w, h, sel >= 0 ? figOf(sel) : null, line)
    if (import.meta.env.DEV) { const o = ((window as unknown as { __ovCost?: { n: number; sum: number; max: number } }).__ovCost ??= { n: 0, sum: 0, max: 0 }), dt = performance.now() - t0; o.n++; o.sum += dt; o.max = Math.max(o.max, dt) }
    const selFig = sel >= 0 ? figOf(sel) : null
    const selLab = selFig ? labels.find((l) => l.fig.index === selFig.index) : undefined
    lastCover = selFig && selFig.segments.length ? cover(selFig, w, h, selLab?.centre) : null
    // C2d 2: the card says what is not on screen (nothing when all of it is)
    setHint(sel < 0 || !figures ? '' : !selFig || !selFig.segments.length ? 'No figure drawn for this constellation' : !lastCover || lastCover.pct >= 99.9 ? '' : lastCover.pct < 0.05 ? `${conName} is off screen. Zoom out or drag to find it.` : `${conName} continues off screen. Zoom out to see all of it.`)
    for (const l of labels) {
      const mine = selFig?.index === l.fig.index, show = conOn || mine
      let p = show && con && (mine || con.labelAllowedAtFov(l.extent, c.bcam.fov)) ? toPx(l.centre, w, h) : null
      if (mine && (!p || p[0] < 0 || p[1] < HEAD || p[0] > w || p[1] > h) && lastCover?.label) p = [lastCover.label[0], lastCover.label[1] + 10] // C2d 2: the centre is off screen: the name goes at the on-screen part of the figure nearest to it
      l.e.hidden = !p || p[0] < 0 || p[1] < HEAD || p[0] > w || p[1] > h || (!mine && (behindDisc(p[0], p[1], w, h) || (!!eDisc && l.centre.angleTo(eDisc.d) < eDisc.a + 0.03)))
      l.e.classList.toggle('is-sel', mine)
      if (p && !l.e.hidden) l.e.style.transform = `translate(${p[0].toFixed(0)}px, ${p[1].toFixed(0)}px)`
    }
  }
  /** A click or tap at (x, y) css px: the nearest star under it is selected (true), or the star selection is dropped (false). */
  const tap = (px: number, py: number, type: string) => {
    const s = size(), cam = c.bcam
    const ray = new THREE.Vector3((px / s.x) * 2 - 1, -((py / s.y) * 2 - 1), 0.5).unproject(cam).normalize()
    const lim = STAR_LOOK_DEFAULT.limitOffset * wideLimitWeight(cam.fov)
    const r = pickStarScored(pos, cat.mag, cap, [ray.x, ray.y, ray.z], cam.fov, s.y, type === 'mouse' ? STAR_PICK_PX.mouse : PICK_TOUCH, R, 12, lim)
    if (r.index >= 0) { select(r.index); return true }
    clear(); return false
  }
  // The Earth view: the engine's box takes the clicks, so a click there that is not on a satellite (earthsat.ts marks one with box.dataset.pick) and is not a drag is offered to the stars.
  let d0: [number, number] | null = null
  const onDown = (e: PointerEvent) => { d0 = [e.clientX, e.clientY] }
  const onUp = (e: PointerEvent) => {
    const box = (e.target as Element | null)?.closest?.('.sp2-engine') as HTMLElement | null
    if (!box || !d0 || box.dataset.pick || Math.hypot(e.clientX - d0[0], e.clientY - d0[1]) > 8) return
    const r = view.renderer.domElement.getBoundingClientRect(); tap(e.clientX - r.left, e.clientY - r.top, e.pointerType)
  }
  host.addEventListener('pointerdown', onDown); host.addEventListener('pointerup', onUp)
  label()
  return {
    tap, frame, clear, select, setEarth, repos, goTo: (i: number) => { void loadFigures().then(() => { aimAt(i); select(i) }) }, load, loadFigures, announce, label,
    get selected() { return sel },
    dispose() { host.removeEventListener('pointerdown', onDown); host.removeEventListener('pointerup', onUp); host.removeEventListener('sp2-bodysel', onBody); host.removeEventListener('sp2-cardopen', onOpen); host.removeEventListener('sp2-cardclose', onClose); host.removeEventListener('sp2-note', onNote); window.removeEventListener('keydown', onKey); mo.disconnect(); cancelPan(); host.removeEventListener('sp2-viewcam', onVc); document.removeEventListener('pointerdown', onOut, true); avoid.dispose(); host.removeEventListener('sp2-dropopen', onDrop); bar.remove(); findBtn.remove(); findBox.remove(); ov.remove(); ring.remove(); card.remove(); sr.remove(); for (const l of labels) l.e.remove(); lines?.geometry.dispose(); hi.geometry.dispose() },
    /** DEV (the gate): what the tools know now */
    state: () => ({ sel, details: !!details, names: !!names, figures: figures?.length ?? 0, conOn, ringHidden: ring.hidden, cardHidden: card.hidden, hiVisible: hi.visible, hiFigure: hiFig, selFigure: sel >= 0 ? (figOf(sel)?.index ?? null) : null, cover: lastCover ? Math.round(lastCover.pct * 10) / 10 : null, box: lastCover?.box ?? null, ring: lastRing, hipOf: sel >= 0 && details && old ? old[0].recordAt(details, sel).hip : null, figSegs: sel >= 0 && figOf(sel) ? figOf(sel)!.segments.length / 2 : null, hint: hintText, figStats: figures?.map((f) => [f.abbr, f.segments.length / 2, f.missing.length]) ?? null }),
  }
}
