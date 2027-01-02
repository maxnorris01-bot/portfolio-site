// L2: the star and Milky Way backdrop for the v2 view. Hipparcos stars (public/data/stars/hipparcos.bin) and the Gaia glow atlas (stars/v1/glow-o7.jpg in the
// bucket, read only) are drawn at infinity in v2's ecliptic frame: a second pass with its own camera that takes only the view's ORIENTATION, so no move, zoom or
// flight changes a star's direction. Lazy: the page loads this file after it is up, and without the data it simply stays on the plain dark sky.
import * as THREE from 'three'
import { MakeTime, RotateVector, Rotation_EQJ_ECL, Vector } from 'astronomy-engine'
import { GLOW_ATLAS_HEIGHT, GLOW_ATLAS_WIDTH, fillGlowRows, glowGain } from '../globe/glow'
import { GLOW_DEFAULT, STAR_LOOK_DEFAULT } from '../globe/glowtuning'
import { readStarCatalog, starColor, starUniforms, wideLimitWeight } from '../globe/stars'
import type { Settings } from './settings'
import { effectOn } from './parfx'
import { behindEarthDisc, pickBody, projectPose, type BodyCand } from './vfhbody'
import { createSkyTools, type SkyToolsCtx } from './skytools'
import { attachSun } from './sun'
import type { SolarView } from './view'

export const STAR_CAP = { desktop: 150000, phone: 50000 }
/**
 * C1 (S1): the one place the star brightness is matched to the old tool's (v1). Measured (docs/satpov-v2-c1.md, S0): v2's stars at full brightness were 0.965 of v1's pixel for pixel, and v2 dimmed its sky to 0.35 (the glow gain with it)
 * in every focus view, so the pixel counts above 64 / 128 / 200 were 12 / 0.1 / 0% of v1's there. `bright`: the star brightness multiplier (v1's own is 1.1; 1.14 would divide out the 0.965, 1.125 puts the counts of every view,
 * at 58.7 and 40 degrees, within the 10% band); `focusDim`: the factor the sky dims to in a focus view (1: no dim, as v1). Applied to the settings when the sky loads (the settings file stays in the page's own chunk).
 */
export const V1_SKY_MATCH = { bright: 1.125, focusDim: 1 } as const
const R = 50, GW = 1024, GH = 512, BUCKET = 'https://satellite-conjunction-screening.fly.storage.tigris.dev' // the bucket the whole site reads (src/globe/data.ts); stars/v1/ is read only

// ICRS -> ecliptic J2000 (astronomy-engine), then v2's axes (x, z, -y). `e` are the images of the equatorial axes, R = [e1 e2 e3].
const t0 = MakeTime(new Date('2000-01-01T12:00:00Z')), img = (x: number, y: number, z: number) => { const v = RotateVector(Rotation_EQJ_ECL(), new Vector(x, y, z, t0)); return [v.x, v.z, -v.y] }
const E = [img(1, 0, 0), img(0, 1, 0), img(0, 0, 1)]
/** Equatorial direction (unit, ICRS) to the scene's axes. */
export const toScene = (x: number, y: number, z: number): [number, number, number] => [x * E[0][0] + y * E[1][0] + z * E[2][0], x * E[0][1] + y * E[1][1] + z * E[2][1], x * E[0][2] + y * E[1][2] + z * E[2][2]]
const sceneToEq = new THREE.Matrix3().set(E[0][0], E[0][1], E[0][2], E[1][0], E[1][1], E[1][2], E[2][0], E[2][1], E[2][2]) // transpose of the above: scene -> equatorial

// B3 (S2): the star look is the original SatPOV tab's (src/globe/space.ts shader and stars.ts rules, copied here so this chunk does not import the whole engine): limiting magnitude from the
// field of view (6.5 at 60 degrees, plus 3.5 at wide fields), size and alpha by magnitude above it, a Gaussian point, 1.5 px minimum. The glow uses the original's gain 0.2, saturation 0.6, gamma 1.35,
// scaled by glowGain(fov). TEMPORARY, for removal in PR 10: in dev, ?sky=mine restores Max's 2026-12-06 look (the old per-star size and alpha, master 4.5, cap 0.03, size 1.35, glow 0.07, saturation 0.5).
const MINE = import.meta.env.DEV && new URLSearchParams(location.search).get('sky') === 'mine'
export const MINE_LOOK = { glow: 0.07, cap: 0.03, size: 1.35, bright: 1, master: 4.5, sat: 0.5 }
const STAR_V2 = 'attribute float aMag; attribute vec3 aCol; uniform float limitMag; uniform float grow; uniform float narrow; uniform float dim; uniform float bright; uniform float sizeMul; uniform float pixelRatio; varying vec3 vC; varying float vA;\nvoid main(){ float above=limitMag-aMag; if(above<=0.0){ gl_Position=vec4(2.0,2.0,2.0,1.0); gl_PointSize=0.0; return; } float sizePx=min(9.0,(1.2+0.55*above)*grow); float fadeIn=min(1.0,above/1.5); vA=min(1.0,(0.35+0.15*above)*fadeIn)*narrow*dim*bright; vC=aCol; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); gl_PointSize=max(1.5,sizePx*sizeMul*pixelRatio); }'
const STAR_F2 = 'varying vec3 vC; varying float vA;\nvoid main(){ vec2 c=gl_PointCoord-0.5; float a=exp(-dot(c,c)*18.0); gl_FragColor=vec4(vC,vA*a);\n#include <colorspace_fragment>\n}'
const STAR_V = 'uniform float uScale; attribute float aSize; attribute float aAlpha; attribute vec3 aCol; varying vec4 vC;\nvoid main(){ vC=vec4(aCol,aAlpha); gl_PointSize=aSize*uScale; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }'
const STAR_F = 'uniform float uGain; varying vec4 vC;\nvoid main(){ float d=length(gl_PointCoord-0.5)*2.0; float a=vC.a*uGain*(1.0-smoothstep(0.35,1.0,d)); if(a<=0.002) discard; gl_FragColor=vec4(vC.rgb,a);\n#include <colorspace_fragment>\n}'
const GLOW_V = 'varying vec3 vDir; void main(){ vDir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }'
const GLOW_F = 'uniform sampler2D map; uniform mat3 toEq; uniform float gain; uniform float cap; uniform float gam; uniform float sat; varying vec3 vDir;\nvoid main(){ vec3 d=normalize(toEq*normalize(vDir)); float u=fract(0.5-atan(d.y,d.x)/6.28318530718), v=0.5+asin(clamp(d.z,-1.0,1.0))/3.14159265359; vec3 c=pow(texture2D(map,vec2(u,v)).rgb,vec3(gam)); c=mix(vec3(dot(c,vec3(0.299,0.587,0.114))),c,sat)*gain; float m=max(c.r,max(c.g,c.b)); if(m>cap) c*=cap/m; gl_FragColor=vec4(c,1.0);\n#include <colorspace_fragment>\n}'

async function get(url: string, init?: RequestInit) { // at most two attempts per file
  for (let i = 0; ; i++) { try { const r = await fetch(url, init); if (r.ok) return r; if (i) throw new Error(String(r.status)) } catch (e) { if (i) throw e } }
}

export async function sky(view: SolarView, host: HTMLElement, redraw: () => void, settings: Settings, pose?: SkyToolsCtx['pose'], aim?: SkyToolsCtx['aim']) {
  settings.backdrop.bright = V1_SKY_MATCH.bright; settings.backdrop.dim = V1_SKY_MATCH.focusDim
  view.setSunLook((m, sc, r) => attachSun(m, sc, r, (credit) => { view.sunPhoto = credit; view.onSunPhoto?.(); redraw() }, view.sunTint)) // B4 (U1): the Sun's procedural surface rides in this lazy chunk
  try {
    const [hip, atlas] = await Promise.all([
      get('/data/stars/hipparcos.bin').then((r) => r.arrayBuffer()),
      get(`${BUCKET}/stars/v1/glow-o7.jpg`).then((r) => r.blob()).then((b) => createImageBitmap(b, { colorSpaceConversion: 'none' })),
    ])
    if (view.renderer.getContext().isContextLost()) return // dev's double mount: this view was torn down while its data loaded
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
    sg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); sg.setAttribute('aSize', new THREE.BufferAttribute(size, 1)); sg.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1)); sg.setAttribute('aCol', new THREE.BufferAttribute(col, 3)); sg.setAttribute('aMag', new THREE.BufferAttribute(Float32Array.from(cat.mag.subarray(0, cap)), 1))
    const sm = new THREE.ShaderMaterial({ uniforms: { uScale: { value: 1 }, uGain: { value: 1 }, limitMag: { value: 6.5 }, grow: { value: 1 }, narrow: { value: 1 }, dim: { value: 1 }, bright: { value: 1 }, sizeMul: { value: 1 }, pixelRatio: { value: 1 } }, vertexShader: MINE ? STAR_V : STAR_V2, fragmentShader: MINE ? STAR_F : STAR_F2, transparent: true, depthTest: false, depthWrite: false })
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
    const tools = createSkyTools({ host, redraw, cat, pos, R, cap, scene, bcam, view, pose, aim })
    // C2 (U6): while View from here is on, the engine's camera turns the sky too (its forward and up in the engine's axes: x, z, -y of the equatorial frame)
    let vc: { f: [number, number, number]; u: [number, number, number]; fov: number; p: [number, number, number] } | null = null
    host.addEventListener('sp2-viewcam', (e) => { vc = (e as CustomEvent<typeof vc>).detail; if (vc) { const q = vc.p, n = Math.hypot(...q) || 1; tools.setEarth(new THREE.Vector3(...toScene(-q[0] / n, q[2] / n, -q[1] / n)), Math.asin(Math.min(1, 1 / n))) } else tools.setEarth(null, 0); view.setLayers({ bodies: !vc }); redraw() }) // (v2's own globes stay out of the picture under the engine: its Earth is the only Earth)
    // B1: v2's own picture under the engine (the other planets, the Sun, the names) used to be drawn at a fixed 40 degrees looking at the Earth's centre, so it showed a second, static Earth. While View from here is on it is drawn
    // with the satellite's own camera (position, forward, up, zoom): one camera for the engine, the stars and this picture.
    const ev = (v: [number, number, number]) => new THREE.Vector3(...toScene(v[0], -v[2], v[1])), render0 = view.render.bind(view), setFov0 = view.setFov.bind(view)
    view.render = (po) => {
      const e = view.world.planets.find((q) => q.name === 'Earth')
      if (!vc || !e) return render0(po)
      const f = ev(vc.f), pos = ev(vc.p).multiplyScalar(e.radiusKm / 149597870.7).add(new THREE.Vector3(...e.pos))
      render0({ pos: pos.toArray(), target: pos.clone().add(f).toArray(), up: ev(vc.u).toArray() } as typeof po)
    }
    view.setFov = (d) => setFov0(vc ? vc.fov : d)
    // C3j 2: a tap in View from here on a planet or the Sun. The solar bodies are drawn with the satellite's camera (view.render above) but the engine's box takes the clicks and mount.ts's own pick uses the page's pose, so nothing hit-tested them and the tap went on to the stars.
    // earthsat.ts asks (the detail carries the tap, in css px of the box; `name` comes back): the nearest planet or the Sun within 10 px (16 touch) of its marker or disc, not one behind the Earth's disc.
    host.addEventListener('sp2-vfhbody', (e) => {
      const d = (e as CustomEvent<{ x: number; y: number; touch: boolean; name?: string | null; at?: string; pos?: { x: number; y: number; r: number; behind: boolean } | null }>).detail, earth = view.world.planets.find((q) => q.name === 'Earth')
      if (!vc || !earth) return
      const cv = view.renderer.domElement, w = cv.clientWidth, h = cv.clientHeight, n = Math.hypot(...vc.p) || 1, k = earth.radiusKm / 149597870.7, c = ev(vc.p).multiplyScalar(k).add(new THREE.Vector3(...earth.pos)), f = ev(vc.f)
      const pose = { pos: c.toArray(), target: c.clone().add(f).toArray(), up: ev(vc.u).toArray() }, toE = new THREE.Vector3(...earth.pos).sub(c).normalize(), limb = Math.asin(Math.min(1, 1 / n))
      const cands: BodyCand[] = []
      for (const t of [{ name: 'Sun', pos: [0, 0, 0] as [number, number, number], rAU: 0.00465 }, ...view.world.planets.filter((q) => q.name !== 'Earth').map((q) => ({ name: q.name as string, pos: q.pos, rAU: q.radiusKm / 149597870.7 }))]) {
        const pp = projectPose(pose.pos, pose.target, pose.up, t.pos, w, h, vc.fov); if (!pp) continue
        const v = new THREE.Vector3(...t.pos).sub(c), dist = v.length()
        cands.push({ name: t.name, x: pp[0], y: pp[1], discPx: (Math.atan(t.rAU / dist) / ((vc.fov * Math.PI) / 360)) * (h / 2), angle: Math.acos(Math.max(-1, Math.min(1, v.normalize().dot(toE)))) })
      }
      const best = pickBody(cands, d.x, d.y, d.touch, limb)
      d.name = best
      const want = d.at ?? best, cc = want ? cands.find((q) => q.name === want) : undefined // C3k: where a named body is (the ring on the selected one, the hover ring)
      d.pos = cc ? { x: cc.x, y: cc.y, r: cc.discPx, behind: behindEarthDisc(cc.angle, limb) } : null
    })
    // C3d P1b: the first drag in a view where star depth is on loads it (skypar.ts); until then the sky is exactly as it was
    let par: (() => void) | undefined, parLoad = false
    const onDrag = (e: Event) => { if (parLoad || (e.target as HTMLElement).tagName === 'INPUT' || !((e as PointerEvent).buttons || (e as KeyboardEvent).key?.startsWith('Arrow'))) return; const [b, t] = (host.dataset.fx ?? '|0').split('|'); if (!effectOn(b, +t)) return; parLoad = true; void import('./skypar').then((m) => { par = m.start({ host, pos, cap, R, geom: sg, pose, repos: tools.repos, redraw }) }) }
    host.addEventListener('pointermove', onDrag, true); host.addEventListener('keydown', onDrag, true)
    const bd = {
      tap: tools.tap,
      tools,
      draw(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera, g: number) {
        const b = settings.backdrop
        const off = cv.style.visibility === 'hidden'
        credit.hidden = off
        if (off) { tools.frame(true); return }
        par?.()
        bcam.fov = camera.fov; bcam.aspect = camera.aspect; bcam.quaternion.copy(camera.quaternion)
        if (import.meta.env.DEV) (bd as unknown as { lastCam: unknown }).lastCam = { q: camera.quaternion.toArray(), fov: camera.fov } // (the check: v2's own camera against the satellite's)
        // (the up vector is squared against the forward one, as the engine's lookAt does)
        if (vc) { const sc = (v: [number, number, number]) => new THREE.Vector3(...toScene(v[0], -v[2], v[1])), f = sc(vc.f).normalize(), r = new THREE.Vector3().crossVectors(f, sc(vc.u)).normalize(), u = new THREE.Vector3().crossVectors(r, f); bcam.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(r, u, f.clone().negate())); bcam.fov = vc.fov }
        bcam.updateProjectionMatrix(); bcam.updateMatrixWorld()
        const dimV = 1 - (1 - g) * (1 - b.dim) // the focused dim (v2's own; the original dims only for the Earth in view)
        if (MINE) {
          // Tuning-only levels (the dev panel adds them; settings.ts does not carry them): master brightness, glow gamma and saturation, phone dim.
          const x = b as unknown as Record<string, number | undefined>, m = (x.master ?? MINE_LOOK.master) * (phone ? x.phoneDim ?? 1 : 1), dim = dimV * m
          sm.uniforms.uScale.value = MINE_LOOK.size * renderer.getPixelRatio(); sm.uniforms.uGain.value = MINE_LOOK.bright * dim
          gm.uniforms.gain.value = MINE_LOOK.glow * dim; gm.uniforms.cap.value = MINE_LOOK.cap * dim; gm.uniforms.gam.value = x.gamma ?? 1.35; gm.uniforms.sat.value = x.sat ?? MINE_LOOK.sat
        } else {
          const x = b as unknown as Record<string, number | undefined>, u = starUniforms(camera.fov), m = x.master ?? 1
          Object.assign(sm.uniforms, { limitMag: { value: u.limitMag + STAR_LOOK_DEFAULT.limitOffset * wideLimitWeight(camera.fov) }, grow: { value: u.grow }, narrow: { value: u.narrow }, dim: { value: dimV * m }, bright: { value: b.bright }, sizeMul: { value: b.size }, pixelRatio: { value: renderer.getPixelRatio() } })
          gm.uniforms.gain.value = b.glow * glowGain(camera.fov) * dimV * m; gm.uniforms.cap.value = b.cap; gm.uniforms.gam.value = x.gamma ?? GLOW_DEFAULT.gamma; gm.uniforms.sat.value = x.sat ?? GLOW_DEFAULT.saturation
        }
        sphere.position.copy(bcam.position); points.visible = true
        renderer.render(scene, bcam)
        tools.frame()
      },
      dispose() { view.render = render0; view.setFov = setFov0; tools.dispose(); sg.dispose(); sm.dispose(); sphere.geometry.dispose(); gm.dispose(); tex.dispose(); credit.remove() },
    }
    if (import.meta.env.DEV) (window as unknown as { __sky: unknown }).__sky = { toScene, cat, pos, glow: gdat, GW, GH, bd, points, sphere, settings, tools, bcam, tap: tools.tap }
    if (!host.isConnected) { bd.dispose(); return }
    // Leaving the page removes the host: free the sky's GPU memory then (the page's own teardown does not know about it).
    const obs = new MutationObserver(() => { if (!host.isConnected) { obs.disconnect(); bd.dispose() } })
    obs.observe(document.body, { childList: true, subtree: true })
    view.layers.sky = bd; redraw()
  } catch (e) {
    if (import.meta.env.DEV) console.warn('backdrop:', e)
  }
}
