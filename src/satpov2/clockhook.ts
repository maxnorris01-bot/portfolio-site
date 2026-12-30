// C3c 2 and 3 (DEV only: SatpovV2Page.tsx loads this through the `window.__sp2clock` hook the first time it is used; a production build has neither the hook nor this chunk): drives the page's world from the one clock. While the clock is Live and never
// touched nothing here runs. Each frame at a rate: the cheap path moves the planets, the Moon and their orientations in place (`helio`, `moonPos`, `orientationOf`, the arrays keep their identity: orbit vertex 0 is the planet); every
// `loopDue` (one vertex spacing of the fastest orbit) the full rebuild (orbit loops, tracks, Galilean moons) runs, in one frame of its own. Craft paths, the table moons, SGP4 and the Earth engine are NOT followed yet (C3c task 3, UNFINISHED).
import { DAY, caption, createClock, loopDue, refreshWorld } from './clock'
import type { PlanetName, World } from './world'

type W = typeof import('./world')
type Mounted = { view: { world: World; bodies?: { retime?: (t: Date) => void } | null }; draw(): void; earth?: { retime?: (ms: number, rate: number) => void } | null; craftApi?: () => { retime(t: number): number; held(): string[][] } | null }
export function devHook(mounted: Mounted, w: W, moons: typeof import('./moons')) {
  const clock = createClock(Date.now.bind(Date)), world = mounted.view.world, MERCURY = 87.969 * DAY // Mercury's period: the fastest orbit sets how often the loops are rebuilt
  let rebuilt = 0, raf = 0, builtAt = world.time.getTime(), last = 0, maxFrame = 0, frames = 0, sumMs = 0
  const stamp = (ms: number) => { const e = document.querySelector('.sp2-time'); if (e) e.textContent = caption(ms) }
  const cheap = (ms: number) => {
    const d = new Date(ms)
    for (const p of world.planets) { const v = w.helio(p.name as PlanetName, d); p.pos[0] = v[0]; p.pos[1] = v[1]; p.pos[2] = v[2]; p.orient = w.orientationOf(p.name as PlanetName, d) }
    if (world.moon) { const m = w.moonPos(d); world.moon.pos[0] = m[0]; world.moon.pos[1] = m[1]; world.moon.pos[2] = m[2]; world.moon.orient = w.orientationOf('Moon', d) }
    world.time = d
  }
  // everything else that depends on the time (C3c2 W): craft (their paths when due), the table moons, the globes' orientation and the engine-built Earth, the Earth engine's clock and axes (Earth view, View from here)
  const rest = (ms: number) => {
    const c = mounted.craftApi?.(); if (c) rebuilt += c.retime(ms)
    moons.retime(world.satellites ?? [], ms, (h) => world.planets.find((p) => p.name === h)?.pos)
    mounted.view.bodies?.retime?.(new Date(ms)); mounted.earth?.retime?.(ms, clock.paused ? 0 : clock.rate)
  }
  const apply = (ms: number, forceFull: boolean) => {
    const t0 = performance.now()
    if (forceFull || loopDue(builtAt, ms, MERCURY, w.ORBIT_VERTICES)) { refreshWorld(world, new Date(ms), w.computeFocusWorld); builtAt = ms } else cheap(ms)
    rest(ms); stamp(ms); mounted.draw(); const dt = performance.now() - t0; frames++; sumMs += dt; maxFrame = Math.max(maxFrame, dt)
  }
  const loop = (real: number) => { raf = requestAnimationFrame(loop); const before = clock.now(); clock.tick(real); last = real; if (clock.now() !== before && !clock.isLive) apply(clock.now(), false) }
  const start = () => { if (!raf) { clock.tick(performance.now()); raf = requestAnimationFrame(loop) } }
  clock.onLimit((end) => { window.dispatchEvent(new CustomEvent('clock-limit', { detail: { end } })) })
  return {
    get: () => clock.now(), range: () => clock.range(), info: () => ({ pathsRebuilt: rebuilt, held: mounted.craftApi?.()?.held() ?? [], rate: clock.rate, paused: clock.paused, live: clock.isLive, frames, meanMs: frames ? sumMs / frames : 0, maxMs: maxFrame, last }),
    set: (ms: number) => { start(); clock.set(ms); apply(clock.now(), true); return clock.now() }, rate: (n: number) => { start(); clock.setRate(n); clock.play(); return n },
    pause: () => clock.pause(), play: () => { start(); clock.play() }, live: () => { clock.goLive(); apply(clock.now(), true) },
  }
}
