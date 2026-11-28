import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, test } from 'node:test'
import { closeServer, loadModule } from './helpers/ssr.ts'

after(closeServer)

// SatPOV v2 PR 4 (docs/satpov-v2-pr4-rules.md, E1): the two additive GlobeEngine methods, exercised on a stand-in `this` (no WebGL in node).

type V3 = { x: number; y: number; z: number; set(x: number, y: number, z: number): V3; toArray(): number[] }

test('setCameraPose places the camera, aims it at the target, cancels a camera animation and zeroes every momentum', async () => {
  const THREE = await loadModule<typeof import('three')>('three')
  const { GlobeEngine } = await loadModule<{ GlobeEngine: { prototype: { setCameraPose(this: unknown, p: number[], u: number[], t?: number[]): void } } }>('/src/globe/engine.ts')
  const v2 = (x: number, y: number) => new THREE.Vector2(x, y)
  const controls = { target: new THREE.Vector3(5, 5, 5), _movePrev: v2(0.1, 0.2), _moveCurr: v2(0.4, 0.9), _zoomStart: v2(0, 0.3), _zoomEnd: v2(0, 0.7), _panStart: v2(0.2, 0.2), _panEnd: v2(0.6, 0.1), _lastAngle: 0.25 }
  const camera = new THREE.PerspectiveCamera(40, 1, 0.005, 200)
  const self = { camAnim: { start: 0 }, controls, camera }
  GlobeEngine.prototype.setCameraPose.call(self, [0, 3, 24], [0, 1, 0], [0, 0, 0])
  assert.equal(self.camAnim, null)
  assert.deepEqual((camera.position as unknown as V3).toArray(), [0, 3, 24])
  assert.deepEqual((camera.up as unknown as V3).toArray(), [0, 1, 0])
  assert.deepEqual((controls.target as unknown as V3).toArray(), [0, 0, 0])
  // Looking at the target: the camera's forward (-Z in its frame) points from the position to the target.
  const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion), want = new THREE.Vector3(0, -3, -24).normalize()
  assert.ok(fwd.angleTo(want) < 1e-9, `forward off by ${fwd.angleTo(want)}`)
  assert.ok(controls._movePrev.equals(controls._moveCurr) && controls._zoomStart.equals(controls._zoomEnd) && controls._panStart.equals(controls._panEnd))
  assert.equal(controls._lastAngle, 0)
})

test('pause cancels the animation frame and resume restarts it once; nothing restarts after dispose', async () => {
  const { GlobeEngine } = await loadModule<{ GlobeEngine: { prototype: { pause(this: unknown): void; resume(this: unknown): void } } }>('/src/globe/engine.ts')
  const calls: string[] = []
  const g = globalThis as unknown as { requestAnimationFrame: (f: unknown) => number; cancelAnimationFrame: (id: number) => void }
  const before = { r: g.requestAnimationFrame, c: g.cancelAnimationFrame }
  g.requestAnimationFrame = () => { calls.push('raf'); return 42 }
  g.cancelAnimationFrame = (id) => { calls.push(`cancel ${id}`) }
  try {
    const frame = () => {}
    const self = { raf: 7, frame, disposed: false, handoffPaused: false }
    const { pause, resume } = GlobeEngine.prototype
    resume.call(self) // not paused: no-op
    pause.call(self)
    pause.call(self) // already paused: no second cancel
    assert.deepEqual(calls, ['cancel 7'])
    resume.call(self)
    resume.call(self) // already running: no second frame
    assert.deepEqual(calls, ['cancel 7', 'raf'])
    assert.equal(self.raf, 42)
    pause.call(self)
    self.disposed = true
    resume.call(self)
    assert.deepEqual(calls, ['cancel 7', 'raf', 'cancel 42'])
  } finally {
    g.requestAnimationFrame = before.r
    g.cancelAnimationFrame = before.c
  }
})

test('the engine diff is the two additions: dispose() still does not force the context loss, and the frame loop is unchanged', () => {
  const src = readFileSync(new URL('../src/globe/engine.ts', import.meta.url), 'utf8')
  const dispose = src.slice(src.indexOf('  dispose() {'), src.indexOf('  dispose() {') + 2000)
  assert.doesNotMatch(dispose.slice(0, dispose.indexOf('\n  }\n')), /forceContextLoss/)
  assert.match(src, /setCameraPose\(position: readonly \[number, number, number\]/)
  assert.match(src, /\n {2}pause\(\) \{\n/)
  assert.match(src, /\n {2}resume\(\) \{\n/)
})

// Round 2 (Max): read-only getters and releaseContext(), additions only.
test('getCameraPose reads position, up and target without changing them; texturesLoaded needs both textures; releaseContext force-releases the context', async () => {
  const THREE = await loadModule<typeof import('three')>('three')
  const { GlobeEngine } = await loadModule<{ GlobeEngine: { prototype: { getCameraPose(this: unknown): { position: number[]; up: number[]; target: number[] }; texturesLoaded(this: unknown): boolean; releaseContext(this: unknown): void } } }>('/src/globe/engine.ts')
  const camera = new THREE.PerspectiveCamera(40, 1, 0.005, 200)
  camera.position.set(1, 2, 3)
  camera.up.set(0, 0, 1)
  const self = { camera, controls: { target: new THREE.Vector3(0.5, 0, 0) } }
  const pose = GlobeEngine.prototype.getCameraPose.call(self)
  assert.deepEqual(pose, { position: [1, 2, 3], up: [0, 0, 1], target: [0.5, 0, 0] })
  pose.position[0] = 99
  assert.equal(camera.position.x, 1, 'a copy, not the live vector')
  const tex = (complete: boolean | undefined, night: boolean) => ({ earthUniforms: { dayMap: { value: complete === undefined ? null : { image: { complete } } } }, nightTextureReady: night })
  assert.equal(GlobeEngine.prototype.texturesLoaded.call(tex(true, true)), true)
  assert.equal(GlobeEngine.prototype.texturesLoaded.call(tex(true, false)), false)
  assert.equal(GlobeEngine.prototype.texturesLoaded.call(tex(false, true)), false)
  assert.equal(GlobeEngine.prototype.texturesLoaded.call(tex(undefined, true)), false)
  let lost = 0
  GlobeEngine.prototype.releaseContext.call({ renderer: { forceContextLoss: () => { lost++ } } })
  assert.equal(lost, 1)
})
