// PR 6 Stage B gate support: run an old gate with the craft layer ON. The old gates answer the whole bucket with 404 (so no craft would load); this preload, loaded with
//   node --import scripts/satpov-v2-gate/craft-on.mjs scripts/satpov-v2-gate/<gate>.mjs
// adds a route after each of a gate's bucket routes (the later route wins) that serves craft/v1/manifest.json and its tables from files (CRAFT_DIR, default /tmp/craft: a curl of the
// live bucket). The real bucket sends a table as gzip bytes with Content-Encoding: gzip and the browser decodes it; a Playwright-fulfilled response is NOT decoded by the browser, so the
// stub sends the decoded bytes (what the page receives from the real bucket; the one run against the live bucket covers the real path). CRAFT_STUB=block aborts the craft requests
// instead (the blocked-network control); CRAFT_STUB=live leaves them to the real bucket.
import { createRequire } from 'node:module'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
const require = createRequire(`${process.env.PLAYWRIGHT_DIR ?? process.cwd()}/package.json`)
const { chromium } = require('playwright')
const dir = process.env.CRAFT_DIR ?? '/tmp/craft', mode = process.env.CRAFT_STUB ?? 'files'
export const served = []
const handler = (r) => {
  const path = new URL(r.request().url()).pathname.replace(/^.*\/craft\/v1\//, '')
  if (mode === 'block') return r.abort()
  const f = join(dir, path)
  served.push(path)
  if (!existsSync(f)) return r.fulfill({ status: 404, body: '' })
  const gz = path.endsWith('.gz'), raw = readFileSync(f)
  return r.fulfill({ status: 200, contentType: gz ? 'application/octet-stream' : 'application/json', headers: { 'access-control-allow-origin': '*' }, body: gz ? gunzipSync(raw) : raw })
}
if (mode !== 'live') {
  const launch = chromium.launch.bind(chromium)
  chromium.launch = async (...a) => {
    const b = await launch(...a), nc = b.newContext.bind(b)
    b.newContext = async (...x) => {
      const ctx = await nc(...x), route = ctx.route.bind(ctx), serve = () => route('**/craft/v1/**', handler)
      await serve() // gates that register no bucket route of their own
      ctx.route = async (pat, h, o) => { await route(pat, h, o); if (typeof pat === 'string' && pat.includes('tigris')) await serve() } // and again after one that does
      return ctx
    }
    return b
  }
}
