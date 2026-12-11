// SatPOV v2 (B4, U1): the Sun's procedural surface, loaded after the page is up (it keeps the main v2 chunk small). No image files and no new requests:
// granulation from layered 3D value noise on the sphere, limb darkening (linear law, u = 0.6) with a slight reddening at the limb, and a soft corona on a
// camera-facing quad just outside the limb. No sunspots (that would be invented data).
import * as THREE from 'three'
import { sunTint } from './suntint'

// The procedural fallback's colour: the map's own warm white ((1, .94, .8) at the disc centre, a little under for the map's granulation), written to the shader as it is (no sRGB conversion), so the swap to the map changes no colour; the tint goes on top.
const SUN_RGB = [0.976, 0.976 * 0.94, 0.976 * 0.8] as const
// A6 (R3): a full-surface map of the Sun built from 27 daily NASA SDO / HMI continuum images over one solar rotation (4 to 30 Nov 2026; sources, licence and method in docs/imagery-credits.md
// and docs/sun-map-sources.json), on a sphere. The map is a fixed picture, not today's Sun: only its orientation follows the viewer's date. `ld` is the limb darkening re-applied in the shader
// (I(mu) / I(1), fitted to the source images), `store` the quiet-Sun level stored in the map.
export const SUN_MAP = {
  file: '/textures/sun/sdo-hmi-composite-2026-11.jpg',
  credit: 'Sun: a composite of 27 daily images from NASA’s Solar Dynamics Observatory (HMI) over one solar rotation, 4 to 30 Nov 2026, not the Sun’s appearance today. Courtesy of NASA/SDO and the AIA, EVE, and HMI science teams.',
  store: 0.6,
  ld: [0.1632, 0.9387, -0.1019],
}
const RAD = Math.PI / 180
/**
 * Carrington longitude (degrees) of the point of the Sun facing Earth, for a time in ms since 1970 (Meeus, Astronomical Algorithms ch. 29: theta = (JD - 2398220) x 360 / 25.38, the node
 * K = 73.6667 + 1.3958333 (JD - 2396758) / 36525 degrees and the inclination 7.25 degrees; L0 = eta - theta). About 0.1 degree against the almanac, well inside the 5 degrees asked for.
 */
export function carringtonL0(ms: number): number {
  const jd = ms / 86400000 + 2440587.5, T = (jd - 2451545) / 36525
  const L = 280.46646 + 36000.76983 * T + 0.0003032 * T * T, Ma = (357.52911 + 35999.05029 * T - 0.0001537 * T * T) * RAD
  const sun = L + (1.914602 - 0.004817 * T) * Math.sin(Ma) + (0.019993 - 0.000101 * T) * Math.sin(2 * Ma) + 0.000289 * Math.sin(3 * Ma)
  const K = (73.6667 + (1.3958333 * (jd - 2396758)) / 36525) * RAD, I = 7.25 * RAD, theta = (((jd - 2398220) * 360) / 25.38) % 360
  const eta = Math.atan2(-Math.sin(sun * RAD - K) * Math.cos(I), -Math.cos(sun * RAD - K)) / RAD
  return (((eta - theta) % 360) + 360) % 360
}
/** The Sun's north pole in v2's axes: ecliptic longitude 75.76 - 90 degrees, latitude 90 - 7.25 (ascending node 75.76, inclination 7.25), then (x, y, z) -> (x, z, -y). */
const POLE = (() => { const b = (90 - 7.25) * RAD, l = (75.76 - 90) * RAD, ex = Math.cos(b) * Math.cos(l), ey = Math.cos(b) * Math.sin(l), ez = Math.sin(b); return new THREE.Vector3(ex, ez, -ey) })()
/**
 * The sphere's orientation: its +Y is the north pole, and the point at Carrington longitude L0 on the equator faces Earth (`earth`: the direction Sun to Earth). Longitude lon of a point
 * of the sphere (object space) is atan2(-z, x); the map's columns run 0 to 360 degrees of it.
 */
export function sunQuaternion(ms: number, earth: readonly [number, number, number], out = new THREE.Quaternion()): THREE.Quaternion {
  const E = new THREE.Vector3(...earth).normalize(), perp = E.clone().sub(POLE.clone().multiplyScalar(E.dot(POLE))).normalize()
  const X = perp.clone().applyAxisAngle(POLE, -carringtonL0(ms) * RAD), Z = new THREE.Vector3().crossVectors(X, POLE)
  return out.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, POLE, Z))
}
/** `rAU`: the Sun's radius in AU (the page passes it, so this chunk imports nothing from the page chunk). */
export function attachSun(sun: THREE.Mesh, scene: THREE.Scene, rAU: number, onPhoto?: (credit: string) => void) {
  const [A0, A1, A2] = SUN_MAP.ld, tint = sunTint()
  const mat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color().setRGB(...SUN_RGB, THREE.LinearSRGBColorSpace) }, uTex: { value: null as THREE.Texture | null }, uPhoto: { value: 0 } },
    vertexShader: 'varying vec3 vO,vN,vP;void main(){vO=position;vN=normalize(normalMatrix*normal);vec4 m=modelViewMatrix*vec4(position,1.);vP=m.xyz;gl_Position=projectionMatrix*m;}',
    fragmentShader: `uniform vec3 uColor;uniform sampler2D uTex;uniform float uPhoto;varying vec3 vO,vN,vP;
      float h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
      float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
        return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
      void main(){
        float mu=clamp(dot(normalize(vN),normalize(-vP)),0.,1.);
        float n=.5*vn(vO*38.)+.3*vn(vO*95.)+.2*vn(vO*230.);
        vec3 c=uColor*(1.-.6*(1.-mu))*(1.+.55*(n-.5)*(.5+.5*mu));
        vec3 proc=c*mix(vec3(1.,.82,.62),vec3(1.),pow(mu,.4));
        // the map: longitude and latitude of this point of the sphere (object space, so the surface turns with the sphere), the flattened map times the limb darkening, warm white, gamma .9.
        // The longitude wraps at the map's edge, so the derivatives come from whichever of the two longitude codings is continuous here.
        float lo=atan(-vO.z,vO.x)*.15915494,u=fract(lo),u2=fract(lo+.5)-.5,v=asin(clamp(vO.y/length(vO),-1.,1.))*.31830989+.5;
        vec2 gx=vec2(abs(dFdx(u))>.5?dFdx(u2):dFdx(u),dFdx(v)),gy=vec2(abs(dFdy(u))>.5?dFdy(u2):dFdy(u),dFdy(v));
        float fl=textureGrad(uTex,vec2(u,v),gx,gy).r*${(1 / SUN_MAP.store).toFixed(6)};
        vec3 ph=vec3(1.,.94,.8)*pow(max(fl*(${A0}+${A1}*mu+${A2}*mu*mu),0.),.9);
        gl_FragColor=vec4(mix(proc,ph,uPhoto)*vec3(${tint.join(',')}),1.);
      }`,
  })
  const old = sun.geometry
  sun.material = mat
  sun.geometry = new THREE.SphereGeometry(1, 96, 48)
  old.dispose()
  const cMat = new THREE.ShaderMaterial({
    uniforms: { uAmt: { value: 0 } },
    vertexShader: 'varying vec2 vUv;void main(){vUv=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float uAmt;varying vec2 vUv;
      void main(){float r=length(vUv)*4.;if(r<=1.)discard;
        float g=(.34*exp(-(r-1.)*3.5)+.06/(r*r))*(1.-smoothstep(2.4,4.,r));
        gl_FragColor=vec4(vec3(1.,.8,.45)*vec3(${tint.join(',')})*g*uAmt,1.);}`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  })
  const corona = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), cMat)
  corona.scale.setScalar(rAU * 4)
  corona.frustumCulled = false
  corona.renderOrder = 2
  scene.add(corona)
  // The photograph loads the first time the Sun's disc is 20 css px in radius or more (the Sun view); a failed load keeps the procedural surface, silently.
  let asked = false
  const load = () => { asked = true; new THREE.TextureLoader().load(SUN_MAP.file, (t) => { t.colorSpace = THREE.NoColorSpace; t.wrapS = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; t.needsUpdate = true; mat.uniforms.uTex.value = t; photo = true; onPhoto?.(SUN_MAP.credit) }, undefined, () => {}) }
  let photo = false
  /** Every frame: the corona sits at the Sun, faces the camera, and fades in with the Sun's apparent radius `px` (css px); so does the photograph (0 below 14 px: the whole-system Sun is unchanged). */
  return (pos: THREE.Vector3, q: THREE.Quaternion, px: number, on: boolean, ms?: number, earth?: readonly [number, number, number]) => {
    if (!asked && px >= 20) load()
    if (photo && ms !== undefined && earth) sunQuaternion(ms, earth, sun.quaternion) // the surface is fixed to the sphere; the viewer's date sets which side faces Earth
    mat.uniforms.uPhoto.value = photo ? Math.min(1, Math.max(0, (px - 14) / 26)) : 0
    corona.visible = on
    corona.position.copy(pos); corona.quaternion.copy(q)
    cMat.uniforms.uAmt.value = Math.min(1, Math.max(0, (px - 12) / 40))
  }
}
