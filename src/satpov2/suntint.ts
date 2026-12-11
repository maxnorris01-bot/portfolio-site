// SatPOV v2 (A7, M2): the Sun's colour, in one place. A multiplier on the whole Sun (the map, the procedural fallback and the whole-system marker alike, so nothing jumps when the map loads in).
// neutral = the colour of A3 and R3 (kept so the three can be looked at: add ?suntint=neutral|warm|warmer to the page address); warm = a golden yellow like the standard SDO HMI continuum colouring;
// warmer = clearly more orange.
export const SUN_TINTS = { neutral: [1, 1, 1], warm: [1, 0.936, 0.775], warmer: [1, 0.85, 0.55] } as const
export const SUN_TINT: keyof typeof SUN_TINTS = 'warm'
export function sunTint(): readonly [number, number, number] {
  const q = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('suntint')
  return SUN_TINTS[q && q in SUN_TINTS ? (q as keyof typeof SUN_TINTS) : SUN_TINT]
}
/** A 0xrrggbb colour with 60% of the tint applied (for the whole-system disc and marker: a few pixels, where the full tint would darken the Sun by more than the 3% allowed). */
export const tintHex = (hex: number): number => { const t = sunTint().map((v) => 1 - 0.6 * (1 - v)); return (Math.round(((hex >> 16) & 255) * t[0]) << 16) | (Math.round(((hex >> 8) & 255) * t[1]) << 8) | Math.round((hex & 255) * t[2]) }
