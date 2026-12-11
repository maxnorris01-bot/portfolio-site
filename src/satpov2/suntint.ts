// SatPOV v2 (A7, M2): the Sun's colour, in one place. A multiplier on the whole Sun (the map, the procedural fallback and the whole-system marker alike, so nothing jumps when the map loads in).
// neutral = the colour of A3 and R3 (kept so the three can be looked at: add ?suntint=neutral|warm|warmer to the page address); warm = a golden yellow like the standard SDO HMI continuum colouring;
// warmer = clearly more orange. Imported by the v2 chunk only (the backdrop chunk is handed the multiplier).
export const SUN_TINTS = { neutral: [1, 1, 1], warm: [1, 0.936, 0.775], warmer: [1, 0.85, 0.55] } as const
export const SUN_TINT: keyof typeof SUN_TINTS = 'warm'
const q = new URLSearchParams(location.search).get('suntint')
export const sunTint = SUN_TINTS[q && q in SUN_TINTS ? (q as keyof typeof SUN_TINTS) : SUN_TINT]
// The whole-system disc and marker (a few pixels) get 60% of the tint: the full tint would darken that Sun by more than the 3% allowed.
const k = sunTint.map((v) => 1 - 0.6 * (1 - v))
export const tintHex = (h: number) => (Math.round(((h >> 16) & 255) * k[0]) << 16) | (Math.round(((h >> 8) & 255) * k[1]) << 8) | Math.round((h & 255) * k[2])
