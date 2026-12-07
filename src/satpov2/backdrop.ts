// L2: the star and Milky Way backdrop for the v2 view. Hipparcos stars (public/data/stars/hipparcos.bin) and the Gaia glow atlas (stars/v1/glow-o7.jpg in the
// bucket, read only) are drawn at infinity in v2's ecliptic frame: a second pass with its own camera that takes only the view's ORIENTATION, so no move, zoom or
// flight changes a star's direction. Lazy: the page loads this file after it is up, and without the data it simply stays on the plain dark sky.
import * as THREE from 'three'
import { MakeTime, RotateVector, Rotation_EQJ_ECL, Vector } from 'astronomy-engine'
import { GLOW_ATLAS_HEIGHT, GLOW_ATLAS_WIDTH, fillGlowRows } from '../globe/glow'
import { readStarCatalog, starColor } from '../globe/stars'
import type { Settings } from './settings'
import type { SolarView } from './view'

export const STAR_CAP = { desktop: 150000, phone: 50000 }
const R = 50, GW = 1024, GH = 512, BUCKET = 'https://satellite-conjunction-screening.fly.storage.tigris.dev' // the bucket the whole site reads (src/globe/data.ts); stars/v1/ is read only

// ICRS -> ecliptic J2000 (astronomy-engine), then v2's axes (x, z, -y). `e` are the images of the equatorial axes, R = [e1 e2 e3].
const t0 = MakeTime(new Date('2000-01-01T12:00:00Z')), img = (x: number, y: number, z: number) => { const v = RotateVector(Rotation_EQJ_ECL(), new Vector(x, y, z, t0)); return [v.x, v.z, -v.y] }
const E = [img(1, 0, 0), img(0, 1, 0), img(0, 0, 1)]
/** Equatorial direction (unit, ICRS) to the scene's axes. */
export const toScene = (x: number, y: number, z: number): [number, number, number] => [x * E[0][0] + y * E[1][0] + z * E[2][0], x * E[0][1] + y * E[1][1] + z * E[2][1], x * E[0][2] + y * E[1][2] + z * E[2][2]]
const sceneToEq = new THREE.Matrix3().set(E[0][0], E[0][1], E[0][2], E[1][0], E[1][1], E[1][2], E[2][0], E[2][1], E[2][2]) // transpose of the above: scene -> equatorial

const STAR_V = 'uniform float uScale; attribute float aSize; attribute float aAlpha; attribute vec3 aCol; varying vec4 vC;\nvoid main(){ vC=vec4(aCol,aAlpha); gl_PointSize=aSize*uScale; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }'
const STAR_F = 'uniform float uGain; varying vec4 vC;\nvoid main(){ float d=length(gl_PointCoord-0.5)*2.0; float a=vC.a*uGain*(1.0-smoothstep(0.35,1.0,d)); if(a<=0.002) discard; gl_FragColor=vec4(vC.rgb,a);\n#include <colorspace_fragment>\n}'
const GLOW_V = 'varying vec3 vDir; void main(){ vDir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }'
const GLOW_F = 'uniform sampler2D map; uniform mat3 toEq; uniform float gain; uniform float cap; uniform float gam; uniform float sat; varying vec3 vDir;\nvoid main(){ vec3 d=normalize(toEq*normalize(vDir)); float u=fract(0.5-atan(d.y,d.x)/6.28318530718), v=0.5+asin(clamp(d.z,-1.0,1.0))/3.14159265359; vec3 c=pow(texture2D(map,vec2(u,v)).rgb,vec3(gam)); c=mix(vec3(dot(c,vec3(0.299,0.587,0.114))),c,sat)*gain; float m=max(c.r,max(c.g,c.b)); if(m>cap) c*=cap/m; gl_FragColor=vec4(c,1.0);\n#include <colorspace_fragment>\n}'

async function get(url: string, init?: RequestInit) { // at most two attempts per file
  for (let i = 0; ; i++) { try { const r = await fetch(url, init); if (r.ok) return r; if (i) throw new Error(String(r.status)) } catch (e) { if (i) throw e } }
}

export async function sky(view: SolarView, host: HTMLElement, redraw: () => void, settings: Settings) {
  try {
    const [hip, atlas] = await Promise.all([
      get('/data/stars/hipparcos.bin').then((r) => r.arrayBuffer()),
      get(`${BUCKET}/stars/v1/glow-o7.jpg`).then((r) => r.blob()).then((b) => createImageBitmap(b, { colorSpaceConversion: 'none' })),
    ])
    const phone = matchMedia('(pointer: coarse)').matches || innerWidth < 700, cat = readStarCatalog(hip), cap = Math.min(cat.count, phone ? STAR_CAP.phone : STAR_CAP.desktop)
    const c2 = document.createElement('canvas'); c2.width = atlas.width; c2.height = atlas.height
    const g2 = c2.getContext('2d', { willReadFrequently: true })!; g2.drawImage(atlas, 0, 0)
    const raw = g2.getImageData(0, 0, atlas.width, atlas.height).data
    if (atlas.width !== GLOW_ATLAS_WIDTH || atlas.height !== GLOW_ATLAS_HEIGHT) throw new Error('glow size')
    // stars
    const pos = new Float32Array(cap * 3), size = new Float32Array(cap), alpha = new Float32Array(cap), col = new Float32Array(cap * 3)
    for (let i = 0; i < cap; i++) {
      const s = toScene(cat.dirJ2000[i * 3], cat.dirJ2000[i * 3 + 1], cat.dirJ2000[i * 3 + 2]), m = cat.mag[i], c = starColor(cat.bv[i])
      pos.set([s[0] * R, s[1] * R, s[2] * R], i * 3); col.set(c, i * 3)
      size[i] = 1 + 2 * Math.min(1, Math.max(0, (5 - m) / 4)); alpha[i] = 0.45 * Math.min(1, Math.max(0.1, 0.9 * Math.pow(10, -0.2 * (m - 1))))
    }
    const sg = new THREE.BufferGeometry()
    sg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); sg.setAttribute('aSize', new THREE.BufferAttribute(size, 1)); sg.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1)); sg.setAttribute('aCol', new THREE.BufferAttribute(col, 3))
    const sm = new THREE.ShaderMaterial({ uniforms: { uScale: { value: 1 }, uGain: { value: 1 } }, vertexShader: STAR_V, fragmentShader: STAR_F, transparent: true, depthTest: false, depthWrite: false })
    const points = new THREE.Points(sg, sm); points.frustumCulled = false
    // glow: a longitude-latitude map built in slices
    const gdat = new Uint8Array(GW * GH * 4)
    for (let y = 0; y < GH; y += 32) { fillGlowRows(raw, gdat, GW, GH, y, Math.min(GH, y + 32)); await new Promise((r) => setTimeout(r, 0)); if (!host.isConnected) return }
    const tex = new THREE.DataTexture(gdat, GW, GH, THREE.RGBAFormat, THREE.UnsignedByteType)
    tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = THREE.RepeatWrapping; tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false; tex.needsUpdate = true
    const gm = new THREE.ShaderMaterial({ uniforms: { map: { value: tex }, toEq: { value: sceneToEq }, gain: { value: 1 }, cap: { value: 1 }, gam: { value: 1.35 }, sat: { value: 0.6 } }, vertexShader: GLOW_V, fragmentShader: GLOW_F, side: THREE.BackSide, depthTest: false, depthWrite: false })
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(R * 1.2, 48, 24), gm); sphere.frustumCulled = false; sphere.renderOrder = -1
    const scene = new THREE.Scene(); scene.add(sphere, points)
    const bcam = new THREE.PerspectiveCamera(60, 1, 1, 200)
    const credit = document.createElement('p'); credit.className = 'sp2-skycredit'
    credit.textContent = 'Stars: ESA Hipparcos and Gaia DR3 (CC BY-NC 3.0 IGO).'; host.append(credit)
    const cv = host.querySelector<HTMLElement>('.sp2-canvas')! // the Earth hand-off hides it while the globe engine shows: the sky pauses with it (no double sky)
    const bd = {
      draw(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera, g: number) {
        const b = settings.backdrop
        const off = cv.style.visibility === 'hidden'
        credit.hidden = off
        if (off) return
        bcam.fov = camera.fov; bcam.aspect = camera.aspect; bcam.quaternion.copy(camera.quaternion); bcam.updateProjectionMatrix(); bcam.updateMatrixWorld()
        // Tuning-only levels (the dev panel adds them; settings.ts does not carry them): master brightness, glow gamma and saturation, phone dim.
        const x = b as unknown as Record<string, number | undefined>, m = (x.master ?? 4.5) * (phone ? x.phoneDim ?? 1 : 1), dim = (1 - (1 - g) * (1 - b.dim)) * m
        sm.uniforms.uScale.value = b.size * renderer.getPixelRatio(); sm.uniforms.uGain.value = b.bright * dim
        gm.uniforms.gain.value = b.glow * dim; gm.uniforms.cap.value = b.cap * dim; gm.uniforms.gam.value = x.gamma ?? 1.35; gm.uniforms.sat.value = x.sat ?? 0.5
        sphere.position.copy(bcam.position); points.visible = true
        renderer.render(scene, bcam)
      },
      dispose() { sg.dispose(); sm.dispose(); sphere.geometry.dispose(); gm.dispose(); tex.dispose(); credit.remove() },
    }
    if (import.meta.env.DEV) (window as unknown as { __sky: unknown }).__sky = { toScene, cat, pos, glow: gdat, GW, GH, bd, points, sphere, settings }
    if (!host.isConnected) { bd.dispose(); return }
    // Leaving the page removes the host: free the sky's GPU memory then (the page's own teardown does not know about it).
    const obs = new MutationObserver(() => { if (!host.isConnected) { obs.disconnect(); bd.dispose() } })
    obs.observe(document.body, { childList: true, subtree: true })
    view.layers.sky = bd; redraw()
  } catch (e) {
    if (import.meta.env.DEV) console.warn('backdrop:', e)
  }
}
