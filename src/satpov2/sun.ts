// SatPOV v2 (B4, U1): the Sun's procedural surface, loaded after the page is up (it keeps the main v2 chunk small). No image files and no new requests:
// granulation from layered 3D value noise on the sphere, limb darkening (linear law, u = 0.6) with a slight reddening at the limb, and a soft corona on a
// camera-facing quad just outside the limb. No sunspots (that would be invented data).
import * as THREE from 'three'

const SUN_COLOR = 0xffd24a
// A3: the real photograph (NASA SDO / HMI continuum, 2026-12-01 12:11 UTC; licence record in docs/imagery-credits.md). A fixed picture, not tied to the viewer's date.
export const SUN_PHOTO = { file: '/textures/sun/sdo-hmi-continuum-2026-12-01.jpg', credit: 'Sun: photograph by NASA’s Solar Dynamics Observatory (HMI), 1 Dec 2026 12:11 UTC, not the Sun’s appearance today. Courtesy of NASA/SDO and the AIA, EVE, and HMI science teams.' }
/** `rAU`: the Sun's radius in AU (the page passes it, so this chunk imports nothing from the page chunk). */
export function attachSun(sun: THREE.Mesh, scene: THREE.Scene, rAU: number, onPhoto?: (credit: string) => void) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(SUN_COLOR) }, uTex: { value: null as THREE.Texture | null }, uPhoto: { value: 0 } },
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
        // the photograph: the disc as the camera sees it (the view-space normal's x and y), the picture's limb at .4575 of its width, its own limb darkening and spots, warm white, gamma .9
        vec3 ph=vec3(1.,.94,.8)*pow(max(texture2D(uTex,vec2(.49951,.50073)+normalize(vN).xy*.4575).r/.495,0.),.9);
        gl_FragColor=vec4(mix(proc,ph,uPhoto),1.);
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
        gl_FragColor=vec4(vec3(1.,.8,.45)*g*uAmt,1.);}`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  })
  const corona = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), cMat)
  corona.scale.setScalar(rAU * 4)
  corona.frustumCulled = false
  corona.renderOrder = 2
  scene.add(corona)
  // The photograph loads the first time the Sun's disc is 20 css px in radius or more (the Sun view); a failed load keeps the procedural surface, silently.
  let asked = false
  const load = () => { asked = true; new THREE.TextureLoader().load(SUN_PHOTO.file, (t) => { t.colorSpace = THREE.NoColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; t.needsUpdate = true; mat.uniforms.uTex.value = t; photo = true; onPhoto?.(SUN_PHOTO.credit) }, undefined, () => {}) }
  let photo = false
  /** Every frame: the corona sits at the Sun, faces the camera, and fades in with the Sun's apparent radius `px` (css px); so does the photograph (0 below 14 px: the whole-system Sun is unchanged). */
  return (pos: THREE.Vector3, q: THREE.Quaternion, px: number, on: boolean) => {
    if (!asked && px >= 20) load()
    mat.uniforms.uPhoto.value = photo ? Math.min(1, Math.max(0, (px - 14) / 26)) : 0
    corona.visible = on
    corona.position.copy(pos); corona.quaternion.copy(q)
    cMat.uniforms.uAmt.value = Math.min(1, Math.max(0, (px - 12) / 40))
  }
}
