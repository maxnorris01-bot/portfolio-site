// SatPOV v2 L1: the facts a navigation panel shows, computed with astronomy-engine at the clock time (the same source as the markers).
import { Body, PlanetOrbitalPeriod } from 'astronomy-engine'
import { PLANET_COLOR, PLANET_NAMES, helio, len, sub, type PlanetName } from './world'

/** The navigation row's bodies after "System": the Sun, then the eight planets. */
export const NAV_BODIES = ['Sun', ...PLANET_NAMES] as const
export type NavBody = (typeof NAV_BODIES)[number]
export const SUN_DOT = 0xffd24a
export const dotColor = (n: NavBody): number => (n === 'Sun' ? SUN_DOT : PLANET_COLOR[n as PlanetName])

export type Facts = { sunAU: number | null; earthAU: number | null; periodDays: number | null; periodYears: number | null }
/**
 * Distances in AU (heliocentric positions from astronomy-engine, as the markers) and the orbital period in days (PlanetOrbitalPeriod) and
 * Julian years (days / 365.25). The Sun has no Sun distance or period; the Earth has no Earth distance.
 */
export function bodyFacts(name: NavBody, time: Date): Facts {
  const earth = helio('Earth', time)
  if (name === 'Sun') return { sunAU: null, earthAU: len(earth), periodDays: null, periodYears: null }
  const p = helio(name, time), days = PlanetOrbitalPeriod(Body[name])
  return { sunAU: len(p), earthAU: name === 'Earth' ? null : len(sub(p, earth)), periodDays: days, periodYears: days / 365.25 }
}
