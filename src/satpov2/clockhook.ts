// C3c 2 and 3, C3d B (the clock ENGINE: loaded by clockrow.ts the first time a clock control is pressed, and by the DEV hook `window.__sp2clock`; a page whose clock is never touched never requests it): drives the page's world from the one clock. While the clock is Live and never
// touched nothing here runs. Each frame at a rate: the cheap path moves the planets, the Moon and their orientations in place (`helio`, `moonPos`, `orientationOf`, the arrays keep their identity: orbit vertex 0 is the planet); every
// `loopDue` (one vertex spacing of the fastest orbit) the full rebuild (orbit loops, tracks, Galilean moons) runs, in one frame of its own. Craft paths, the table moons, SGP4 and the Earth engine are NOT followed yet (C3c task 3, UNFINISHED).
import { DAY, caption, createClock, engineClockFor, loopDue, refreshWorld } from './clock'
import { dayChanged } from './imgday'
import type { World } from './world'

type V3 = [number, number, number]
type Quat = { copy(q: unknown): unknown; setFromUnitVectors(a: unknown, b: unknown): unknown; setFromRotationMatrix(m: unknown): unknown; }
type Pass = { globe: { quaternion: Quat }; ring?: { quaternion: Quat }; moonCopy?: { quaternion: Quat } }
type Orient = { pole: V3; basis: [V3, V3, V3] }
/** What the page hands over (its own world.ts functions: the engine imports none of the page's modules, so it stays a chunk of its own). */
export type W = { helio: (n: never, d: Date) => V3; orientationOf: (n: never, d: Date) => unknown; moonPos: (d: Date) => V3; computeFocusWorld: (t: Date) => never; ORBIT_VERTICES: number }
type Axes = { engineToV2(v: V3): V3; spinY: number }
type Mounted = {
  view: { world: World; bodies?: { passes: Map<string, Pass>; earth: { mesh: { rotation: { y: number } }; uniforms: { sunDir: { value: { set(x: number, y: number, z: number): unknown } } }; group: { quaternion: Quat } }; rt: { q: (o: Orient) => unknown; m: { orient?: Orient }; ax: (d: Date) => Axes } } | null }
  draw(): void; earth?: { rt?: { ax: (d: Date) => unknown; set: (a: unknown) => void; eng: () => { setClock(c: unknown, f: boolean): void } | null } } | null
  craftApi?: () => { retime(t: number): number; held(): string[][] } | null
}
/** The two three.js classes the engine needs, handed over by the page (the engine chunk imports none of the page's modules and no library of its own). */
export type Three = { Vector3: typeof import('three').Vector3; Matrix4: typeof import('three').Matrix4 }
export type Engine = ReturnType<typeof clockEngine>
/** The globes' orientations at `t`, Saturn's ring, the Moon's copy in the Earth's pass, and the engine-built Earth's spin, Sun direction and axes (C3c2 W; moved here from bodies.ts in C3d B so that the page carries none of it). */
const retimeBodies = (b: NonNullable<Mounted['view']['bodies']>, world: World, t: Date, three: Three) => {
  const { q, m, ax } = b.rt, { Vector3, Matrix4 } = three
  for (const p of world.planets) { const e = b.passes.get(p.name); const o = p.orient as Orient | undefined; if (!e || !o || p.name === 'Earth') continue; e.globe.quaternion.copy(q(o)); if (e.ring) e.ring.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), new Vector3(...o.pole)) }
  const mo = b.passes.get('Moon'), ep = b.passes.get('Earth'); if (m.orient) { mo?.globe.quaternion.copy(q(m.orient)); ep?.moonCopy?.quaternion.copy(q(m.orient)) }
  const a = ax(t), e = world.planets.find((x) => x.name === 'Earth')!, l = Math.hypot(...e.pos) || 1, L = b.earth
  L.mesh.rotation.y = a.spinY; L.uniforms.sunDir.value.set(-e.pos[0] / l, -e.pos[1] / l, -e.pos[2] / l)
  L.group.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(new Vector3(...a.engineToV2([1, 0, 0])), new Vector3(...a.engineToV2([0, 1, 0])), new Vector3(...a.engineToV2([0, 0, 1]))))
}
export function clockEngine(mounted: Mounted, w: W, moons: typeof import('./moons'), three: Three) {
  const clock = createClock(Date.now.bind(Date)), world = mounted.view.world, MERCURY = 87.969 * DAY // Mercury's period: the fastest orbit sets how often the loops are rebuilt
  const costs: number[] = [], samples: { lum: number; calls: number; t: number }[] = []; let probing = false, rebuilt = 0, raf = 0, builtAt = world.time.getTime(), last = 0, maxFrame = 0, frames = 0, sumMs = 0
  const ticks = new Set<(ms: number) => void>(), host = document.querySelector('.sp2-view')
  let dayMs = mounted.view.world.time.getTime()
  const dayEvent = (ms: number) => { if (dayChanged(dayMs, ms)) host?.dispatchEvent(new CustomEvent('sp2-clockday', { detail: ms })); dayMs = ms } // C3d C: the imagery day follows the clock's UTC day
  const stamp = (ms: number) => { const e = document.querySelector('.sp2-time:not(.sp2-clockrow)'); if (e) e.textContent = caption(ms) }
  const cheap = (ms: number) => {
    const d = new Date(ms)
    for (const p of world.planets) { const v = w.helio(p.name as never, d); p.pos[0] = v[0]; p.pos[1] = v[1]; p.pos[2] = v[2]; p.orient = w.orientationOf(p.name as never, d) as never }
    if (world.moon) { const m = w.moonPos(d); world.moon.pos[0] = m[0]; world.moon.pos[1] = m[1]; world.moon.pos[2] = m[2]; world.moon.orient = w.orientationOf('Moon' as never, d) as never }
    world.time = d
  }
  // everything else that depends on the time (C3c2 W): craft (their paths when due), the table moons, the globes' orientation and the engine-built Earth, the Earth engine's clock and axes (Earth view, View from here)
  const rest = (ms: number) => {
    const c = mounted.craftApi?.(); if (c) rebuilt += c.retime(ms)
    moons.retime(world.satellites ?? [], ms, (h) => world.planets.find((p) => p.name === h)?.pos)
    const b = mounted.view.bodies; if (b) retimeBodies(b, world, new Date(ms), three)
    const r = mounted.earth?.rt; if (r) { r.set(r.ax(new Date(ms))); r.eng()?.setClock(engineAt(ms), true) }
  }
  const engineAt = (ms: number) => engineClockFor(ms, clock.paused, clock.rate, Date.now()) // (the one real-now read of this file: the engine clock's anchor)
  // C3i 1: Pause, Play and a change of rate reach the Earth engine's own clock at once (before, only a frame that moved the time did, so a paused clock left the engine's satellites running at 1x)
  const pushEngine = () => { const r = mounted.earth?.rt; r?.eng()?.setClock(engineAt(clock.now()), true) }
  // DEV: the canvas read in the frame's own task, right after the draw (a WebGL canvas is empty after it): the mean luminance of a 64 x 36 copy and the draw calls of the frame
  const small = document.createElement('canvas'); small.width = 64; small.height = 36
  const probe = () => { const cv = document.querySelector<HTMLCanvasElement>('.sp2-view canvas'); const g = small.getContext('2d', { willReadFrequently: true }); if (!cv || !g) return; g.drawImage(cv, 0, 0, 64, 36); const d = g.getImageData(0, 0, 64, 36).data; let sum = 0; for (let i = 0; i < d.length; i += 4) sum += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; samples.push({ lum: sum / (d.length / 4), calls: (mounted.view as unknown as { drawnOrbits?: () => { planets: string[] } }).drawnOrbits?.().planets.length ?? -1, t: performance.now() }) }
  const apply = (ms: number, forceFull: boolean) => {
    const t0 = performance.now()
    if (forceFull || loopDue(builtAt, ms, MERCURY, w.ORBIT_VERTICES)) { refreshWorld(world, new Date(ms), w.computeFocusWorld); builtAt = ms } else cheap(ms)
    rest(ms); stamp(ms); dayEvent(ms); for (const f of ticks) f(ms); const t1 = performance.now(); mounted.draw(); const dt = t1 - t0; frames++; sumMs += dt; maxFrame = Math.max(maxFrame, dt); costs.push(dt); if (probing) probe()
  }
  const loop = (real: number) => { raf = requestAnimationFrame(loop); const before = clock.now(); clock.tick(real); last = real; if (clock.now() !== before && !clock.isLive) apply(clock.now(), false); else if (clock.isLive && Math.abs(clock.now() - world.time.getTime()) > 60000) apply(clock.now(), true) /* Live follows real time: the world is refreshed when it is a minute old */ }
  const start = () => { if (!raf) { clock.tick(performance.now()); raf = requestAnimationFrame(loop) } }
  return {
    onTick: (f: (ms: number) => void) => { ticks.add(f); return () => void ticks.delete(f) }, onLimit: clock.onLimit.bind(clock), isLive: () => clock.isLive, paused: () => clock.paused, rateNow: () => clock.rate,
    get: () => clock.now(), range: () => clock.range(), info: () => ({ pathsRebuilt: rebuilt, held: mounted.craftApi?.()?.held() ?? [], rate: clock.rate, paused: clock.paused, live: clock.isLive, frames, meanMs: frames ? sumMs / frames : 0, maxMs: maxFrame, last }),
    set: (ms: number) => { start(); clock.set(ms); apply(clock.now(), true); return clock.now() }, rate: (n: number) => { start(); clock.setRate(n); clock.play(); pushEngine(); return n },
    probe: (on: boolean) => { probing = on; if (on) samples.length = 0; return samples.length }, samples: () => samples.slice(), p95: () => { const c = costs.slice().sort((x, y) => x - y); return c.length ? c[Math.floor(0.95 * (c.length - 1))] : 0 }, resetCost: () => { costs.length = 0; frames = 0; sumMs = 0; maxFrame = 0; rebuilt = 0 },
    pause: () => { clock.pause(); pushEngine() }, play: () => { start(); clock.play(); pushEngine() }, live: () => { clock.goLive(); apply(clock.now(), true) },
  }
}
