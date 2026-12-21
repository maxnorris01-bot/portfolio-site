// SatPOV v2 A13: the shared frame-by-frame flight recorder (lockfly, shells, comfort, aim and flights gates). Runs a flight in the craft harness with the injected clock and records, per frame, the camera (position, look
// direction, roll), the destination's distance and screen position, where every body is on screen, the drawn size of the craft being flown to, the lock pulse, the distance spheres' state, and the live message.
export const FLIGHTS = [
  { id: 'Jupiter to Saturn', from: 'Jupiter', to: 'Saturn' }, { id: 'Saturn to Jupiter', from: 'Saturn', to: 'Jupiter' }, { id: 'Jupiter to Voyager 2', from: 'Jupiter', to: 'voyager-2' }, { id: 'Voyager 2 to Jupiter', from: 'voyager-2', to: 'Jupiter' },
  { id: 'System view to Voyager 2', from: 'system', to: 'voyager-2' }, { id: 'Voyager 2 to system', from: 'voyager-2', to: 'system' }, { id: 'System view to New Horizons', from: 'system', to: 'new-horizons' },
  { id: 'Earth to Mars', from: 'Earth', to: 'Mars' }, { id: 'Juno to Earth', from: 'juno', to: 'Earth' }, { id: 'Juno to JWST', from: 'juno', to: 'jwst' },
]
export const EXTRA = [{ id: 'System view to Voyager 1', from: 'system', to: 'voyager-1' }, { id: 'Voyager 2 to Sun', from: 'voyager-2', to: 'Sun' }, { id: 'Voyager 1 to Sun', from: 'voyager-1', to: 'Sun' }, { id: 'New Horizons to Earth', from: 'new-horizons', to: 'Earth' }]
export const isLong = (fl) => /voyager|new-horizons/.test(fl.from + ' ' + fl.to)
export async function record(browser, errors, OURS, url, fl, extra = '', ctxOpts = {}) {
  const w = 1280, h = 720, ctx = await browser.newContext({ viewport: { width: w, height: h }, ...ctxOpts }), p = await ctx.newPage()
  const reqs = []; p.on('request', (q) => reqs.push(q.url())); p.on('pageerror', (e) => errors.push(`page: ${e}`)); p.on('console', (m) => { if (m.type() === 'error' && OURS(m.text())) errors.push(`console: ${m.text()}`) })
  await p.goto(`${url}/scripts/satpov-v2-gate/harness/craft.html${extra === '?wire' ? '?shells=wire' : extra === '?sphere' ? '?shells=sphere' : `?t=2026-12-06T12:00:00Z&w=${w}&h=${h}&dpr=1${extra}`}`); if (extra === '?wire' || extra === '?sphere') await p.waitForTimeout(1500); await p.waitForFunction(() => window.__craft?.live?.length >= 10 && window.CH, null, { timeout: 90000 })
  const r = await p.evaluate(async ([fl]) => {
    const { project } = await import('/src/satpov2/camera.ts'), M = window.M, sz = M.size, W = M.view.world
    const isPlanet = (k) => k === 'Sun' || W.planets.some((q) => q.name === k)
    const posOf = (k) => (k === 'Sun' ? [0, 0, 0] : isPlanet(k) ? W.planets.find((q) => q.name === k).pos : window.__craft.live.find((x) => x.e.slug === k).pos)
    const go = (k) => { if (k === 'system') { document.querySelector('.sp2-bar button, [data-chip="System"]'); M.back(); return } if (isPlanet(k)) M.focusOn(k); else { window.__craft.select(k); document.querySelector('.sp2-ccard .sp2-cnav').click() } }
    const finish = () => { for (let i = 0; i < 20 && !M.flying; i++) { window.__T += 1000 / 60; M.draw() } let n = 0; while (M.flying && n++ < 3000) { window.__T += 1000 / 60; M.draw() } }
    if (fl.from !== 'system') { go(fl.from); finish(); finish() } else { M.back(); finish() }
    if (fl.to === 'system') { /* the start is the craft's view; the flight is the way home */ }
    for (let i = 0; i < 60; i++) { window.__T += 1000 / 60; M.draw() } // let the set-up flights' fades finish first
    const sc = []; const P = CanvasRenderingContext2D.prototype, sOrig = P.scale; P.scale = function (a, b) { sc.push(a); return sOrig.call(this, a, b) }
    const nameEl = () => [...document.querySelectorAll('.sp2-pname')].find((e) => e.textContent === fl.to)
    go(fl.to)
    for (let i = 0; i < 120 && !M.flying; i++) { window.__T += 1000 / 60; M.draw() }
    const T0 = window.__T, rec = []; let n = 0
    const inside = (q) => !!q && q[0] >= 0 && q[0] <= sz.w && q[1] >= 0 && q[1] <= sz.h, plan = M.plan ? M.plan() : null
    const earthPos = W.planets.find((x) => x.name === 'Earth').pos
    while (M.flying && n++ < 4000) {
      sc.length = 0; window.__T += 1000 / 60; M.draw(); const q = M.pose(), tg = fl.to === 'system' ? [0, 0, 0] : posOf(fl.to)
      const f = (() => { const a = q.target.map((v, i) => v - q.pos[i]), l = Math.hypot(...a); return a.map((v) => v / l) })()
      const d = tg.map((v, i) => v - q.pos[i]), z = d[0] * f[0] + d[1] * f[1] + d[2] * f[2], pr = project(q, tg, sz.w, sz.h, M.view.fov)
      const bodies = { Sun: project(q, [0, 0, 0], sz.w, sz.h, M.view.fov) }; for (const pl of W.planets) bodies[pl.name] = project(q, pl.pos, sz.w, sz.h, M.view.fov)
      for (const c of window.__craft.drawn ?? []) for (const m of c.m ?? []) bodies[m.e.slug] = [c.x, c.y]
      const hr = document.querySelector('#host').getBoundingClientRect(), sh = window.__craft.shells ? JSON.parse(JSON.stringify(window.__craft.shells)) : null
      const boxes = [...document.querySelectorAll('.sp2-nav, .sp2-bar > :not([hidden]), .sp2-panel:not([hidden]), .sp2-ccard:not([hidden]), .sp2-clist:not([hidden]), .sp2-credit:not([hidden]), .sp2-skycredit, .sp2-time')].map((e) => { const b = e.getBoundingClientRect(); return [b.left - hr.left, b.top - hr.top, b.right - hr.left, b.bottom - hr.top] })
      const tn = nameEl(), nb = tn && !tn.hidden ? (() => { const b = tn.getBoundingClientRect(); return [b.left - hr.left, b.top - hr.top, b.right - hr.left, b.bottom - hr.top] })() : null
      const nr = window.__craft.nameRect, tb = nb ?? nr
      const lbs = sh && sh.labels ? sh.labels.map((l) => l.rect) : [] // A14a: a label for the active band and one for the final shell
      const hit = (a, o) => a[0] < o[2] && a[2] > o[0] && a[1] < o[3] && a[3] > o[1]
      const overlap = lbs.some((lb) => boxes.some((o) => hit(lb, o)) || (tb && hit(lb, tb))) || (lbs.length > 1 && hit(lbs[0], lbs[1]))
      const labelCss = [...document.querySelectorAll('.sp2-shell-label:not([hidden])')].map((le) => { const cs = getComputedStyle(le); return { color: cs.color, bg: cs.backgroundColor, text: le.textContent, op: +cs.opacity } })
      rec.push({ t: window.__T - T0, pos: q.pos, look: f, up: q.up ?? null, eD: Math.hypot(...q.pos.map((v, i) => v - earthPos[i])), sunD: Math.hypot(...q.pos), dist: Math.hypot(...d), z, inside: z > 0 && inside(pr), pr, bodies, scale: sc.length ? Math.min(...sc) : null, pulse: window.__craft.pulse ?? null, nameOp: tn && !tn.hidden ? +getComputedStyle(tn).opacity : null, nameShown: !!(tn && !tn.hidden), sh, overlap, labelCss, xf: +(document.querySelector('canvas.sp2-xf')?.style.opacity ?? -1), live: document.querySelector('[aria-live]')?.textContent ?? null, flightEl: !!document.querySelector('.sp2-flight') })
    }
    P.scale = sOrig
    const total = window.__T - T0, after = []
    for (let i = 0; i < 90; i++) { window.__T += 1000 / 60; M.draw(); after.push({ t: (i + 1) * (1000 / 60), live: document.querySelector('[aria-live]')?.textContent ?? null, alpha: window.__craft.shells ? window.__craft.shells.alpha : null, on: window.__craft.shells ? window.__craft.shells.on : null }) }
    return { rec, total, w: sz.w, h: sz.h, after, plan }
  }, [fl])
  r.reqs = reqs; await ctx.close(); return r
}
// the largest screen movement of any body in the viewport, per frame
export const motionOf = (rec, w, h) => rec.map((x, i) => { if (!i) return 0; let best = 0; const prev = rec[i - 1].bodies; for (const k in x.bodies) { const a = prev[k], b = x.bodies[k]; if (!a || !b || a[0] < 0 || a[0] > w || a[1] < 0 || a[1] > h || b[0] < 0 || b[0] > w || b[1] < 0 || b[1] > h) continue; best = Math.max(best, Math.hypot(a[0] - b[0], a[1] - b[1])) } return best })
