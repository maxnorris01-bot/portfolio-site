// Mounts the v2 solar view into a host element: the canvas, the controller (mouse and touch through pointer events), the name label,
// the Reset and Grid buttons and the time caption. Framework-free so the page and the gate's harness mount exactly the same thing.
import { type CameraState, type FocusState, type Pose, FLIGHT_MS, FOCUS_LIMITS, clampFocus, flightPose, focusPose, orbitBy, panBy, poseOf, project, wholeSystem, zoomBy } from './camera'
import type { WebGLRenderer } from 'three'
import { createSolarView } from './view'
import { AU_KM, BODY_NAMES, computeFocusWorld, norm, sub, type Vec3 } from './world'

const PICK_PX = 12
const TAP_PX = 6

/** Mount into `host` with a renderer the caller owns (the caller disposes it after `dispose()`). */
/** `now` is the flight clock (the gate's harness passes its own; the page uses the real one). */
export type MountOptions = { now?: () => number }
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
  const reset = document.createElement('button')
  reset.type = 'button'
  reset.className = 'btn btn-secondary sp2-reset'
  reset.textContent = 'Reset view'
  const gridBtn = document.createElement('button')
  gridBtn.type = 'button'
  gridBtn.className = 'btn btn-secondary sp2-grid'
  gridBtn.textContent = 'Grid'
  gridBtn.setAttribute('aria-pressed', 'true')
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
  bar.append(focusSel, backBtn, reset, gridBtn)
  const caption = document.createElement('p')
  caption.className = 'sp2-time'
  caption.textContent = `Positions at ${time.toISOString().slice(0, 16).replace('T', ' ')} UTC`
  host.append(canvas, label, bar, caption)

  const view = createSolarView(renderer, world, pixelRatio, { bodies: true })
  let w = 1, h = 1
  const aspect = () => w / h
  let state: CameraState = wholeSystem(1)
  let labelFor: { name: string; pos: Vec3 } | null = null
  const targets = [{ name: 'Sun', pos: [0, 0, 0] as Vec3 }, ...world.planets.map((p) => ({ name: p.name as string, pos: p.pos })), { name: 'Moon', pos: world.moon!.pos }]
  const centre = (n: string): Vec3 => (n === 'Moon' ? world.moon!.pos : world.planets.find((p) => p.name === n)!.pos)
  const rAU = (n: string) => (n === 'Moon' ? world.moon!.radiusKm : world.planets.find((p) => p.name === n)!.radiusKm) / AU_KM
  // Modes: the solar view (state), a focus on a body (focus), or a flight between two poses.
  let focus: FocusState | null = null
  let flight: { from: Pose; to: Pose; kind: 'in' | 'out' | 'across'; t0: number; end: () => void } | null = null
  const handoffs: { frame: number; events: { frame: string; to: string }[] }[] = []
  let frameNo = 0
  const currentPose = (): Pose => {
    if (flight) return flightPose(flight.from, flight.to, Math.min(1, (now() - flight.t0) / FLIGHT_MS), flight.kind)
    return focus ? focusPose(focus, centre(focus.body), rAU(focus.body)) : poseOf(state)
  }
  const syncUi = () => {
    backBtn.hidden = !(focus || (flight && flight.kind !== 'out'))
    focusSel.value = focus ? focus.body : ''
  }

  let frame = 0
  const draw = () => {
    if (frame) cancelAnimationFrame(frame)
    frame = 0
    let more = false
    if (flight && now() - flight.t0 >= FLIGHT_MS) { const f = flight; flight = null; f.end(); syncUi() } else if (flight) more = true
    const pose = currentPose()
    view.render(pose)
    frameNo++
    if (view.events.length) handoffs.push({ frame: frameNo, events: view.events.map((e) => ({ ...e })) })
    if (more) request()
    const at = labelFor && project(pose, labelFor.pos, w, h)
    if (labelFor && at && at[0] >= 0 && at[0] <= w && at[1] >= 0 && at[1] <= h) {
      label.hidden = false
      label.textContent = labelFor.name
      label.style.transform = `translate(${Math.round(at[0] + 10)}px, ${Math.round(at[1] - 10)}px)`
    } else label.hidden = true
  }
  const request = () => { if (!frame) frame = requestAnimationFrame(draw) }
  const set = (s: CameraState) => { state = s; request() }
  /** Fly to a body and stay focused on it, 1.1 radii from its centre (0.1 radii above the surface), on the side the camera comes from. */
  const focusOn = (name: string) => {
    if (!(BODY_NAMES as readonly string[]).includes(name) || (focus && focus.body === name && !flight)) return
    const from = currentPose(), d = norm(sub(from.pos, centre(name)))
    const el = Math.asin(Math.max(-1, Math.min(1, d[1]))), az = Math.atan2(d[2], d[0])
    const to = clampFocus({ body: name, dist: FOCUS_LIMITS.landDist, az, el })
    const kind = focus || (flight && flight.kind !== 'out') ? 'across' : 'in'
    focus = null
    flight = { from, to: focusPose(to, centre(name), rAU(name)), kind, t0: now(), end: () => { focus = to } }
    syncUi()
    request()
  }
  /** Fly back to the whole-system view. */
  const back = () => {
    if (!focus && !flight) return
    const from = currentPose(), whole = wholeSystem(aspect())
    focus = null
    flight = { from, to: poseOf(whole), kind: 'out', t0: now(), end: () => { state = whole } }
    syncUi()
    request()
  }

  const resize = () => {
    const r = host.getBoundingClientRect()
    const nw = Math.max(1, Math.round(r.width)), nh = Math.max(1, Math.round(r.height))
    const first = w === 1 && h === 1
    w = nw; h = nh
    view.setSize(w, h)
    if (first) state = wholeSystem(aspect())
    request()
  }
  const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resize)
  ro?.observe(host)
  resize()

  const pick = (x: number, y: number) => {
    const pose = poseOf(state)
    let best: (typeof targets)[number] | null = null, bd = PICK_PX
    for (const t of targets) { const p = project(pose, t.pos, w, h); if (p) { const d = Math.hypot(p[0] - x, p[1] - y); if (d < bd) { bd = d; best = t } } }
    return best
  }
  const local = (e: { clientX: number; clientY: number }) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] as const }

  // Pointers: one drags (turn, or pan with shift or the right button), two pinch (zoom) and move together (pan).
  const pointers = new Map<number, { x: number; y: number; type: string }>()
  let down: { x: number; y: number; moved: number; pan: boolean } | null = null
  const onDown = (e: PointerEvent) => {
    canvas.setPointerCapture(e.pointerId)
    const [x, y] = local(e)
    pointers.set(e.pointerId, { x, y, type: e.pointerType })
    down = pointers.size === 1 ? { x, y, moved: 0, pan: e.shiftKey || e.button === 2 } : null
    e.preventDefault()
  }
  const onMove = (e: PointerEvent) => {
    const [x, y] = local(e)
    const p = pointers.get(e.pointerId)
    if (!p) {
      if (e.pointerType === 'mouse') { const t = pick(x, y); if (t?.name !== labelFor?.name) { labelFor = t; request() } }
      return
    }
    if (pointers.size === 1 && down) {
      const dx = x - p.x, dy = y - p.y
      down.moved += Math.hypot(dx, dy)
      if (flight) { p.x = x; p.y = y; return }
      if (focus) { focus = clampFocus({ ...focus, az: focus.az + dx * 0.005, el: focus.el + dy * 0.005 }); request() }
      else set(down.pan ? panBy(state, dx, dy, h, aspect()) : orbitBy(state, dx, dy, aspect()))
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()]
      const before = { mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, span: Math.hypot(a.x - b.x, a.y - b.y) }
      p.x = x; p.y = y
      const after = { mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, span: Math.hypot(a.x - b.x, a.y - b.y) }
      if (flight) return
      if (focus) { if (before.span > 0 && after.span > 0) focus = clampFocus({ ...focus, dist: focus.dist * (before.span / after.span) }); request(); return }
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
    if (p && down && down.moved < TAP_PX) {
      // A click or tap on a marker: its name (taps show the label; the mouse already shows it on hover) and, for a body, a flight to it.
      const t = pick(p.x, p.y)
      if (p.type !== 'mouse') labelFor = t
      if (t && t.name !== 'Sun') focusOn(t.name)
      request()
    }
    if (!pointers.size) down = null
  }
  const onLeave = (e: PointerEvent) => { if (e.pointerType === 'mouse' && !pointers.size && labelFor) { labelFor = null; request() } }
  const onWheel = (e: WheelEvent) => {
    e.preventDefault()
    const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * h : e.deltaY
    if (flight) return
    if (focus) { focus = clampFocus({ ...focus, dist: focus.dist * Math.exp(dy * 0.001) }); request(); return }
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
  const onReset = () => { focus = null; flight = null; syncUi(); set(wholeSystem(aspect())) }
  const onFocus = () => { if (focusSel.value) focusOn(focusSel.value) }
  const onGrid = () => {
    view.setLayers({ grid: !view.layers.grid })
    gridBtn.setAttribute('aria-pressed', String(view.layers.grid))
    request()
  }
  reset.addEventListener('click', onReset)
  gridBtn.addEventListener('click', onGrid)
  focusSel.addEventListener('change', onFocus)
  backBtn.addEventListener('click', back)

  return {
    view,
    get state() { return state },
    /** PR 3: the focus (null in the solar view), whether a flight is running, the hand-off log, and the focus and back actions. */
    get focus() { return focus },
    get flying() { return !!flight },
    handoffs,
    focusOn,
    back,
    pose: currentPose,
    /** Focus on a body at a distance (radii) at once, without a flight. */
    focusAt(name: string, dist: number) { const t = currentPose(), d = norm(sub(t.pos, centre(name))); flight = null; focus = clampFocus({ body: name, dist, az: Math.atan2(d[2], d[0]), el: Math.asin(Math.max(-1, Math.min(1, d[1]))) }); syncUi(); request() },
    /** Turn the focus view about the body (radians). */
    turn(dAz: number) { if (focus) { focus = { ...focus, az: focus.az + dAz }; request() } },
    get size() { return { w, h } },
    /** Draw now (the harness's frame loop); the page draws on demand. */
    draw,
    setState: set,
    dispose() {
      if (frame) cancelAnimationFrame(frame)
      ro?.disconnect()
      reset.removeEventListener('click', onReset)
      gridBtn.removeEventListener('click', onGrid)
      focusSel.removeEventListener('change', onFocus)
      backBtn.removeEventListener('click', back)
      view.dispose()
      host.replaceChildren()
    },
  }
}
