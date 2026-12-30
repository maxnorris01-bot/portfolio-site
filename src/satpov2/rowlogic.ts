// C3d A: the clock row's rules, apart from the page (no DOM): the speeds, which control is marked, the scrubber's range and clamp, the message at an end, the "prediction" label.
export const DAY = 86400000, RANGE = 7 * DAY, STEPS = 1000
/** The speed buttons (after Pause and Live). */
export const SPEEDS = [1, 5, 10, 50] as const
export type Pressed = 'Pause' | 'Live' | '1x' | '5x' | '10x' | '50x'
export const LABELS: Pressed[] = ['Pause', 'Live', '1x', '5x', '10x', '50x']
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
/** The "prediction" label shows while the clock is later than real now plus one minute. */
export const isPrediction = (ms: number, now: number): boolean => ms > now + 60000
