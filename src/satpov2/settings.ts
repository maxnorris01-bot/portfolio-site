// One settings object for the L3b look, read every frame by every consumer, so values can change live (the dev tuning panel writes here; production never does).
export type Pair = { thick: number; bright: number }
export type TailSet = { size: number; bright: number }
export type Settings = {
  inner: Pair // Mercury to Mars orbit lines (and the Moon's ring): thickness in css px, brightness multiplier
  outer: Pair // Jupiter to Neptune orbit lines (and the Galilean moons' rings)
  markerInner: number // marker size multiplier, Mercury to Mars (core and glow; the Moon marker too)
  markerOuter: number // Jupiter to Neptune (and the Galilean moons)
  sunSize: number
  sunBright: number
  tail: Record<'Jupiter' | 'Saturn' | 'Uranus' | 'Neptune', TailSet> // size scales a tail's length and width together
  tailWidth: number // global multipliers on top of the per-planet size
  tailLength: number
  chip: { scale: number; font: number; align: 'left' | 'center' | 'right' }
  /** L2 backdrop (stars and Milky Way glow): glow gain and its linear cap; star size and brightness multipliers; `dim`: the factor the sky dims to while a planet is focused. */
  backdrop: { glow: number; cap: number; size: number; bright: number; dim: number }
}
/**
 * C1 (S1): the one place the star brightness is matched to the old tool's (v1). Measured (docs/satpov-v2-c1.md, S0): v2's stars at full brightness were 0.965 of v1's pixel for pixel, and v2 dimmed its sky to 0.35 (glow gain with it)
 * in every focus view, so the pixel counts above 64 / 128 / 200 were 12 / 0.1 / 0% of v1's there. `bright`: the star brightness multiplier (v1's own is 1.1; 1.1 / 0.965 would be 1.14; 1.125 is the value that puts the pixel counts of every view within the 10% band at 58.7 and 40 degrees); `focusDim`: the factor the sky dims to
 * in a focus view (1: no dim, as v1).
 */
export const V1_SKY_MATCH = { bright: 1.125, focusDim: 1 } as const
// Baked from Max's tuning-panel values (amendment 6). Thickness is in css px; the other numbers are multipliers on the built-in look.
export const DEFAULTS: Settings = {
  inner: { thick: 1.2, bright: 1 }, outer: { thick: 2, bright: 1.3 }, markerInner: 1.3, markerOuter: 1, sunSize: 2.45, sunBright: 1,
  tail: { Jupiter: { size: 1.2, bright: 1.1 }, Saturn: { size: 1.3, bright: 1.05 }, Uranus: { size: 1.1, bright: 1.45 }, Neptune: { size: 1.7, bright: 1.35 } },
  tailWidth: 1, tailLength: 2, chip: { scale: 1.15, font: 15, align: 'center' },
  backdrop: { glow: 0.2, cap: 1, size: 1, bright: V1_SKY_MATCH.bright, dim: V1_SKY_MATCH.focusDim }, // B3 (S2): the original SatPOV tab's look (glow gain 0.2, star size 1); C1 (S1): brightness and the focus dim from V1_SKY_MATCH
}
export const settings: Settings = JSON.parse(JSON.stringify(DEFAULTS))
const listeners = new Set<() => void>()
/** Redraw when a setting changes (the page draws on demand). */
export const onSettings = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn) } }
export const settingsChanged = () => { for (const f of listeners) f() }
export const isInner = (name: string) => name === 'Mercury' || name === 'Venus' || name === 'Earth' || name === 'Mars' || name === 'Moon'
/** Tail settings by owner: the four outer planets have their own; every moon follows Jupiter's. */
export const tailOf = (owner: string) => settings.tail[owner as keyof Settings['tail']] ?? settings.tail.Jupiter
/** Tail width in css px at size 1 (the ring is 1.2; the brief's 2.5 measured 2.2 to 2.4 times the ring, so it is 3.6 for the gate's 2.5). */
export const TAIL_WIDTH_CSS = 3.6
