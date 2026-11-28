// Mounts the v2 solar view into a host element: the canvas, the controller (mouse and touch through pointer events), the name label,
// the Reset and Grid buttons and the time caption. Framework-free so the page and the gate's harness mount exactly the same thing.
import { type CameraState, orbitBy, panBy, poseOf, project, wholeSystem, zoomBy } from './camera'
import type { WebGLRenderer } from 'three'
import { createSolarView } from './view'
import { computeWorld, type Vec3 } from './world'

const PICK_PX = 12
const TAP_PX = 6

/** Mount into `host` with a renderer the caller owns (the caller disposes it after `dispose()`). */
export function mountSolarView(host: HTMLElement, renderer: WebGLRenderer, time: Date, pixelRatio = Math.min(window.devicePixelRatio || 1, 2)) {
  const world = computeWorld(time)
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
  bar.append(reset, gridBtn)
  const caption = document.createElement('p')
  caption.className = 'sp2-time'
  caption.textContent = `Positions at ${time.toISOString().slice(0, 16).replace('T', ' ')} UTC`
  host.append(canvas, label, bar, caption)

  const view = createSolarView(renderer, world, pixelRatio)
  let w = 1, h = 1
  const aspect = () => w / h
  let state: CameraState = wholeSystem(1)
  let labelFor: { name: string; pos: Vec3 } | null = null
  const targets = [{ name: 'Sun', pos: [0, 0, 0] as Vec3 }, ...world.planets.map((p) => ({ name: p.name as string, pos: p.pos }))]

  let frame = 0
  const draw = () => {
    if (frame) cancelAnimationFrame(frame)
    frame = 0
    const pose = poseOf(state)
    view.render(pose)
    const at = labelFor && project(pose, labelFor.pos, w, h)
    if (labelFor && at && at[0] >= 0 && at[0] <= w && at[1] >= 0 && at[1] <= h) {
      label.hidden = false
      label.textContent = labelFor.name
      label.style.transform = `translate(${Math.round(at[0] + 10)}px, ${Math.round(at[1] - 10)}px)`
    } else label.hidden = true
  }
  const request = () => { if (!frame) frame = requestAnimationFrame(draw) }
  const set = (s: CameraState) => { state = s; request() }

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
      set(down.pan ? panBy(state, dx, dy, h, aspect()) : orbitBy(state, dx, dy, aspect()))
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()]
      const before = { mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, span: Math.hypot(a.x - b.x, a.y - b.y) }
      p.x = x; p.y = y
      const after = { mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, span: Math.hypot(a.x - b.x, a.y - b.y) }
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
    if (p && down && down.moved < TAP_PX && p.type !== 'mouse') { labelFor = pick(p.x, p.y); request() }
    if (!pointers.size) down = null
  }
  const onLeave = (e: PointerEvent) => { if (e.pointerType === 'mouse' && !pointers.size && labelFor) { labelFor = null; request() } }
  const onWheel = (e: WheelEvent) => {
    e.preventDefault()
    const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * h : e.deltaY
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
  const onReset = () => set(wholeSystem(aspect()))
  const onGrid = () => {
    view.setLayers({ grid: !view.layers.grid })
    gridBtn.setAttribute('aria-pressed', String(view.layers.grid))
    request()
  }
  reset.addEventListener('click', onReset)
  gridBtn.addEventListener('click', onGrid)

  return {
    view,
    get state() { return state },
    get size() { return { w, h } },
    /** Draw now (the harness's frame loop); the page draws on demand. */
    draw,
    setState: set,
    dispose() {
      if (frame) cancelAnimationFrame(frame)
      ro?.disconnect()
      reset.removeEventListener('click', onReset)
      gridBtn.removeEventListener('click', onGrid)
      view.dispose()
      host.replaceChildren()
    },
  }
}
