import { ShaderChunk } from 'three'
// L3 look ("Quiet"): the orbit fade, the glow-point marker shader, the grid dimming and the lighting floor, shared by the solar pass and the body passes.

/** Orbit opacity by the fraction of a period BEHIND the planet (0 at the planet): 0.6 there, falling smoothly to 0.1 at the opposite point, flat until
 *  a short lead ahead of the planet (the last 8 %) rises back to 0.6, so the loop has no seam and no step at the planet. */
export const ORBIT_ALPHA_HEAD = 0.6
export const ORBIT_ALPHA_TAIL = 0.1
const smooth = (t: number) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x) }
export function orbitAlpha(behind: number): number {
  const d = ((behind % 1) + 1) % 1
  const fall = ORBIT_ALPHA_HEAD - (ORBIT_ALPHA_HEAD - ORBIT_ALPHA_TAIL) * smooth(d / 0.5)
  return d <= 0.5 ? fall : ORBIT_ALPHA_TAIL + (ORBIT_ALPHA_HEAD - ORBIT_ALPHA_TAIL) * smooth((d - 0.92) / 0.08)
}

/** The grid keeps its hue at 0.18 of today's linear colour (about 0.4 of today's pixel luminance). */
export const GRID_DIM = 0.18

/** Glow-point marker: uSize is the whole quad (CSS px times the pixel ratio); the core is a fixed fraction of it, so both stay constant at every zoom. */
export const MARKER_VERTEX = 'uniform float uSize; void main(){ gl_PointSize=uSize; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }'
export const MARKER_FRAGMENT = `uniform float uSize; uniform vec3 uColor;
void main(){
  float R=uSize*0.5; float d=length(gl_PointCoord-0.5)*uSize;
  float rc=uSize*0.085;
  float core=1.0-smoothstep(rc-0.75,rc+0.75,d);
  float g=d/(R*0.5); float glow=0.5*exp(-g*g)*(1.0-smoothstep(R*0.8,R,d));
  float a=max(core,glow); if(a<=0.0) discard;
  gl_FragColor=vec4(mix(uColor,vec3(1.0),0.3*core),a);
}`

/** Lighting: the ambient floor (today 0.35 made a flat band on the night side), the key light raised by the same amount so the day-side peak is unchanged,
 *  and a smooth wrap of N.L (softplus, width LIGHT_SOFT) in place of the hard clamp, so the terminator has no kink. */
export const AMBIENT = 0.1
export const KEY_LIGHT = 2.6 + (0.35 - AMBIENT)
export const LIGHT_SOFT = 0.3
export function softLambert(m: import('three').MeshLambertMaterial) {
  // The shader still holds `#include <lights_lambert_pars_fragment>` when onBeforeCompile runs, so the chunk is swapped for an edited copy.
  const soft = ShaderChunk.lights_lambert_pars_fragment.replace(
    'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );',
    `float nl = dot( geometryNormal, directLight.direction ); float e = ${LIGHT_SOFT.toFixed(3)};
	float dotNL = 0.5 * ( nl + sqrt( nl * nl + e * e ) ) / ( 0.5 * ( 1.0 + sqrt( 1.0 + e * e ) ) );`,
  )
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <lights_lambert_pars_fragment>', soft) }
  m.customProgramCacheKey = () => 'sp2-soft-lambert'
}
