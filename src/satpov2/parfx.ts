// C3d P1b: where the star-depth effect is on. One small rule (it lives in the sky chunk, so a drag can ask it before anything is loaded).
/**
 * `body`: the body the view is on or flying to ('' for the System view and for a free camera: a craft that has no body, a point the user panned to);
 * `tAU`: the distance of the view's target from the Sun (the destination's while flying).
 * ON: the System view (target at the Sun, no body) and a free camera on something more than 5 AU from the Sun (a heliocentric craft such as Voyager or New Horizons).
 * OFF: every body view (planets, their moons and the craft that orbit them, the Moon, the Earth view and View from here), a free camera within 5 AU of the Sun (inner-system craft such as Parker Solar Probe),
 * and the Sun view (the Sun chip: off by default).
 */
export const effectRule = (body: string, tAU: number): boolean => body === '' && (tAU < 1e-3 || tAU > 5)
/**
 * C3f: THE WHOLE DRAG PARALLAX IS OFF (the star-depth effect of the solar-system views and the camera slide at a star stop): the user found it disorienting. The code stays; this one constant switches it. When false: no sky offset in any view
 * (`effectOn` is false everywhere, so nothing is requested or loaded on a drag), no slide at a star stop (a drag there is rotation only, as before C3d P1a), no Recentre button, no "N ly from <star>" note, no "Star depth is exaggerated" note.
 */
export const DEPTH_PARALLAX_ENABLED = false
export const effectOn = (body: string, tAU: number): boolean => DEPTH_PARALLAX_ENABLED && effectRule(body, tAU)
