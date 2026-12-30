// C3d C: which imagery day the Earth shows. The day follows the clock's UTC day: one load when that day changes (never per frame or per tick), the old picture stays until the new one is in. A day later than the newest the service has (or one whose
// tiles cannot be had) shows the newest day there is, and says so. Pure: the page's earthimg.ts and earthsat.ts call these.
export const DEBOUNCE_MS = 600
/** The UTC day (YYYY-MM-DD) of a time. */
export const dayOf = (ms: number): string => new Date(ms).toISOString().slice(0, 10)
/** Whether a change of the clock's time is a change of its UTC day (the only thing that loads imagery). */
export const dayChanged = (prevMs: number, ms: number): boolean => dayOf(prevMs) !== dayOf(ms)
/** The day to show: the wanted one, or the newest the service has when the wanted day is later than that. */
export const cappedDay = (wanted: string, newest: string | null): string => (newest !== null && wanted > newest ? newest : wanted)
/** The credit line under the map: the day shown, and "(latest available)" when it is not the clock's day. */
export const imageryLabel = (shown: string, wanted: string, credit = 'NASA GIBS, VIIRS NOAA-20'): string => `Imagery: ${credit}, ${shown}${shown === wanted ? '' : ' (latest available)'}`
