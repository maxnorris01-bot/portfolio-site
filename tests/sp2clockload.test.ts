import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { createLoader } from '../src/satpov2/clockload.ts'

test('the engine is not imported at load: creating the loader imports nothing', () => {
  let n = 0
  const l = createLoader(() => { n++; return Promise.resolve({ ok: true }) })
  assert.equal(n, 0)
  assert.equal(l.loaded(), false)
})

test('the engine is imported once, however many controls are pressed', async () => {
  let n = 0
  const l = createLoader(() => { n++; return Promise.resolve({ ok: n }) })
  const [a, b, c] = await Promise.all([l.get(), l.get(), l.get()])
  const d = await l.get()
  assert.equal(n, 1)
  assert.equal(l.loaded(), true)
  assert.equal(a, b); assert.equal(b, c); assert.equal(c, d)
})

test('a failed import is not retried silently: the same rejected promise is returned', async () => {
  let n = 0
  const l = createLoader(() => { n++; return Promise.reject(new Error('offline')) })
  await assert.rejects(l.get(), /offline/); await assert.rejects(l.get(), /offline/)
  assert.equal(n, 1)
})

test('the page never imports the engine or the clock itself: only the row chunk (a dynamic import), and the production hook has no static import of the engine', () => {
  const page = readFileSync(new URL('../src/satpov2/SatpovV2Page.tsx', import.meta.url), 'utf8')
  assert.ok(!/^import .*clockhook/m.test(page) && !/^import .*from '\.\/clock'/m.test(page) && !/^import .*clockrow/m.test(page))
  assert.ok(page.includes("import('./clockrow')"))
  const row = readFileSync(new URL('../src/satpov2/clockrow.ts', import.meta.url), 'utf8')
  assert.ok(!/^import (?!type).*clockhook/m.test(row) && row.includes("import('./clockhook')"), 'the engine is reached through a dynamic import inside the loader only')
})
