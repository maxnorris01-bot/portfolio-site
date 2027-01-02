// Mounts the v2 solar view into a host element: the canvas, the controller (mouse and touch through pointer events), the name label,
// the Back and Show moons buttons and the time caption. Framework-free so the page and the gate's harness mount exactly the same thing.
import { type CameraState, type FocusState, type Pose, FLIGHT_MS, FOCUS_LIMITS, flightMs, lockPlan, lockPose, lockAt, type LockPlan, clampFocus, clampState, flightPose, landingDistance, moonFitDistance, zoomInLimit, focusPose, orbitBy, panBy, poseOf, project, wholeSystem, zoomBy } from './camera'
import type { WebGLRenderer } from 'three'
import { createSolarView, MARKER_PX, SUN_MARKER_PX } from './view'
import { AU_KM, BODY_NAMES, add, SUN_RADIUS_AU, computeFocusWorld, computeSatellites, len, mul, norm, sub, type Vec3 } from './world'
import { EARTH_LOOK, HANDOFF_IN, createEarthHandoff } from './earthhandoff'
import { PLANET_TEXTURES, RING_TEXTURE, loadPlanetTexture, loadRingTexture } from './textures'
import { loadObjects } from '../globe/data'
import { createTopNav } from './topnav'
import { softLambert } from './look'
import { createLabels } from './labels'
import { onSettings, settings } from './settings'

const TAP_PX = 6

/** Mount into `host` with a renderer the caller owns (the caller disposes it after `dispose()`). */
/** `now` is the flight clock (the gate's harness passes its own; the page uses the real one). */
/** `earthHandoff` (default true): Earth's close view is the existing globe engine (PR 4); the gate turns it off to keep PR 3's checks. */
/** `textures` (default true): real planet textures, loaded lazily on focus (PR 5); the gate turns them off for PR 3's placeholder checks. */
/** `topNav` (default false): L1's top navigation row of chips with an info panel replaces the focus drop-down (the page turns it on; the gate's harness keeps the drop-down). */
export type MountOptions = { now?: () => number; earthHandoff?: boolean; textures?: boolean; topNav?: boolean }
export function mountSolarView(host: HTMLElement, renderer: WebGLRenderer, time: Date, pixelRatio = Math.min(window.devicePixelRatio || 1, 2), opts: MountOptions = {}) {
  const world = computeFocusWorld(time)
  const now = opts.now ?? (() => performance.now())
  const canvas = renderer.domElement
  canvas.className = 'sp2-canvas'
  const label = document.createElement('div')
  label.className = 'sp2-label'
  label.hidden = true
  const bar = document.createElement('div')
  bar.className = 'sp2-bar'
  // PR 3: the focus list (9 bodies) and the Back button.
  const focusSel = document.createElement('select')
  focusSel.className = 'sp2-focus'
  focusSel.setAttribute('aria-label', 'Focus on a body')
  const ph = document.createElement('option')
  ph.value = ''
  ph.textContent = 'Focus on…'
  ph.disabled = true
  ph.selected = true
  focusSel.append(ph, ...BODY_NAMES.map((n) => { const o = document.createElement('option'); o.value = n; o.textContent = n; return o }))
  const backBtn = document.createElement('button')
  backBtn.type = 'button'
  backBtn.className = 'btn btn-secondary sp2-back'
  backBtn.textContent = 'Back to solar system'
  backBtn.hidden = true
  // Moons A amendment 1 (M8): in the focus view of Earth and Jupiter, a button flies out to where the outermost moon orbit fits, and back.
  const moonsBtn = document.createElement('button')
  moonsBtn.type = 'button'
  moonsBtn.className = 'btn btn-secondary sp2-moons'
  moonsBtn.textContent = 'Show moons'
  moonsBtn.hidden = true
  bar.append(...(opts.topNav ? [] : [focusSel]), backBtn, moonsBtn) // L1: the top navigation row replaces the drop-down when topNav is on
  const caption = document.createElement('p')
  caption.className = 'sp2-time'
  caption.textContent = `Positions at ${time.toISOString().slice(0, 16).replace('T', ' ')} UTC`
  // A13 (T1): prefers-reduced-motion: no pan and no sweep; the picture crossfades from the start view to the arrival view in 0.4 s (a snapshot of the start view fades out over the arrival view). Restored from A12 (37dde9a).
  const calmQ = typeof matchMedia === 'undefined' ? null : matchMedia('(prefers-reduced-motion: reduce)'), CALM_MS = 400
  const xf = document.createElement('canvas')
  xf.className = 'sp2-xf'
  host.append(canvas, xf, label, bar, caption)
  if (opts.topNav) host.classList.add('sp2-has-nav')
  let nav: ReturnType<typeof createTopNav> | null = null

  const view = createSolarView(renderer, world, pixelRatio, { bodies: true })
  let w = 1, h = 1
  const aspect = () => w / h
  let state: CameraState = wholeSystem(1)
  let labelFor: { name: string; pos: Vec3 } | null | undefined = null
  // Moons A: the Moon and the Galilean moons are targets, labels and markers only while their host is the focus (moonsOn, set each draw).
  const sats = world.satellites ?? []
  const satHost = new Map(sats.map((s) => [s.name, s.host as string]))
  let moonsOn: string | null = null
  let moonMod: typeof import('./moons') | null = null
  void import('./moons').then((m) => { moonMod = m })
  // A17: the moon globes (their own lazy chunk), fetched when a moon is first flown to.
  let mg: import('./moonglobe').MoonGlobes | null = null, mgP: Promise<unknown> | null = null
  const loadMg = () => (mgP ??= import('./moonglobe').then((g) => { mg = g.createMoonGlobes({ renderer, world, time, sats, soft: softLambert, redraw: request, ...(import.meta.env.DEV ? { offsetAt: moonMod!.offsetAt, satsAt: (ms: number) => computeSatellites(new Date(ms), world.planets) } : {}) }); syncUi(); request() }))
  // A16 (C3): the moons of Mars, Saturn, Uranus and Neptune come from the pipeline's MOON files (the moons chunk), read when that planet is the focus or the flight's destination.
  const moonsRead = new Map<string, Promise<void>>(), moonHosts = () => ['Earth', 'Jupiter', ...(moonMod?.HOSTS ?? [])]
  const targets = [{ name: 'Sun', pos: [0, 0, 0] as Vec3 }, ...world.planets.map((p) => ({ name: p.name as string, pos: p.pos })), ...sats.map((s) => ({ name: s.name as string, pos: s.pos }))]
  // A17: a moon's centre and radius come from its satellite record (the globes chunk, once loaded, moves the centre with the clock).
  const moonOf = (n: string) => sats.find((s) => s.name === n)
  const centre = (n: string): Vec3 => (n === 'Sun' ? [0, 0, 0] : n === 'Moon' ? world.moon!.pos : mg?.pos(n) ?? moonOf(n)?.pos ?? world.planets.find((p) => p.name === n)!.pos)
  const rAU = (n: string) => (n === 'Sun' ? SUN_RADIUS_AU : (n === 'Moon' ? world.moon!.radiusKm : (moonOf(n) ?? world.planets.find((p) => p.name === n)!).radiusKm) / AU_KM)
  /** Earth and Jupiter land far enough back for their outermost moon orbit to fit (null for every other body). */
  const fitOf = (n: string): number | null => {
    if (!moonHosts().includes(n)) return null
    let a = 0
    for (const s of sats) if (s.host === n) for (const v of s.track) a = Math.max(a, len(v))
    return a ? moonFitDistance(a / rAU(n), w, h) : landOf(n) // (a host whose moons are not read yet: its landing distance)
  }
  const named = (t: (typeof targets)[number]) => ({ ...t, px: t.name === 'Sun' ? SUN_MARKER_PX : MARKER_PX, rAU: t.name === 'Sun' ? SUN_RADIUS_AU : (sats.find((s) => s.name === t.name)?.radiusKm ?? 0) / AU_KM || rAU(t.name), host: satHost.get(t.name) })
  // L3: always-on names (the moons' only while their host is the focus); every body's marker counts as an obstacle.
  const names = createLabels(host, targets.map(named), targets.map(named))
  /** A6 (F1): the places a name must keep clear of: the chip bar and its buttons, the panels and cards, the credit boxes and the caption (rects in the view's own pixels). */
  const keepClear = () => { const hr = host.getBoundingClientRect(); return [...host.querySelectorAll<HTMLElement>('.sp2-nav, .sp2-bar > :not([hidden]), .sp2-panel:not([hidden]), .sp2-ccard:not([hidden]), .sp2-clist:not([hidden]), .sp2-credit:not([hidden]), .sp2-skycredit, .sp2-time')].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0).map((r) => [r.left - hr.left, r.top - hr.top, r.right - hr.left, r.bottom - hr.top] as [number, number, number, number]).concat(craft?.rects() ?? []) } // (the craft glyphs and names count: a body's name keeps off them)
  // Modes: the solar view (state), a focus on a body (focus), or a flight between two poses.
  let focus: FocusState | null = null
  let flight: { from: Pose; to: Pose; kind: 'in' | 'out' | 'across' | 'direct'; t0: number; end: () => void; body?: string; fromBody?: string; dur?: number; label?: string; moons?: 'show' | 'hide'; home?: boolean; plan?: LockPlan; calm?: boolean; snap?: boolean; aim?: string } | null = null
  // PR 4: the Earth hand-off (the engine mounts once, the first time Earth is chosen).
  const satLabel = document.createElement('div')
  satLabel.className = 'sp2-satlabel'
  satLabel.hidden = true
  host.append(satLabel)
  // PR 5: the texture credit line, shown while a textured body is focused.
  const credit = document.createElement('p')
  credit.className = 'sp2-credit'
  credit.hidden = true
  host.append(credit)
  const textured = new Set<string>()
  let ringTextured = false // PR 5c
  const earth = opts.earthHandoff === false ? null : createEarthHandoff(host, time, {
    onShown: (shown) => { canvas.style.visibility = shown && !EARTH_LOOK ? 'hidden' : 'visible'; host.classList.toggle('sp2-eshown', shown); if (shown) label.hidden = true },
    onTick: () => underlay(),
    onZoomOut: () => leaveEngine(false, () => request()),
    onPickName: (name) => { satLabel.hidden = !name; satLabel.textContent = name ?? '' },
  }, now)
  const EARTH_LAND = 4
  /** A2: while the engine shows, v2 keeps drawing its own view (the sky, Earth) at the engine's pose underneath, so the sky stays and the hand-back has no jump. */
  let underKey = ''
  const underlay = () => {
    const p = earth?.pose()
    if (!p) { underKey = ''; return }
    const key = `${p.rel}|${p.up}`
    if (key === underKey) return
    underKey = key
    const c = centre('Earth'), r = rAU('Earth')
    view.setFov(40)
    view.render({ pos: [c[0] + p.rel[0] * r, c[1] + p.rel[1] * r, c[2] + p.rel[2] * r], target: c, up: p.up })
  }
  /** PR 4d: wheel and pinch stop where the disc fills the view height (or 80% of its width), for every body but Earth. */
  const zoomClamp = (s: FocusState): FocusState => { const c = clampFocus(s); return c.body === 'Earth' ? c : { ...c, dist: Math.max(c.dist, zoomInLimit(w, h)) } }
  // PR 5e amendment 2: a grabbed view may sit beyond the focus limit. There an orbit keeps the distance, zooming out stops, and zooming in
  // moves by the step's own proportion until the distance is inside the limit, where the normal clamp applies again (no snap).
  const far = (s: FocusState) => s.dist > FOCUS_LIMITS.maxDist
  const orbitClamp = (s: FocusState): FocusState => (far(s) ? { ...clampFocus(s), dist: s.dist } : clampFocus(s))
  const zoomFocus = (s: FocusState, k: number): FocusState => (!far(s) ? zoomClamp({ ...s, dist: s.dist * k }) : k >= 1 ? s : s.dist * k > FOCUS_LIMITS.maxDist ? { ...s, dist: s.dist * k } : zoomClamp({ ...s, dist: s.dist * k }))
  let linesOff = false
  /**
   * Leave the engine view: the dots ramp out, then v2 takes over at the engine's pose, focused on Earth (Back also clears the selected
   * satellite); `then` runs after the swap (round 2: the hand-back waits for the ramp, so it is asynchronous).
   */
  const leaveEngine = (clear: boolean, then: () => void) => {
    earth!.requestOut(clear, (r) => {
      if (r) {
        const d = len(r.rel), n = norm(r.rel)
        flight = null
        focus = clampFocus({ body: 'Earth', dist: d, az: Math.atan2(n[2], n[0]), el: Math.asin(Math.max(-1, Math.min(1, n[1]))) })
      }
      then()
    })
  }
  const earthBound = () => !!earth && (focus?.body === 'Earth' || (!!flight && flight.body === 'Earth'))
  const handoffs: { frame: number; events: { frame: string; to: string }[] }[] = []
  let frameNo = 0
  /** C2h 2: the point a focus looks at: its craft when it has one (its slug in `aim`), else the body's centre. */
  const fcentre = (f: FocusState): Vec3 => (f.aim && craft?.posOf(f.aim)) || centre(f.body)
  /** C2h 3: every navigation clears the selections that are not its target through this one event (the craft layer, the star card and the satellite hear it); `keep` is the slug of the craft it flies to. */
  const navClear = (keep?: string) => host.dispatchEvent(new CustomEvent('sp2-nav', { detail: { keep } }))
  const currentPose = (): Pose => {
    const fp = (host as HTMLElement & { fp?: Pose }).fp; if (fp) return fp // C3b: Fly to here drives the camera here for its pan and the first stretch of the flight
    if (flight?.calm) return flight.to
    if (flight?.plan) return lockPose(flight.from, flight.to, flight.plan, Math.max(0, now() - flight.t0))
    if (flight) return flightPose(flight.from, flight.to, Math.min(1, (now() - flight.t0) / (flight.dur ?? FLIGHT_MS)), flight.kind)
    return focus ? focusPose(focus, fcentre(focus), rAU(focus.body)) : poseOf(state)
  }
  /** The moons of a planet (or of the planet a moon goes round) are read once, when it is the focus or the flight's destination. */
  const readHost = (n: string) => { const hn = moonMod?.HOST_OF[n] ?? n; if (!moonMod?.HOSTS.includes(hn)) return; if (!moonsRead.has(hn)) moonsRead.set(hn, moonMod.read(hn, time.getTime(), centre(hn), sats, targets, satHost, (s) => view.bodies?.addSat(s), (t) => names.add(named(t)))); return moonsRead.get(hn) }
  let moonsShown = false, elBefore = 0 // M8: the toggle, and the elevation to restore on Hide moons
  /** The planet in focus, or flown to (not one being left): the craft layer shows that planet's craft. */
  const focusedBody = () => focus?.body ?? (flight && flight.kind !== 'out' ? flight.body : undefined)
  /** B5 (B1): Back is visible whenever the camera is not at the whole-system view (a focus, a flight that is not on its way home, or a free camera away from home), hidden at home and on the way home. */
  const atHome = () => { const w0 = wholeSystem(aspect()); return !focus && !flight && state.dist === w0.dist && state.az === w0.az && state.el === w0.el && !len(state.target) }
  const syncBack = () => { backBtn.hidden = !(focus || (flight ? flight.kind !== 'out' && !flight.home : !atHome())) }
  const syncUi = () => {
    if (flight && !flight.calm && calmQ?.matches) { flight.calm = true; flight.plan = undefined; flight.dur = CALM_MS } // every flight starts with a syncUi
    syncBack()
    focusSel.value = focus ? focus.body : ''
    const mb = focusedBody()
    moonsBtn.hidden = !mb || !moonHosts().includes(mb)
    if (moonsBtn.hidden) moonsShown = false
    moonsBtn.textContent = moonsShown ? 'Hide moons' : 'Show moons'
    const c = focus && textured.has(focus.body) ? PLANET_TEXTURES[focus.body as keyof typeof PLANET_TEXTURES] : undefined
    const sunC = focus?.body === 'Sun' ? view.sunPhoto : null // A3: the Sun photograph's credit, once it has loaded
    credit.hidden = !c && !sunC
    credit.textContent = sunC ?? (c ? c.credit + (focus!.body === 'Saturn' && ringTextured ? ' ' + RING_TEXTURE.credit : '') : '')
    nav?.update()
  }
  view.onSunPhoto = syncUi

  let frame = 0
  let lastFlightPose: { f: object; p: Pose } | null = null
  const draw = () => {
    applyChip()
    if (frame) cancelAnimationFrame(frame)
    frame = 0 // (before the return below: a request made while Fly to here owns the page must not stay pending, or no request after it would ever draw again: the page froze on leaving the mode)
    if (host.classList.contains('sp2-fly')) return // C3: Fly to here draws the page
    let more = false
    // A6 (F3): a flight ends when the camera has visibly settled, not when its fixed time runs out: the eased tail of a long flight moves the picture by less than a pixel for a second or more, and input
    // was ignored for all of it. Settled = the destination within 0.1% of its distance, or (under 0.5 px a frame on the target and within 0.2%).
    if (flight && !flight.calm && !(now() - flight.t0 >= (flight.dur ?? FLIGHT_MS))) {
      const pn = currentPose(), to = flight.to, dd = Math.max(len(sub(to.pos, to.target)), 1e-12), err = len(sub(pn.pos, to.pos)) / dd
      const a = project(pn, to.target, w, h, view.fov), b = lastFlightPose && lastFlightPose.f === flight ? project(lastFlightPose.p, to.target, w, h, view.fov) : null
      const px = a && b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : Infinity
      lastFlightPose = { f: flight, p: pn }
      if (err < 0.001 || (px < 0.5 && err < 0.002)) flight.t0 = -1e12 // settled: fall through to the normal end below
    } else lastFlightPose = null
    if (flight && now() - flight.t0 >= (flight.dur ?? FLIGHT_MS)) { const f = flight; flight = null; lastFlightPose = null; f.end(); syncUi() } else if (flight) more = true
    syncBack()
    const pose = currentPose()
    // PR 4: near Earth (when it is the focus or the destination) v2 eases to the engine's 40 degree view and drops its lines.
    const rE = rAU('Earth'), dE = len(sub(pose.pos, centre('Earth'))) / rE, near = earthBound()
    const k = near ? Math.min(1, Math.max(0, (Math.log(100) - Math.log(dE)) / (Math.log(100) - Math.log(30)))) : 0
    view.setFov(60 - 20 * k * k * (3 - 2 * k))
    const lk = flight?.plan ? lockAt(flight.plan, Math.max(0, now() - flight.t0)) : null // A13: [phase, progress]: the travel's progress feeds the marker growth, the hold's the targeting pulse (craft chunk)
    craft?.draw(pose, w, h, focusedBody(), flight ? { from: flight.from.target, to: flight.to.target, label: flight.label ?? '', p: lk ? (lk[0] === 2 ? lk[1] : 0) : Math.min(1, (now() - flight.t0) / (flight.dur ?? FLIGHT_MS)), hold: lk && lk[0] === 1 ? lk[1] : -1, body: flight.body, calm: !!flight.calm, fromR: len(flight.from.pos), toR: len(flight.to.pos) } : null)
    { const fx = `${focusedBody() ?? ''}|${len(flight ? flight.to.target : pose.target).toFixed(3)}`; if (host.dataset.fx !== fx) host.dataset.fx = fx } // C3d P1b: the view the star-depth effect asks (parfx.ts)
    moonMod?.lock(view.bodies?.sats, focusedBody(), lk, !!flight?.calm) // A17b U1: a moon's marker pulses in the lock and grows on the way in
    if (near && dE < 100) { if (!linesOff) { view.setLayers({ orbits: false }); linesOff = true } } else if (linesOff) { view.setLayers({ orbits: true }); linesOff = false }
    if (earth?.shown) {
      // The engine draws Earth: it follows the rest of a flight; v2 draws nothing.
      // A6 (F1): the other planets and the Sun keep their names over the engine's view too (v2's own picture of them is under it, at the engine's pose).
      const ep = earth.pose(), c0 = centre('Earth'), at = (v: Vec3) => add(c0, mul(v, rE))
      if (ep) {
        // C2g 3, 4: in View from here the Moon is a true disc (the Earth pass draws it); its name uses the same path as the planets', and its size, place and phase go to the card and the click (earthsat.ts)
        const pz = view.lastPose ?? { pos: at(ep.rel), target: at(ep.tg), up: ep.up }, fv = view.lastPose ? view.fov : ep.fov, vfh = host.classList.contains('sp2-vfh'), m = centre('Moon'), dm = sub(m, pz.pos), L = len(dm), de = sub(c0, pz.pos), r = (rAU('Moon') / L) * (h / 2 / Math.tan((fv * Math.PI) / 360)), pj = project(pz, m, w, h, fv), sn = norm(mul(m, -1)), sa = norm(mul(dm, -1)), un = norm(dm), ue = norm(de)
        if (vfh) host.dispatchEvent(new CustomEvent('sp2-moon', { detail: { x: pj?.[0], y: pj?.[1], r, d: L * AU_KM, k: (1 + sn[0] * sa[0] + sn[1] * sa[1] + sn[2] * sa[2]) / 2, a: (2 * Math.asin(rAU('Moon') / L) * 180) / Math.PI, hid: !pj || Math.acos(un[0] * ue[0] + un[1] * ue[1] + un[2] * ue[2]) < Math.asin(rE / len(de)) } }))
        names.update({ pose: pz, w, h, fov: fv, focused: 'Earth', moons: vfh ? 'Earth' : undefined, grow: vfh ? 2 * r + 8 : 0, top: host.querySelector<HTMLElement>('.sp2-nav')?.offsetHeight ?? 0, avoid: keepClear(), flip: true })
      }
      else names.hide()
      if (flight) earth.follow(mul(sub(pose.pos, centre('Earth')), 1 / rE), [0, 1, 0])
      if (EARTH_LOOK) { underKey = ''; underlay() }
      frameNo++
      if (more) request()
      return
    }
    moonsOn = moonMod?.on(focus, flight, satHost, moonHosts(), (h) => len(sub(pose.pos, centre(h))) / rAU(h)) ?? null // Moons A: moons show while their host is the focus, and in flight within 50 radii of it or to one of them
    const fbm = focusedBody()
    if (fbm && !moonsRead.has(moonMod?.HOST_OF[fbm] ?? fbm)) void readHost(fbm)?.then(request)
    view.bodies?.setMoonsFor(moonsOn)
    // Planet tails fade by the distance to the body being flown to or focused on (a flight between two bodies uses both; Back uses the one it leaves).
    // O1: orbit lines follow the focus. A planet focus (a flight to one included), a Moon focus (Earth's), and a selected craft (the planet it goes round) each allow only their own chain; the whole-system view with nothing selected shows all.
    {
      const fb = focus?.body, home = craft?.selectedHome() // a flight keeps the planet orbits' own smooth fade (the focus allows only its chain once it has landed)
      // A13 (T6): with no body focused (the system view, a flight, or a free camera) every planet's orbit line shows whatever craft is selected (the selected craft adds its own line, the craft layer's). Zoomed on a body, only that focus's chain: unchanged.
      const allow = [...(fb && fb !== 'Sun' ? [satHost.get(fb) ?? fb] : []), ...(home ? [home] : [])]
      view.setOrbitAllow(fb && fb !== 'Sun' ? allow : null)
    }
    view.setTailTargets(flight ? [flight.body, flight.kind === 'out' ? undefined : flight.fromBody].filter((x): x is string => !!x) : focus ? [focus.body] : [])
    view.setDimOthers(moonsShown && focus && !flight && moonsOn ? focus.body : null) // Show moons: the other planets' orbit lines drop to 0.05
    if (flight?.calm && !flight.snap) { flight.snap = true; view.render(flight.from); xf.width = canvas.width; xf.height = canvas.height; xf.getContext('2d')?.drawImage(canvas, 0, 0) } // the start view, kept for the crossfade
    xf.style.opacity = flight?.calm ? String(Math.max(0, 1 - (now() - flight.t0) / CALM_MS)) : '0'
    view.render(pose)
    const fm = focusedBody(); if (fm && mg) mg.draw(pose, fm, w, h, view.fov)
    craft?.shells(pose, w, h)
    if (near && earth && dE <= HANDOFF_IN && !(flight && (flight.kind === 'out' || flight.moons === 'show'))) {
      if (earth.ready()) earth.handIn(mul(sub(pose.pos, centre('Earth')), 1 / rE), [0, 1, 0])
      else more = true // keep v2's placeholder Earth until the engine is ready
    }
    frameNo++
    if (view.events.length) handoffs.push({ frame: frameNo, events: view.events.map((e) => ({ ...e })) })
    if (more) request()
    const navEl = host.querySelector<HTMLElement>('.sp2-nav')
    names.update({ pose, w, h, fov: view.fov, moons: moonsOn, hovered: labelFor?.name ?? null, focused: focus?.body ?? null, top: navEl ? navEl.offsetTop + navEl.offsetHeight : 0, avoid: keepClear(), flip: !!focus && focus.body !== 'Sun' })
    const at = labelFor && project(pose, labelFor.pos, w, h, view.fov)
    if (labelFor && at && at[0] >= 0 && at[0] <= w && at[1] >= 0 && at[1] <= h) {
      label.hidden = false
      label.textContent = labelFor.name
      label.style.transform = `translate(${Math.round(at[0] + 10)}px, ${Math.round(at[1] - 10)}px)`
    } else label.hidden = true
  }
  const request = () => { if (!frame) frame = requestAnimationFrame(draw) }
  const offSettings = onSettings(request)
  import('./backdrop').then((m) => m.sky(view, host, request, settings, currentPose, (az, el) => { if (earth?.shown || host.classList.contains('sp2-flysel')) return false; if (focus) focus = orbitClamp({ ...focus, az, el }); else state = { ...state, az, el }; request(); return true })) // L2: the star backdrop, after the page is up
  // PR 6 Stage B: the craft layer (its own lazy chunk): markers, find list and info card. `fly` is a flight to a free-camera state (the planets' flight, ending in that state).
  let craft: { draw(pose: Pose, w: number, h: number, focused?: string, fl?: { from: Vec3; to: Vec3; label: string; p: number; hold: number; body?: string; calm: boolean; fromR: number; toR: number } | null): void; shells(pose: Pose, w: number, h: number): void; tap(x: number, y: number, type: string, planet?: unknown): boolean; selectedHome(): string | null | undefined; posOf(slug: string): Vec3 | null; rects(): [number, number, number, number][] } | null = null
  const fly = (s: CameraState, label?: string, keep?: string): void => {
    if (earth?.shown) return leaveEngine(false, () => fly(s, label, keep))
    navClear(keep)
    const from = currentPose(); const kind = 'direct' // O2: a flight to a craft goes straight at it with the log distance falling steadily (the 'in' flight, built for a planet's disc, spends its first third moving the look-at point)
    const to = poseOf(s), travel = flightMs(len(sub(to.pos, from.pos))), plan = lockPlan(from, to, travel); focus = null; flight = { from, to, kind, t0: now(), end: () => { state = s }, dur: plan.total, plan, label }; syncUi(); request()
  }
  void import('./craft').then((m) => { craft = m.craft({ host, view, fly, focusOn, back, request, project, clampState, now }) })
  // The chip bar's size, font and alignment are CSS variables set from the settings (changes redraw through `request`).
  let chipKey = ''
  const applyChip = () => {
    const c = settings.chip, key = `${c.scale}|${c.font}|${c.align}`
    if (key === chipKey) return
    chipKey = key
    host.style.setProperty('--sp2-chip-scale', String(c.scale)); host.style.setProperty('--sp2-chip-font', c.font + 'px')
    host.style.setProperty('--sp2-chip-justify', c.align === 'center' ? 'safe center' : c.align === 'right' ? 'flex-end' : 'flex-start')
  }
  const set = (s: CameraState) => { state = s; request() }
  const landOf = (n: string) => (n === 'Earth' ? (earth ? EARTH_LAND : FOCUS_LIMITS.landDist) : landingDistance(w, h)) // PR 4d, unchanged
  /** Fly to a body and stay focused on it, 1.1 radii from its centre (0.1 radii above the surface), on the side the camera comes from. */
  const focusOn = (name: string, aim?: string) => {
    if (moonMod && moonMod.HOST_OF[name] && !satHost.has(name)) return void readHost(name)?.then(() => satHost.has(name) && focusOn(name, aim)) // A17: a table moon is known once its host's table is read
    if ((name !== 'Sun' && !(BODY_NAMES as readonly string[]).includes(name) && !satHost.has(name)) || (focus && focus.body === name && !flight && !(aim && focus.aim !== aim))) return
    if (earth?.shown) return leaveEngine(true, () => focusOn(name, aim))
    navClear(aim) // C2h 3
    if (moonOf(name)) void loadMg()
    const from = currentPose(), tc = aim ? craft?.posOf(aim) ?? centre(name) : centre(name), d = norm(sub(from.pos, tc)), same = !!focus && focus.body === name && !flight // C2h 2: a craft of the body: the camera looks at the craft; from another view it lands at the body's own landing distance, from the same body the distance stays
    const el = Math.asin(Math.max(-1, Math.min(1, d[1]))), az = Math.atan2(d[2], d[0])
    if (name === 'Earth' && earth) void earth.ensure(() => loadObjects('current'))
    if (opts.textures !== false && PLANET_TEXTURES[name as keyof typeof PLANET_TEXTURES]) {
      void loadPlanetTexture(name as keyof typeof PLANET_TEXTURES).then((tex) => {
        if (!tex || textured.has(name)) return
        view.bodies?.setTexture(name as keyof typeof PLANET_TEXTURES, tex)
        textured.add(name)
        syncUi()
        request()
      })
    }
    // PR 5c: Saturn's real rings, lazily with Saturn; a failed load keeps the flat ring.
    if (opts.textures !== false && name === 'Saturn' && !ringTextured) {
      void loadRingTexture().then((tex) => {
        if (!tex || ringTextured) return
        view.bodies?.setRingTexture(tex, RING_TEXTURE.r0Km, RING_TEXTURE.r1Km)
        ringTextured = true
        syncUi()
        request()
      })
    }
    // PR 4d: every body lands with its disc filling half the view height (never wider than 80% of the view).
    moonsShown = false
    const to = clampFocus({ body: name, dist: same ? focus!.dist : landOf(name), az: same ? focus!.az : az, el: same ? focus!.el : el, aim })
    const fromBody = focus?.body ?? (flight && flight.kind !== 'out' ? flight.body : undefined) // PR 5e: a flight from Earth is not grabbed
    const kind = 'direct' // B3 (N1): straight at the new target. P2: from a free camera too (the 'in' path slid the look-at point and looked away from the destination for a good part of the flight); the Earth hand-off still runs on the pose it is handed
    focus = null
    const toP = focusPose(to, fcentre(to), rAU(name))
    const travel = flightMs(len(sub(toP.pos, from.pos))), plan = lockPlan(from, toP, travel) // A13 (T1): target lock, then fly; A16 (E1): a flight to or from Earth is the same motion (the engine takes over at 25 radii on the way in)
    flight = { from, to: toP, kind, t0: now(), end: () => { focus = to }, body: name, fromBody, dur: plan.total, plan, label: `Flying to ${name}`, aim }
    syncUi()
    request()
  }
  /** Fly back to the whole-system view. */
  const back = (): void => {
    if (earth?.shown) return leaveEngine(true, back)
    const whole = wholeSystem(aspect())
    // B3 (N3): the System chip uses this flight too, from a free camera as well as from a focus.
    if (atHome()) return
    navClear()
    moonsShown = false
    const from = currentPose(), body = focus?.body ?? flight?.body
    focus = null
    // PR 4 iteration 1: the way back keeps its body, so leaving Earth starts at the engine's 40 degrees and eases out (first run: 60).
    const toW = poseOf(whole)
    const travel = flightMs(len(sub(toW.pos, from.pos))), plan = body ? undefined : lockPlan(from, toW, travel, 0) // A13 (T1): from a free camera or a craft the way home is lock, then fly
    flight = { from, to: toW, kind: body ? 'out' : 'direct', t0: now(), end: () => { state = whole }, body, home: true, dur: plan ? plan.total : body === 'Earth' ? undefined : travel, plan, label: 'Flying back to the whole-system view' }
    syncUi()
    request()
  }

  const resize = () => {
    const r = host.getBoundingClientRect()
    const nw = Math.max(1, Math.round(r.width)), nh = Math.max(1, Math.round(r.height))
    const first = w === 1 && h === 1, wasHome = !first && atHome() // B5: a view at home stays at home when the window is resized (so Back does not appear)
    w = nw; h = nh
    view.setSize(w, h)
    if (first || wasHome) state = wholeSystem(aspect())
    request()
  }
  const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resize)
  ro?.observe(host)
  resize()

  const pick = (x: number, y: number, ty = 'mouse') => { const pose = currentPose(); return moonMod?.pick(targets, (t) => project(pose, t.pos, w, h), satHost, moonsOn, x, y, ty !== 'mouse', settings, host) } // A17b U2: the moons' larger hit areas (the moons chunk)
  const local = (e: { clientX: number; clientY: number }) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] as const }

  // Pointers: one drags (turn, or pan with shift or the right button), two pinch (zoom) and move together (pan).
  const pointers = new Map<number, { x: number; y: number; type: string }>()
  let down: { x: number; y: number; moved: number; pan: boolean; t?: (typeof targets)[number] | null } | null = null
  const onDown = (e: PointerEvent) => {
    canvas.setPointerCapture(e.pointerId)
    const [x, y] = local(e)
    pointers.set(e.pointerId, { x, y, type: e.pointerType })
    down = pointers.size === 1 ? { x, y, moved: 0, pan: e.shiftKey || e.button === 2, t: pick(x, y, e.pointerType) } : null // A17d: what is under the pointer at the press is what a click selects (the view turns a little under a drifting pointer)
    e.preventDefault()
  }
  // A flight toward a body can be grabbed; so can the Show moons move (also at Earth, where it starts outside the hand-in), but not the move back in to Earth's hand-in.
  // A6 (F3): every flight can be grabbed (the free-camera flights to a craft, the long ones, and the way back out too); only the flights into and out of Earth's engine hand-off still run on.
  const grabbable = () => !!flight && (flight.moons === 'show' || (flight.body !== 'Earth' && flight.fromBody !== 'Earth'))
  const grab = () => {
    const pose = currentPose(), panning = !!flight!.plan && lockAt(flight!.plan, now() - flight!.t0)[0] === 0, fb = flight!.kind !== 'out' && !panning ? flight!.body : undefined // A13: mid-pan the view is not on the body yet, so it stays where it is as a free camera
    if (!fb) { // a flight with no body to focus on (to a craft, or on its way home): the camera stays where it is as a free camera
      const d = sub(pose.pos, pose.target), r = Math.max(len(d), 1e-9)
      flight = null; focus = null
      state = clampState({ target: pose.target, dist: r, az: Math.atan2(d[2], d[0]), el: Math.asin(Math.max(-1, Math.min(1, d[1] / r))), far: true }, aspect())
      syncUi(); request(); return
    }
    const body = fb, aim = flight!.aim, d = sub(pose.pos, fcentre({ body, dist: 0, az: 0, el: 0, aim })), r = len(d)
    flight = null
    focus = { body, dist: r / rAU(body), az: Math.atan2(d[2], d[0]), el: Math.asin(Math.max(-1, Math.min(1, d[1] / r))), aim } // amendment 2: no clamp
    syncUi(); request()
  }
  const onMove = (e: PointerEvent) => {
    const [x, y] = local(e)
    const p = pointers.get(e.pointerId)
    if (!p) {
      // PR 5e amendment 3: Safari can give a press to the native select popup, so the first drag after picking from the focus list arrives
      // as mouse moves with the primary button held but no pointerdown. Adopt it as a drag starting here (this move only sets the origin).
      if (e.pointerType === 'mouse' && e.buttons & 1 && !pointers.size) {
        try { canvas.setPointerCapture(e.pointerId) } catch { /* a synthetic or inactive pointer cannot be captured */ }
        pointers.set(e.pointerId, { x, y, type: e.pointerType })
        down = { x, y, moved: 0, pan: e.shiftKey }
        return
      }
      if (e.pointerType === 'mouse') { const t = pick(x, y); if (t?.name !== labelFor?.name) { labelFor = t; request() } }
      return
    }
    if (pointers.size === 1 && down) {
      const dx = x - p.x, dy = y - p.y
      down.moved += Math.hypot(dx, dy)
      // PR 5e: a drag (beyond the tap limit) during a flight toward a body grabs the camera: the flight stops where the camera is and the
      // focus becomes that pose, so the drag orbits from there. Flights back out and flights to or from Earth (the hand-off) still ignore it.
      if (flight && down.moved >= TAP_PX && grabbable()) {
        grab() // A6 (F3): the move that grabs also turns the view, so the first frame answers the drag
      }
      if (flight) { p.x = x; p.y = y; return }
      if (focus) { focus = orbitClamp({ ...focus, az: focus.az + dx * 0.005, el: focus.el + dy * 0.005 }); request() }
      else set(down.pan ? panBy(state, dx, dy, h, aspect()) : orbitBy(state, dx, dy, aspect()))
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()]
      const before = { mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, span: Math.hypot(a.x - b.x, a.y - b.y) }
      p.x = x; p.y = y
      const after = { mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, span: Math.hypot(a.x - b.x, a.y - b.y) }
      if (flight && grabbable()) grab()
      if (flight) return
      if (focus) { if (before.span > 0 && after.span > 0) focus = zoomFocus(focus, before.span / after.span); request(); return }
      let s = state
      if (before.span > 0 && after.span > 0) s = zoomBy(s, before.span / after.span, aspect())
      set(panBy(s, after.mx - before.mx, after.my - before.my, h, aspect()))
      return
    }
    p.x = x; p.y = y
  }
  const onUp = (e: PointerEvent) => {
    const p = pointers.get(e.pointerId)
    pointers.delete(e.pointerId)
    if (p && down && down.moved < (p.type === 'mouse' ? 10 : TAP_PX)) { // A17d: a mouse click may drift up to 10 px between press and release
      // A click or tap on a marker: its name (taps show the label; the mouse already shows it on hover) and, for a body, a flight to it.
      const t = craft?.tap(p.x, p.y, p.type, down.t) ? null : down.t // C1 (S4): the craft layer also offers the click to a star when neither a craft nor a planet is under it
      if (p.type !== 'mouse') labelFor = t
      if (t) nav?.select(t.name) // C1 (N1): a click selects (its info panel opens); only Navigate here flies
      request()
    }
    if (!pointers.size) down = null
  }
  const onLeave = (e: PointerEvent) => { if (e.pointerType === 'mouse' && !pointers.size && labelFor) { labelFor = null; request() } }
  const onWheel = (e: WheelEvent) => {
    e.preventDefault()
    const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * h : e.deltaY
    if (flight && grabbable()) grab() // a wheel interrupts the Show moons move
    if (flight) return
    if (focus) { focus = zoomFocus(focus, Math.exp(dy * 0.001)); request(); return }
    set(zoomBy(state, Math.exp(dy * 0.001), aspect()))
  }
  const noMenu = (e: Event) => e.preventDefault()
  canvas.addEventListener('pointerdown', onDown)
  canvas.addEventListener('pointermove', onMove)
  canvas.addEventListener('pointerup', onUp)
  canvas.addEventListener('pointercancel', onUp)
  canvas.addEventListener('pointerleave', onLeave)
  canvas.addEventListener('wheel', onWheel, { passive: false })
  canvas.addEventListener('contextmenu', noMenu)
  const onReset = (): void => { if (earth?.shown) return leaveEngine(true, onReset); navClear(); focus = null; flight = null; moonsShown = false; syncUi(); set(wholeSystem(aspect())) }
  /** M8: fly along the current direction to where the outermost moon orbit fits (tilted up to at least 25 degrees), or back to the landing distance. */
  const MOONS_MS = 1500, MOONS_EL = (25 * Math.PI) / 180
  const toggleMoons = (): void => {
    if (flight) return
    if (earth?.shown) return leaveEngine(false, toggleMoons)
    if (!focus || !moonHosts().includes(focus.body)) return
    const body = focus.body, show = !moonsShown, from = currentPose()
    if (show) elBefore = focus.el
    const to = clampFocus({ ...focus, dist: show ? fitOf(body)! : landOf(body), el: show ? Math.max(focus.el, MOONS_EL) : elBefore })
    moonsShown = show
    focus = null
    flight = { from, to: focusPose(to, fcentre(to), rAU(body)), kind: 'across', t0: now(), end: () => { focus = to }, body, dur: MOONS_MS, moons: show ? 'show' : 'hide' }
    syncUi(); request()
  }
  moonsBtn.addEventListener('click', toggleMoons)
  const onFocus = () => { if (focusSel.value) focusOn(focusSel.value) }
  focusSel.addEventListener('change', onFocus)
  backBtn.addEventListener('click', back)

  // L1: the top navigation row. A chip opens a panel; its Navigate here button calls focusOn, exactly what the drop-down did.
  if (opts.topNav) {
    nav = createTopNav({ host, bar, time, getFocused: () => focus?.body ?? (flight && flight.kind !== 'out' ? flight.body ?? null : null), navigate: focusOn, reset: back, extra: (n) => moonMod?.facts(sats, n) ?? null })
    host.addEventListener('sp2-navselect', (e) => nav?.select((e as CustomEvent<string>).detail)); host.addEventListener('sp2-navclose', () => nav?.close()) // C3j 2: View from here's tap on a planet or the Sun opens the same panel as the chips; a satellite or a star closes it
    nav.update()
  }

  const api = {
    view,
    get state() { return state },
    /** PR 3: the focus (null in the solar view), whether a flight is running, the hand-off log, and the focus and back actions. */
    get focus() { return focus },
    get flying() { return !!flight },
    /** DEV (the gates read it): the plan's phases. */
    /** DEV (A17 gates): the moon globes' clock setter (loads their chunk), and the globes once loaded. */
    handoffs,
    focusOn,
    back,
    /** The System chip's reset (the Reset view button is gone): back to the whole-system view at once. */
    reset: onReset,
    pose: currentPose,
    /** PR 4: the Earth hand-off (null when turned off). */
    earth,
    /** Focus on a body at a distance (radii) at once, without a flight. */
    focusAt(name: string, dist: number) { const t = currentPose(), d = norm(sub(t.pos, centre(name))); flight = null; focus = clampFocus({ body: name, dist, az: Math.atan2(d[2], d[0]), el: Math.asin(Math.max(-1, Math.min(1, d[1]))) }); syncUi(); request() },
    /** Turn the focus view about the body (radians). */
    turn(dAz: number) { if (focus) { focus = { ...focus, az: focus.az + dAz }; request() } },
    get size() { return { w, h } },
    /** Draw now (the harness's frame loop); the page draws on demand. */
    draw,
    setState: set,
    dispose() {
      offSettings()
      if (frame) cancelAnimationFrame(frame)
      earth?.dispose()
      nav?.dispose()
      host.classList.remove('sp2-has-nav')
      ro?.disconnect()
      moonsBtn.removeEventListener('click', toggleMoons)
      focusSel.removeEventListener('change', onFocus)
      backBtn.removeEventListener('click', back)
      view.dispose()
      host.replaceChildren()
    },
  }
  /** DEV (C3c2 W): the craft layer for the clock's hook (assigned here so that a production build carries not even the property). */
  ;(api as { craftApi?: unknown }).craftApi = () => craft // C3d B: the clock's lazy engine reads the craft layer
  if (import.meta.env.DEV) Object.assign(api, { plan: () => flight?.plan ?? null, clock: (ms: number) => loadMg().then(() => { mg!.setClock(ms); request() }), mgDev: () => mg }) // (DEV only: the gates and the clock's hook read them; assigned here so that a production build carries not even the properties)
  return api
}
