// C3c 2 and 3: the ONE clock of the page and the world as a function of its time. A lazy chunk ("clock"): read the first time the time is changed (the dev hook `window.__sp2clock` in this round; C3d adds the clock row). Pure: no DOM, no
// three.js, no import of the page's own modules (world.ts holds astronomy-engine and is in the page chunk: its functions are passed in), so node tests run it with a fake frame clock.
// The clock's time advances with the frame loop's real elapsed time times the rate (`tick(realMs)` once per frame: no timer, no drift: the time is the start plus the sum of the elapsed times times the rate, nothing is re-read from the system clock
// except in Live). The range is real now minus 7 days to real now plus 7 days; at an end the clock pauses and says so (the event "clock-limit" with the end: "past" or "future").
export const DAY = 86400000, RANGE = 7 * DAY, YEAR_RANGE = 365 * DAY // C3f: the solar-system views' clock spans a year each way
export type Limit = 'past' | 'future'
export type Clock = ReturnType<typeof createClock>
export function createClock(realNow: () => number, start = realNow(), span0 = RANGE) {
  let span = span0, base = start, acc = 0, rate = 1, paused = false, live = true, last: number | null = null // the time is base + acc: the elapsed times are summed apart from the big epoch number, so no rounding builds up
  const T = () => base + acc
  const subs = new Set<(ms: number, why: string) => void>(), limits = new Set<(end: Limit) => void>()
  const range = (): [number, number] => [realNow() - span, realNow() + span]
  const emit = (why: string) => { for (const f of subs) f(T(), why) }
  const clamp = (ms: number) => { const [lo, hi] = range(); if (ms <= lo) return [lo, 'past' as Limit] as const; if (ms >= hi) return [hi, 'future' as Limit] as const; return [ms, null] as const }
  const hit = (end: Limit) => { paused = true; live = false; for (const f of limits) f(end) }
  return {
    /** The clock's time (ms since 1970). */
    now: T, get rate() { return rate }, get paused() { return paused }, get isLive() { return live && !paused && rate === 1 }, range,
    /** C3f: the range each way (ms) changes with the view class (7 days at Earth scale, a year at solar-system scale); the time is not moved (the caller clamps it). */
    setRange(ms: number) { span = ms }, get span() { return span },
    /** C3f: the rate alone (a paused clock stays paused). */
    setRateOnly(n: number) { rate = n; if (n !== 1) live = false },
    /** One call per frame with the frame's real time (ms, any origin): advances the clock by the elapsed time times the rate; Live follows real now. */
    tick(realMs: number) {
      const dt = last === null ? 0 : realMs - last; last = realMs
      if (live && !paused && rate === 1) { base = realNow(); acc = 0; emit('tick'); return T() }
      if (paused || dt === 0) return T()
      acc += dt * rate; const [v, end] = clamp(T()); if (end) { base = v; acc = 0; hit(end) } emit('tick'); return T()
    },
    /** Jump to T (ms): clamped to the range; reaching an end pauses and emits the limit. */
    set(ms: number) { const [v, end] = clamp(ms); base = v; acc = 0; live = false; if (end) hit(end); emit('set'); return T() },
    setRate(n: number) { rate = n; live = false; emit('rate') }, pause() { paused = true; live = false; emit('pause') }, play() { paused = false; live = false; emit('play') },
    /** Follow real now at rate 1. */
    goLive() { base = realNow(); acc = 0; rate = 1; paused = false; live = true; emit('live') },
    subscribe(f: (ms: number, why: string) => void) { subs.add(f); return () => void subs.delete(f) },
    onLimit(f: (end: Limit) => void) { limits.add(f); return () => void limits.delete(f) },
  }
}
/** The decision rule for an orbit loop: it is built as one period of vertices starting at the time it was built (vertex 0 is the planet then); it is rebuilt when the planet has moved one vertex spacing away from vertex 0 (a loop that would otherwise show a planet off its line or a stale tail). */
export const loopDue = (builtMs: number, nowMs: number, periodMs: number, vertices: number) => Math.abs(nowMs - builtMs) >= periodMs / vertices
export type Vec = [number, number, number]
type PlanetLike = { name: string; pos: Vec; orbit: Vec[]; orient?: unknown; track?: Vec[]; trackU?: number[] }
type WorldLike = { time: Date; planets: PlanetLike[]; moon?: { pos: Vec; orient?: unknown }; satellites?: { name?: string; pos: Vec; offset: Vec; track: Vec[] }[] }
const copyV = (d: Vec, s: Vec) => { d[0] = s[0]; d[1] = s[1]; d[2] = s[2] }
const copyArr = (d: Vec[], s: Vec[]) => { for (let i = 0; i < s.length; i++) { if (d[i]) copyV(d[i], s[i]); else d[i] = [s[i][0], s[i][1], s[i][2]] } d.length = s.length }
/** Rebuild `world` in place for the time `t` with the page's own function (the arrays keep their identity: every module that holds a planet's `pos`, an orbit or a track by reference sees the new numbers; the Date object is replaced). Returns the world's new time. */
export function refreshWorld(world: WorldLike, t: Date, build: (time: Date) => WorldLike): Date {
  const n = build(t)
  world.time = t
  world.planets.forEach((p, i) => { const q = n.planets[i]; copyV(p.pos, q.pos); copyArr(p.orbit, q.orbit); p.orient = q.orient; if (q.track && p.track) copyArr(p.track, q.track); else p.track = q.track; p.trackU = q.trackU })
  if (world.moon && n.moon) { copyV(world.moon.pos, n.moon.pos); world.moon.orient = n.moon.orient }
  if (world.satellites && n.satellites) world.satellites.forEach((s, i) => { const q = n.satellites![i]; if (!q || q.name !== s.name) return; copyV(s.pos, q.pos); copyV(s.offset, q.offset); copyArr(s.track, q.track) }) // (the table moons added later are not in the world function: moons.ts retime moves them)
  return t
}
/** The caption the page shows: "Positions at YYYY-MM-DD HH:MM UTC" for the clock's time. */
export const caption = (ms: number) => `Positions at ${new Date(ms).toISOString().slice(0, 16).replace('T', ' ')} UTC`
/** A craft whose table ends before the clock's time holds its last known position; this says which end is flagged: the body and the date of the last sample (no extrapolation in C3c). */
export const heldAt = (tableEndMs: number, clockMs: number): { held: boolean; lastSample: string } => ({ held: clockMs > tableEndMs, lastSample: new Date(tableEndMs).toISOString().slice(0, 10) })
