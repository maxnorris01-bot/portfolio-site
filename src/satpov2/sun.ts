// SatPOV v2 (B4, U1): the Sun's procedural surface, loaded after the page is up (it keeps the main v2 chunk small). No image files and no new requests:
// granulation from layered 3D value noise on the sphere, limb darkening (linear law, u = 0.6) with a slight reddening at the limb, and a soft corona on a
// camera-facing quad just outside the limb. No sunspots (that would be invented data).
import * as THREE from 'three'

const SUN_COLOR = 0xffd24a
/** `rAU`: the Sun's radius in AU (the page passes it, so this chunk imports nothing from the page chunk). */
export function attachSun(sun: THREE.Mesh, scene: THREE.Scene, rAU: number) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(SUN_COLOR) } },
    vertexShader: 'varying vec3 vO,vN,vP;void main(){vO=position;vN=normalize(normalMatrix*normal);vec4 m=modelViewMatrix*vec4(position,1.);vP=m.xyz;gl_Position=projectionMatrix*m;}',
    fragmentShader: `uniform vec3 uColor;varying vec3 vO,vN,vP;
      float h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
      float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
        return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
      void main(){
        float mu=clamp(dot(normalize(vN),normalize(-vP)),0.,1.);
        float n=.5*vn(vO*38.)+.3*vn(vO*95.)+.2*vn(vO*230.);
        vec3 c=uColor*(1.-.6*(1.-mu))*(1.+.55*(n-.5)*(.5+.5*mu));
        gl_FragColor=vec4(c*mix(vec3(1.,.82,.62),vec3(1.),pow(mu,.4)),1.);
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
  /** Every frame: the corona sits at the Sun, faces the camera, and fades in with the Sun's apparent radius `px` (css px). */
  return (pos: THREE.Vector3, q: THREE.Quaternion, px: number, on: boolean) => {
    corona.visible = on
    corona.position.copy(pos); corona.quaternion.copy(q)
    cMat.uniforms.uAmt.value = Math.min(1, Math.max(0, (px - 12) / 40))
  }
}
