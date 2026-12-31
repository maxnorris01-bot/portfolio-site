// C3d A, C3f: the clock row's rules, apart from the page (no DOM): the two row classes, the speeds and the cassette's toggles, which control is marked, the scrubber's range and clamp, the messages, the "prediction" and "history" labels.
export const DAY = 86400000, STEPS = 1000
/** The class of a view's row: the CASSETTE (Rewind, Pause, Live, Fast forward; a year each way) at solar-system scale, the SPEED row (Pause, Live, 1x to 50x; 7 days each way) at Earth scale: the Earth view, View from here, the Moon and what orbits the Earth or the Moon. `body` is the focused body (or the one being flown to; '' for the System view and a free camera). */
export type RowClass = 'cassette' | 'speed'
export const rowClassOf = (body: string): RowClass => (body === 'Earth' || body === 'Moon' ? 'speed' : 'cassette')
export const RANGE_MS: Record<RowClass, number> = { speed: 7 * DAY, cassette: 365 * DAY }
export const RANGE = RANGE_MS.speed
export const TICKS: Record<RowClass, [string, string, string]> = { speed: ['-7 d', 'now', '+7 d'], cassette: ['-1 y', 'now', '+1 y'] }
/** The speed buttons (after Pause and Live) of the speed row. */
export const SPEEDS = [1, 5, 10, 50] as const
export type Pressed = 'Pause' | 'Live' | '1x' | '5x' | '10x' | '50x'
export const LABELS: Pressed[] = ['Pause', 'Live', '1x', '5x', '10x', '50x']
/** The one control that is marked pressed in the speed row: Pause when the clock is paused, Live when it follows real time, else its speed. An untouched page is Live. */
export const pressedOf = (s: { live: boolean; paused: boolean; rate: number }): Pressed => (s.paused ? 'Pause' : s.live ? 'Live' : (`${s.rate}x` as Pressed))
// ---- the cassette ----
/** Fast forward and Rewind run the clock at one simulated day per real second, forwards or backwards. */
export const CASSETTE_RATE = 86400
export type CassetteBtn = 'Rewind' | 'Pause' | 'Live' | 'Fast forward'
export const CASSETTE_LABELS: CassetteBtn[] = ['Rewind', 'Pause', 'Live', 'Fast forward']
export type ClockState = { live: boolean; paused: boolean; rate: number }
export type CassetteAction = { kind: 'pause' } | { kind: 'live' } | { kind: 'rate'; rate: number }
/** What a press does: Fast forward and Rewind are toggles (a second press, or Pause, stops; the other one switches direction; Live goes back to real time at 1x). */
export const cassetteAct = (s: ClockState, b: CassetteBtn): CassetteAction => {
  if (b === 'Pause') return { kind: 'pause' }
  if (b === 'Live') return { kind: 'live' }
  const rate = b === 'Fast forward' ? CASSETTE_RATE : -CASSETTE_RATE, running = !s.paused && !s.live
  return running && s.rate === rate ? { kind: 'pause' } : { kind: 'rate', rate }
}
/** The marked button of the cassette (none while the clock runs at some other rate, as after leaving a speed view). */
export const pressedCassette = (s: ClockState): CassetteBtn | null => (s.paused ? 'Pause' : s.live ? 'Live' : s.rate === CASSETTE_RATE ? 'Fast forward' : s.rate === -CASSETTE_RATE ? 'Rewind' : null)
// ---- the range ----
/** The scrubber's range for the real time `now`: a class's span back to ahead. */
export const rangeOf = (now: number, cls: RowClass = 'speed'): [number, number] => [now - RANGE_MS[cls], now + RANGE_MS[cls]]
/** The scrubber's position (0 to STEPS) for the time `ms`, clamped to the range; "now" is the middle. */
export const toSlider = (ms: number, now: number, cls: RowClass = 'speed'): number => { const [lo, hi] = rangeOf(now, cls); return Math.round(((Math.min(hi, Math.max(lo, ms)) - lo) / (hi - lo)) * STEPS) }
/** The time (ms) of a scrubber position, clamped to the range. */
export const fromSlider = (v: number, now: number, cls: RowClass = 'speed'): number => { const [lo, hi] = rangeOf(now, cls); return lo + (Math.min(STEPS, Math.max(0, v)) / STEPS) * (hi - lo) }
/** The time clamped to the range, and the end it ran into (if any): a clock that reaches an end pauses and says so. */
export const clampTime = (ms: number, now: number, cls: RowClass = 'speed'): { ms: number; end: 'past' | 'future' | null } => { const [lo, hi] = rangeOf(now, cls); return ms <= lo ? { ms: lo, end: 'past' } : ms >= hi ? { ms: hi, end: 'future' } : { ms, end: null } }
/** The words said (in an aria-live region) when the clock reaches an end of its range and pauses. */
export const endMessage = (end: 'past' | 'future', cls: RowClass = 'speed'): string => (cls === 'cassette' ? `Reached the end of the range: 1 year ${end === 'future' ? 'ahead' : 'behind'}. Paused.` : `Reached the end of the range: 7 days ${end === 'future' ? 'ahead' : 'back'}. Paused.`)
/** Said when the user moves from a solar-system view to an Earth-scale one with the time outside its 7 days. */
export const CLAMP_MESSAGE = 'Time moved back into the 7-day range for this view.'
/** The "prediction" label shows while the clock is later than real now plus one minute; the cassette's "history" label while it is earlier than real now minus one minute. */
export const isPrediction = (ms: number, now: number): boolean => ms > now + 60000
export const isHistory = (ms: number, now: number): boolean => ms < now - 60000
/** What a change of view class does to the clock: to the speed row the time is clamped into 7 days (and says so) and a running rate goes back to 1x; to the cassette a running rate goes back to 1x. A paused clock stays paused (its rate alone is reset); Live stays Live. */
export const classChange = (to: RowClass, s: ClockState & { ms: number }, now: number): { ms: number; clamped: boolean; resetRate: boolean } => {
  const c = to === 'speed' ? clampTime(s.ms, now, 'speed') : { ms: s.ms, end: null }
  return { ms: c.ms, clamped: to === 'speed' && c.ms !== s.ms, resetRate: !s.live && s.rate !== 1 }
}
