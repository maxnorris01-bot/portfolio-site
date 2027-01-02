// C3i 4: a gap in the imagery shows the Earth's base map (pure pixel logic of src/satpov2/imagegap.ts).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ALPHA_MIN, clearHoles, composeOver, isHole } from '../src/satpov2/imagegap.ts'

test('holes: transparent pixels and GIBS\'s pure black fill; dark but real pixels are not holes', () => {
  assert.equal(isHole(0, 0, 0, 0), true)
  assert.equal(isHole(200, 100, 50, 0), true, 'a transparent pixel is a hole whatever its colour')
  assert.equal(isHole(0, 0, 0, 255), true, 'the black no-data fill')
  assert.equal(isHole(3, 2, 1, 255), true)
  assert.equal(isHole(4, 0, 0, 255), false)
  assert.equal(isHole(10, 12, 20, 255), false, 'a dark ocean pixel stays')
  assert.equal(isHole(10, 12, 20, ALPHA_MIN - 1), true)
  assert.equal(isHole(10, 12, 20, ALPHA_MIN), false)
})

test('clearHoles: holes fully transparent, the rest fully opaque, the count returned', () => {
  const px = new Uint8ClampedArray([0, 0, 0, 255, 90, 120, 60, 255, 30, 30, 30, 0, 200, 200, 200, 120])
  assert.equal(clearHoles(px), 2)
  assert.deepEqual([...px], [0, 0, 0, 0, 90, 120, 60, 255, 0, 0, 0, 0, 200, 200, 200, 255])
})

test('a strip with no data shows the base map, never black and never transparent', () => {
  const base: [number, number, number] = [30, 70, 120]
  assert.deepEqual(composeOver(base, [0, 0, 0, 0]), base, 'a transparent strip')
  assert.deepEqual(composeOver(base, [0, 0, 0, 255]), base, 'an all-black strip')
  assert.deepEqual(composeOver(base, [250, 250, 250, 255]), [250, 250, 250], 'complete imagery (a cloud) is untouched')
  assert.deepEqual(composeOver(base, [60, 100, 40, 255]), [60, 100, 40])
})
