// SatPOV v2 PR 4: the Earth hand-off to the existing, unmodified GlobeEngine (Globe mode). The engine is mounted once per page visit, the
// first time Earth is chosen, in its own box over the v2 canvas; it stays hidden and paused until the hand-off. At the hand-off it is given
// v2's camera (through the fixed axes rotation), resumed, and shown inside its first render (so no frame shows neither canvas); its catalog
// dots ramp in through setColors. On the way back its camera is read, it is paused again and hidden, and v2 continues from that pose.
// The engine is imported lazily (its code stays out of the main bundle). Round 2: the return pose and texture readiness come from the
// engine's read-only getters (getCameraPose, texturesLoaded); no private field is read. On leaving, releaseContext() follows dispose().
import type { GlobeEngine } from '../globe/engine'
import type { CatalogObject } from '../globe/types'
import { axesAt } from './earthaxes'
import type { Vec3 } from './world'

export const HANDOFF_IN = 25
export const HANDOFF_OUT = 27
/** A2 (E9): true = the engine draws on a transparent canvas over v2's own sky, cross-fades, and uses thin semi-transparent dots. false = the PR 6 look (v2's sky hidden, abrupt switch). */
export const EARTH_LOOK = true
/** R1: the Earth view's satellites control, all / high orbit only (nothing below LOW_ORBIT_KM) / hidden. It applies to the satellites the engine draws only, never to the craft layer. */
export type SatMode = 'all' | 'high' | 'hidden'
export const SATELLITES_DEFAULT: SatMode = 'all'
export const LOW_ORBIT_KM = 2000
/** R2: how visible the engine's dots are, faint (the A2 look) / normal (halfway) / bright (the PR 6 look); and how long the auto-bright ease takes while a satellite is selected or viewed from. */
export type VisLevel = 'faint' | 'normal' | 'bright'
export const VISIBILITY_DEFAULT: VisLevel = 'faint'
export const AUTO_BRIGHT_MS = 300
const LEVEL_VALUE: Record<VisLevel, number> = { faint: 0, normal: 0.5, bright: 1 }
const SAT_STEPS: { mode: SatMode; long: string; short: string }[] = [{ mode: 'all', long: 'all', short: 'all' }, { mode: 'high', long: 'high orbit only', short: 'high' }, { mode: 'hidden', long: 'hidden', short: 'hidden' }]
const VIS_STEPS: VisLevel[] = ['faint', 'normal', 'bright']
/** A2 (E3, E7): the canvas fade in and out, ms (at least 600). */
export const FADE_MS = 800
// Round 2: 10 frames, eased (alpha = (k/10)^1.6): the dots' brightness grows faster than alpha at first (round 1's linear 8-frame ramp
// put 22% of the final amount in its first frame). The same ramp runs out before a hand-back, so the dots never vanish in one frame.
const RAMP_FRAMES = 10
const rampAlpha = (k: number) => Math.pow(Math.max(0, Math.min(1, k / RAMP_FRAMES)), 1.6)

export type EarthHandoff = ReturnType<typeof createEarthHandoff>

export function createEarthHandoff(host: HTMLElement, time: Date, hooks: { onShown: (shown: boolean) => void; onZoomOut: () => void; onPickName: (name: string | null) => void; onTick?: () => void }, now: () => number = () => performance.now()) {
  let axes = axesAt(time)
  const box = document.createElement('div')
  box.className = 'sp2-engine'
  box.style.visibility = 'hidden'
  host.insertBefore(box, host.firstChild?.nextSibling ?? null)
  let engine: GlobeEngine | null = null
  let objects: CatalogObject[] = []
  let catalogSet = false, framesSinceMount = 0, shown = false, paused = false, ramp = -1, disposed = false, mounting: Promise<void> | null = null
  let onFirstFrame: (() => void) | null = null
  // A requested hand-back: the dots ramp out first; the swap follows the first frame drawn with them at alpha 0.
  let outReq: { clear: boolean; done: (r: { rel: Vec3; up: Vec3 } | null) => void; n: number } | null = null
  const log: { kind: string; at: number }[] = []
  // A2: the cross-fade (time based). R1, R2: the satellites control and the visibility control (both states survive going out and back in during the page's life).
  let fade: { t0: number; from: number; to: number; dur: number } | null = null, level = 0, satMode: SatMode = SATELLITES_DEFAULT, vis: VisLevel = VISIBILITY_DEFAULT
  let dots: { t0: number; from: number; to: number } | null = null, dotLevel = LEVEL_VALUE[VISIBILITY_DEFAULT]
  const cycleBtn = (cls: string) => { const b = document.createElement('button'); b.type = 'button'; b.className = `btn btn-secondary sp2-cycle ${cls}`; b.hidden = true; host.querySelector('.sp2-bar')?.append(b); return b }
  const satBtn = EARTH_LOOK ? cycleBtn('sp2-lowtoggle') : document.createElement('button'), visBtn = EARTH_LOOK ? cycleBtn('sp2-vistoggle') : document.createElement('button')
  const label = (b: HTMLElement, name: string, shortName: string, long: string, short: string) => { b.dataset.state = long; b.setAttribute('aria-label', `${name}: ${long}`); b.innerHTML = `<span class="sp2-long">${name}: ${long}</span><span class="sp2-short">${shortName}: ${short}</span>` }
  const syncBtns = () => { const st = SAT_STEPS.find((x) => x.mode === satMode)!; label(satBtn, 'Satellites', 'Sats', st.long, st.short); label(visBtn, 'Visibility', 'Dots', vis, vis) }
  const satKm = () => (satMode === 'all' ? null : satMode === 'high' ? LOW_ORBIT_KM : Infinity)
  const applySat = () => { if (satMode === 'hidden') engine?.clearSelection(false); engine?.setLook({ hideBelowKm: satKm() }) }
  satBtn.addEventListener('click', () => { satMode = SAT_STEPS[(SAT_STEPS.findIndex((x) => x.mode === satMode) + 1) % SAT_STEPS.length].mode; syncBtns(); applySat(); if (satMode === 'hidden') hooks.onPickName(null) })
  visBtn.addEventListener('click', () => { vis = VIS_STEPS[(VIS_STEPS.indexOf(vis) + 1) % VIS_STEPS.length]; syncBtns() })
  syncBtns()
  /** R2: the level the dots should have now: bright while a satellite is selected or the Satellite or Sky view is on, else the chosen one; they ease there over AUTO_BRIGHT_MS. */
  const wantLevel = () => (engine && (engine.debugState().inspected !== null || engine.getViewMode() !== 'globe') ? 1 : LEVEL_VALUE[vis])
  const stepDots = () => {
    if (!engine) return
    const want = wantLevel()
    if (!dots && want !== dotLevel) dots = { t0: now(), from: dotLevel, to: want }
    else if (dots && dots.to !== want) dots = { t0: now(), from: dotLevel, to: want }
    if (dots) { const k = Math.min(1, (now() - dots.t0) / AUTO_BRIGHT_MS); dotLevel = dots.from + (dots.to - dots.from) * ease(k); if (k >= 1) { dotLevel = dots.to; dots = null } engine.setLook({ level: dotLevel }) }
  }
  const ease = (x: number) => x * x * (3 - 2 * x)
  const applyLevel = () => { if (!engine) return; const e = ease(level); engine.setLook({ opacity: e }); setAlpha(e) }

  const texturesReady = () => !!engine && engine.texturesLoaded()
  const setAlpha = (a: number) => { if (engine && objects.length) { const c = new Float32Array(objects.length * 4); for (let i = 0; i < objects.length; i++) { c[i * 4] = c[i * 4 + 1] = c[i * 4 + 2] = 1; c[i * 4 + 3] = a } engine.setColors(c) } }

  const onTick = () => {
    if (!engine) return
    framesSinceMount++
    if (onFirstFrame) { const f = onFirstFrame; onFirstFrame = null; f() }
    if (EARTH_LOOK) {
      if (fade) {
        const k = Math.min(1, (now() - fade.t0) / fade.dur)
        level = fade.from + (fade.to - fade.from) * k
        applyLevel()
        if (k >= 1) { fade = null; if (outReq) { const r = outReq; queueMicrotask(() => { outReq = null; r.done(handOutNow(r.clear)) }) } }
      }
      stepDots()
      hooks.onTick?.()
    } else if (outReq) {
      outReq.n--
      setAlpha(rampAlpha(outReq.n - 1))
      if (outReq.n <= 0) { const r = outReq; queueMicrotask(() => { outReq = null; r.done(handOutNow(r.clear)) }) }
    } else if (ramp >= 0 && ramp < RAMP_FRAMES) { ramp++; setAlpha(rampAlpha(ramp)) }
    // Not yet handed in: once ready, stop drawing (outside this callback: the frame re-arms itself after onTick).
    if (!shown && !paused && ready()) queueMicrotask(() => { if (!shown && engine) { engine.pause(); paused = true } })
    if (shown && !outReq && engine.debugState().cameraFromCentre >= HANDOFF_OUT) queueMicrotask(() => { if (shown && !outReq) hooks.onZoomOut() })
  }
  const ready = () => !!engine && catalogSet && framesSinceMount > 1 && texturesReady()

  const api = {
    box,
    log,
    get engine() { return engine },
    get shown() { return shown },
    get objects() { return objects },
    /** Mount the engine (once) and load the catalog; resolves when mounted (not necessarily ready). */
    ensure(load: () => Promise<{ objects: CatalogObject[] }>) {
      if (mounting) return mounting
      mounting = import('./earthengine').then(({ GlobeEngine: Engine }) => { // C1 (S2): the old engine with v2's satellite tools attached
        if (disposed) return
        engine = new Engine(box, '/textures/earth-day-2k.jpg', { onTick, onPick: (i) => hooks.onPickName(i === null ? null : objects[i]?.name ?? null) }, '/textures/earth-night-2k.jpg',
          EARTH_LOOK ? { transparent: true, softDots: true, opacity: 0, hideBelowKm: satKm(), level: dotLevel, noDim: true } : undefined)
        engine.setClock({ kind: 'frozen', speed: 1, atMs: time.getTime() }, true)
        log.push({ kind: 'mounted', at: performance.now() })
        load().then((file) => {
          if (disposed || !engine) return
          objects = file.objects
          engine.setCatalog(objects)
          setAlpha(0)
          catalogSet = true
          log.push({ kind: 'catalog', at: performance.now() })
          if (paused) { paused = false; engine.resume() } // draw once more so ready() can see a frame with the catalog
        }, () => log.push({ kind: 'catalog-failed', at: performance.now() }))
      })
      return mounting
    },
    ready,
    /** Hand in at v2's pose: camera relative to Earth's centre in Earth radii (v2 axes), and up (v2 axes). */
    handIn(rel: Vec3, up: Vec3) {
      if (!engine || shown) return
      setAlpha(0)
      ramp = 0
      if (EARTH_LOOK) { level = 0; fade = { t0: now(), from: 0, to: 1, dur: FADE_MS }; engine.setLook({ opacity: 0 }) }
      engine.setCameraPose(axes.v2ToEngine(rel), axes.v2ToEngine(up), [0, 0, 0])
      onFirstFrame = () => { box.style.visibility = 'visible'; shown = true; satBtn.hidden = visBtn.hidden = false; hooks.onShown(true); log.push({ kind: 'in', at: performance.now() }) }
      paused = false
      engine.resume()
    },
    /** While shown and v2 still flies (the rest of a flight): the engine follows v2's pose. */
    /** The engine's camera now, relative to Earth in radii, v2 axes (the under-layer follows it). null while the engine is not shown. */
    pose(): { rel: Vec3; up: Vec3; tg: Vec3; fov: number } | null { if (!engine || !shown) return null; const c = engine.getCameraPose(), v = axes.engineToV2; return { rel: v(c.position), up: v(c.up), tg: v(c.target), fov: (engine as unknown as { camera: { fov: number } }).camera.fov } }, // (tg: where it looks, fov: its field of view: View from here turns and zooms the engine's camera, and the names follow)
    follow(rel: Vec3, up: Vec3) { if (engine && shown) engine.setCameraPose(axes.v2ToEngine(rel), axes.v2ToEngine(up), [0, 0, 0]) },
    /** Hand back after the dots ramp out (about 11 engine frames); `done` gets the engine's pose. Back clears the selected satellite. */
    requestOut(clear: boolean, done: (r: { rel: Vec3; up: Vec3 } | null) => void) {
      if (!engine || !shown) return done(null)
      if (outReq) return
      outReq = { clear, done, n: Math.max(1, ramp >= 0 ? ramp : RAMP_FRAMES) + 1 }
      if (EARTH_LOOK) fade = { t0: now(), from: level, to: 0, dur: Math.max(50, FADE_MS * level) }
      ramp = -1
    },
    get leaving() { return !!outReq },
    /** Hand back at once (the camera relative to Earth in radii and up, in v2 axes). */
    handOut: (clear: boolean) => handOutNow(clear),
    dispose() {
      disposed = true
      satBtn.remove(); visBtn.remove()
      engine?.dispose()
      engine?.releaseContext()
      engine = null
      box.remove()
    },
  }
  function handOutNow(clear: boolean): { rel: Vec3; up: Vec3 } | null {
      if (!engine || !shown) return null
      const c = engine.getCameraPose()
      const rel = axes.engineToV2(c.position), up = axes.engineToV2(c.up)
      if (clear) engine.clearSelection(false)
      hooks.onPickName(null)
      engine.pause()
      paused = true
      ramp = -1
      box.style.visibility = 'hidden'
      shown = false
      satBtn.hidden = visBtn.hidden = true
      fade = null; level = 0
      hooks.onShown(false)
      log.push({ kind: clear ? 'out-back' : 'out', at: performance.now() })
      return { rel, up }
  }
  /** C3c2 W (DEV only: assigned here so that a production build carries not even the property): the clock moved to `ms` and runs at `rate` (0 paused): the fixed axes between v2 and the engine (the Earth's orientation at that time) and the engine's own clock (its Earth rotation, Sun direction, day and night, the satellites by SGP4, the Moon) follow. */
  if (import.meta.env.DEV) (api as { retime?: (ms: number, rate: number) => void }).retime = (ms: number, rate: number) => { axes = axesAt(new Date(ms)); engine?.setClock({ kind: 'scrub', speed: rate, anchorSimMs: ms, anchorRealMs: Date.now() }, true) }
  return api
}
