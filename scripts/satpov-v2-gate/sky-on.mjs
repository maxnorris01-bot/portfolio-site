// L2 gate support: run an old gate with the star backdrop ON. The old gates answer the bucket with 404 (the glow atlas would not load, so the sky would stay off); this preload,
// loaded with `node --import scripts/satpov-v2-gate/sky-on.mjs scripts/satpov-v2-gate/<gate>.mjs`, adds a route after each of a gate's bucket routes that serves the glow atlas
// from /tmp/glow-o7.jpg (a read of stars/v1/glow-o7.jpg; the bucket answers only the production origin). Hipparcos comes from the page's own origin.
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
const require = createRequire(`${process.env.PLAYWRIGHT_DIR ?? process.cwd()}/package.json`)
const { chromium } = require('playwright')
const glow = readFileSync('/tmp/glow-o7.jpg')
const launch = chromium.launch.bind(chromium)
chromium.launch = async (...a) => {
  const b = await launch(...a), nc = b.newContext.bind(b)
  b.newContext = async (...x) => {
    const ctx = await nc(...x), route = ctx.route.bind(ctx), serve = () => route('**/stars/v1/glow-o7.jpg', (r) => r.fulfill({ status: 200, contentType: 'image/jpeg', headers: { 'access-control-allow-origin': '*' }, body: glow }))
    await serve() // gates that register no bucket route of their own
    ctx.route = async (pat, h, o) => { await route(pat, h, o); if (typeof pat === 'string' && pat.includes('tigris')) await serve() } // and again after one that does (the later route wins)
    return ctx
  }
  return b
}
