// SatPOV v2 is hidden until it replaces the current SatPOV page: the build-time Vite variable VITE_SHOW_SATPOV_V2 turns it on, and
// exactly 'true' does. Unset, empty or anything else is OFF. Kept as a function of the value so tests can exercise both states. The
// flag hides the page, not the code: merged code is visible in this public repository.

export const isSatpovV2On = (value: string | undefined): boolean => value === 'true'

// Typed here (not through vite/client) because the node tests import this module too, where import.meta.env does not exist.
const env = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env

/** The flag for this build. With it OFF there is no route and no nav entry, and the page's chunk is never requested. */
export const SATPOV_V2_ON = isSatpovV2On(env?.VITE_SHOW_SATPOV_V2)

/** The page's name and route, in one place. */
export const satpovV2 = { name: 'SatPOV v2', route: '/satpov-v2' } as const
