// C3d A, C3g: the clock row's rules, apart from the page (no DOM). The time controls exist ONLY at Earth scale (the Earth view, View from here, the Moon and what orbits them): a speed row, 7 days each way. Everywhere else there is no row and the world runs on real time.
export const DAY = 86400000, STEPS = 1000, RANGE = 7 * DAY
/** The speed buttons (after Pause and Live). */
export const SPEEDS = [1, 5, 10, 50] as const
export type Pressed = 'Pause' | 'Live' | '1x' | '5x' | '10x' | '50x'
export const LABELS: Pressed[] = ['Pause', 'Live', '1x', '5x', '10x', '50x']
export const TICKS: [string, string, string] = ['-7 d', 'now', '+7 d']
/** Earth scale: the focused body (or the one being flown to; '' for the System view and a free camera) is the Earth or the Moon. Only there are there time controls; star mode is not Earth scale. */
export const earthScale = (body: string, starMode = false): boolean => !starMode && (body === 'Earth' || body === 'Moon')
/** What a change of view does to the clock: moving between two Earth-scale views KEEPS the offset, the rate and the pause; leaving Earth scale (any route: a planet, the System view, the Sun, an outer craft, a star) puts the clock back to live (offset 0, 1x, not paused); entering it from elsewhere starts at live (there is nothing to do: the clock was live). */
export type Transition = 'keep' | 'reset' | 'none'
export const transition = (from: { body: string; star?: boolean }, to: { body: string; star?: boolean }): Transition => {
  const a = earthScale(from.body, from.star), b = earthScale(to.body, to.star)
  return a && b ? 'keep' : a ? 'reset' : 'none'
}
/** The one control that is marked pressed: Pause when the clock is paused, Live when it follows real time, else its speed. An untouched page is Live. */
export const pressedOf = (s: { live: boolean; paused: boolean; rate: number }): Pressed => (s.paused ? 'Pause' : s.live ? 'Live' : (`${s.rate}x` as Pressed))
/** The scrubber's range for the real time `now`: seven days back to seven days ahead. */
export const rangeOf = (now: number): [number, number] => [now - RANGE, now + RANGE]
/** The scrubber's position (0 to STEPS) for the time `ms`, clamped to the range; "now" is the middle. */
export const toSlider = (ms: number, now: number): number => { const [lo, hi] = rangeOf(now); return Math.round(((Math.min(hi, Math.max(lo, ms)) - lo) / (hi - lo)) * STEPS) }
/** The time (ms) of a scrubber position, clamped to the range. */
export const fromSlider = (v: number, now: number): number => { const [lo, hi] = rangeOf(now); return lo + (Math.min(STEPS, Math.max(0, v)) / STEPS) * (hi - lo) }
/** The time clamped to the range, and the end it ran into (if any): a clock that reaches an end pauses and says so. */
export const clampTime = (ms: number, now: number): { ms: number; end: 'past' | 'future' | null } => { const [lo, hi] = rangeOf(now); return ms <= lo ? { ms: lo, end: 'past' } : ms >= hi ? { ms: hi, end: 'future' } : { ms, end: null } }
/** The words said (in an aria-live region) when the clock reaches an end of its range and pauses. */
export const endMessage = (end: 'past' | 'future'): string => `Reached the end of the range: 7 days ${end === 'future' ? 'ahead' : 'back'}. Paused.`
/** The "prediction" label shows while the clock is later than real now plus one minute; the "history" label while it is earlier than real now minus one minute. */
export const isPrediction = (ms: number, now: number): boolean => ms > now + 60000
export const isHistory = (ms: number, now: number): boolean => ms < now - 60000
