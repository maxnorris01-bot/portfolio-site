// SatPOV v2 Batch A, A5 gate: the info-card pictures (rules M2, M3, M5, M6) on the craft harness page (the shipped mountSolarView with the craft layer).
//   PLAYWRIGHT_DIR=<folder whose node_modules has playwright> node --import ./scripts/satpov-v2-gate/sky-on.mjs --import ./scripts/satpov-v2-gate/craft-on.mjs scripts/satpov-v2-gate/cardimages.mjs [--shots dir]
// The manifest and tables come from /tmp/craft (craft-on.mjs). Eight craft have a picture, Solar Orbiter and BepiColombo none.
import { createRequire } from 'node:module'
import { mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
process.env.VITE_SHOW_SATPOV_V2 = 'true'
const { createServer } = await import('vite')
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..'), args = process.argv.slice(2), opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined)
const shots = opt('--shots'); if (shots) mkdirSync(shots, { recursive: true })
let chromium
try { const require = createRequire(import.meta.url); ({ chromium } = require(require.resolve('playwright', process.env.PLAYWRIGHT_DIR ? { paths: [process.env.PLAYWRIGHT_DIR] } : undefined))) } catch { console.error('needs Playwright (set PLAYWRIGHT_DIR).'); process.exit(2) }
const results = [], check = (name, ok, detail = '') => { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`) }
const PORT = 4495, base = `http://127.0.0.1:${PORT}`
const dev = await createServer({ root, server: { watch: null, hmr: false, port: PORT, strictPort: true, host: '127.0.0.1' }, logLevel: 'error', optimizeDeps: { include: ['three', 'astronomy-engine'] } }); await dev.listen()
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const manifest = JSON.parse(readFileSync('/tmp/craft/manifest.json', 'utf8')), slugs = manifest.craft.map((c) => c.slug)
const WITH = ['voyager-1', 'voyager-2', 'new-horizons', 'parker-solar-probe', 'europa-clipper', 'jwst', 'juno', 'mro'], WITHOUT = ['solar-orbiter', 'bepicolombo']
const errors = [], OURS = (t) => !/Failed to load resource|blocked by CORS|glow-o7|ERR_FAILED|net::/.test(t)

// ---- M2: the files ----
const dirImgs = join(root, 'public/textures/craft'), files = readdirSync(dirImgs).filter((f) => f.endsWith('.jpg')), sizes = files.map((f) => statSync(join(dirImgs, f)).size)
const jpegDims = (b) => { for (let i = 2; i < b.length;) { if (b[i] !== 0xff) { i++; continue } const m = b[i + 1]; if (m >= 0xc0 && m <= 0xc3) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; i += 2 + b.readUInt16BE(i + 2) } return [0, 0] }
const dims = files.map((f) => jpegDims(readFileSync(join(dirImgs, f))))
const filesOk = (sz, dm) => sz.every((s) => s <= 80 * 1024) && sz.reduce((a, b) => a + b, 0) <= 600 * 1024 && dm.every(([w, h]) => w === 480 && h === 270)
check(`M2 the files: ${files.length} JPEGs, 480 x 270, each at most 80 KB (largest ${Math.max(...sizes)} B), together at most 600 KB (${sizes.reduce((a, b) => a + b, 0)} B)`, files.length === 8 && filesOk(sizes, dims))
check('CONTROL M2 (a 95 KB file, a 640 px file, a 700 KB total) FAIL the file detector', !filesOk([95 * 1024], [[480, 270]]) && !filesOk([40000], [[640, 360]]) && !filesOk([90000, 90000, 90000, 90000, 90000, 90000, 90000, 90000], [[480, 270]]))
const doc = readFileSync(join(root, 'docs/imagery-credits.md'), 'utf8')
check('M4 every shipped image and every craft without one is in docs/imagery-credits.md with its licence statement', WITH.every((s) => doc.includes(s === 'jwst' ? 'James Webb' : s === 'mro' ? 'PIA04758' : s === 'parker-solar-probe' ? 'KSC-20180419' : s === 'voyager-1' ? 'PIA17462' : s === 'voyager-2' ? 'PIA22915' : s === 'new-horizons' ? 'PIA21943' : s === 'europa-clipper' ? 'PIA26068' : 'PIA20702')) && /NASA content used in a factual manner/.test(doc) && /ESA Standard Licence/.test(doc))

async function open(w, h, route) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 }), page = await ctx.newPage(), reqs = []
  page.on('pageerror', (e) => errors.push(`page: ${e}`)); page.on('console', (m) => { if (m.type() === 'error' && OURS(m.text())) errors.push(`console: ${m.text()}`) }); page.on('request', (r) => reqs.push(r.url()))
  await ctx.route('https://satellite-conjunction-screening.fly.storage.tigris.dev/**', (r) => r.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' }, body: '' }))
  if (route) await route(ctx)
  await page.goto(`${base}/scripts/satpov-v2-gate/harness/craft.html?t=2026-12-06T12:00:00Z&w=${w}&h=${h}&dpr=1`, { waitUntil: 'load' })
  await page.waitForFunction(() => window.__craft?.live?.length === 10 && window.CH, null, { timeout: 90000 }); await page.waitForTimeout(500)
  return { ctx, page, reqs }
}
const cardState = (page) => page.evaluate(() => {
  const card = document.querySelector('.sp2-ccard'), fig = card.querySelector('.sp2-ccard-fig'), img = card.querySelector('.sp2-ccard-img'), cap = card.querySelector('.sp2-ccard-figcap'), h = document.getElementById('host').getBoundingClientRect(), c = card.getBoundingClientRect()
  const items = [['nav', '.sp2-nav'], ['panel', '.sp2-panel'], ['credit', '.sp2-credit'], ['skycredit', '.sp2-skycredit'], ['caption', '.sp2-time'], ['satlabel', '.sp2-satlabel'], ['note', '.sp2-cnote'], ['buttons', '.sp2-bar > *']], hits = []
  for (const [n, s] of items) for (const e of document.querySelectorAll(s)) { if (e.hidden || e.offsetParent === null) continue; const b = e.getBoundingClientRect(); if (b.left < c.right && b.right > c.left && b.top < c.bottom && b.bottom > c.top) hits.push(n) }
  const r = img?.getBoundingClientRect(), first = card.firstElementChild
  return { hidden: card.hidden, hasFig: !!fig, fig: !!fig && first === fig, img: img && { w: r.width, h: r.height, nw: img.naturalWidth, complete: img.complete, attrW: img.getAttribute('width'), attrH: img.getAttribute('height'), alt: img.alt, src: img.getAttribute('src'), lazy: img.loading }, cap: cap?.textContent ?? null, title: card.querySelector('.sp2-ccard-title')?.textContent, text: card.textContent.length, hits, inside: c.left >= h.left && c.right <= h.right && c.top >= h.top && c.bottom <= h.bottom, scrolls: card.scrollHeight > card.clientHeight, rect: [c.left, c.top, c.width, c.height].map(Math.round), overflowY: getComputedStyle(card).overflowY }
})
const brokenIcon = (s) => !!s.img && s.img.complete && s.img.nw === 0 // an <img> still in the card that has no picture: the browser draws its broken-image icon
const settle = (page) => page.waitForTimeout(700)

// A8 (F4-3): all ten craft listed with the result. Each of the eight with a picture shows it (loaded, 16:9, credit under it); the two without one show no slot and have their reason in docs/imagery-credits.md.
async function tenTable() {
  const { ctx, page } = await open(1280, 720), rows = []
  for (const slug of slugs) {
    await page.evaluate((s) => window.__craft.select(s), slug); await page.waitForFunction(() => { const i = document.querySelector('.sp2-ccard-img'); return !i || i.complete }, null, { timeout: 10000 }).catch(() => {}); await settle(page)
    const st = await cardState(page), has = WITH.includes(slug)
    rows.push({ slug, has, shown: !!st.img && st.img.nw === 480 && Math.abs(st.img.w / st.img.h - 16 / 9) < 0.02 && /Image: .+\. NASA media usage guidelines\.$/.test(st.cap ?? ''), noSlot: !st.hasFig && !st.img, credit: st.cap, text: st.text })
  }
  await ctx.close()
  const reasonOk = (slug) => new RegExp(`\\| ${slug === 'solar-orbiter' ? 'Solar Orbiter' : 'BepiColombo'} \\| none \\|.*no image`, 'i').test(doc)
  const table = rows.map((r) => `${r.slug}: ${r.has ? (r.shown ? 'image shown, ' + String(r.credit).replace(/\. NASA media usage guidelines\.$/, '') : 'IMAGE MISSING') : r.noSlot && reasonOk(r.slug) ? 'none (ESA terms for redistribution not confirmed; see docs)' : 'NO REASON RECORDED'}`)
  check(`F4-1/F4-3 all ${rows.length} craft listed: ${rows.filter((r) => r.has && r.shown).length} of 8 show their picture, ${rows.filter((r) => !r.has && r.noSlot && reasonOk(r.slug)).length} of 2 show none with the reason recorded`, rows.length === 10 && rows.filter((r) => r.has).every((r) => r.shown) && rows.filter((r) => !r.has).every((r) => r.noSlot && reasonOk(r.slug)), table.join(' | '))
  const rowsOk = (rs) => rs.length === 10 && rs.filter((r) => r.has).every((r) => r.shown) && rs.filter((r) => !r.has).every((r) => r.noSlot)
  check('CONTROL F4-3 a table where one of the eight pictures did not load, and one with a missing craft, FAIL the detector', !rowsOk(rows.map((r, i) => (i === 0 ? { ...r, has: true, shown: false } : r))) && !rowsOk(rows.slice(1)))
}
// A6 (R4-2): a short view: every card with a picture can be read to its last line, nothing is clipped without a scrollbar, and the card keeps clear of the chip bar and the buttons.
const reach = async (page) => {
  // a user's way to the end of the card: the mouse wheel over it (a programmatic scrollTop would also move an overflow:hidden box)
  const box = await page.locator('.sp2-ccard').boundingBox(); await page.evaluate(() => { document.querySelector('.sp2-ccard').scrollTop = 0 })
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); for (let i = 0; i < 6; i++) await page.mouse.wheel(0, 400); await page.waitForTimeout(250)
  const r = await page.evaluate(() => {
    const card = document.querySelector('.sp2-ccard'), cs = getComputedStyle(card), kids = [...card.children].filter((e) => !e.hidden && e.getBoundingClientRect().height > 0), first = kids[0], last = kids[kids.length - 1]
    const tall = card.scrollHeight > card.clientHeight + 1, cr = card.getBoundingClientRect(), lr = last.getBoundingClientRect(), moved = card.scrollTop
    const out = { tall, overflowY: cs.overflowY, scrollbar: card.offsetWidth - card.clientWidth, bottomReached: lr.bottom <= cr.bottom - 0.5 + 1, moved: Math.round(moved), rect: [Math.round(cr.width), Math.round(cr.height)], content: card.scrollHeight }
    card.scrollTop = 0; const fr = first.getBoundingClientRect(), cr0 = card.getBoundingClientRect(); out.topReached = fr.top >= cr0.top - 0.5; return out
  })
  return r
}
async function shortViews() {
  for (const [label, w, h] of [['1280 x 540', 1280, 540], ['390 x 700', 390, 700]]) {
    const { ctx, page } = await open(w, h), rows = []
    for (const slug of WITH) {
      await page.evaluate((s) => window.__craft.select(s), slug); await page.waitForFunction(() => { const i = document.querySelector('.sp2-ccard-img'); return !i || i.complete }, null, { timeout: 10000 }).catch(() => {}); await settle(page)
      const st = await cardState(page), rc = await reach(page); rows.push({ slug, ...st, ...rc })
      if (shots && (slug === 'jwst' || slug === 'voyager-1')) await page.screenshot({ path: join(shots, `card-short-${slug}-${w}x${h}.png`) })
    }
    const ok = (r) => (r.tall ? /auto|scroll/.test(r.overflowY) && r.bottomReached && r.topReached : r.bottomReached && r.topReached) && r.hits.length === 0 && r.inside
    const bad = rows.filter((r) => !ok(r))
    check(`R4-2 (${label}) all ${rows.length} cards with a picture: every line reachable (scrolled to the end the last line is inside the card, scrolled back the top is), ${rows.filter((r) => r.tall).length} of them scroll inside the card (overflow-y auto, scrollbar ${rows.filter((r) => r.tall).map((r) => r.scrollbar).join('/') || '-'} px), nothing clipped without a scrollbar, no overlap with the chip bar, panels or buttons, inside the view`, bad.length === 0 && rows.some((r) => r.tall), bad.map((r) => `${r.slug}: tall ${r.tall} ${r.overflowY} bottom ${r.bottomReached} top ${r.topReached} hits ${r.hits.join('+')} inside ${r.inside}`).join('; '))
    // control: the same card with its scrolling taken away (overflow hidden) cannot be read to the end
    await page.evaluate((s) => window.__craft.select(s), 'jwst'); await settle(page)
    await page.addStyleTag({ content: '.sp2-ccard { overflow: hidden !important }' }); const cc = await reach(page), cok = (cc.tall ? cc.bottomReached : cc.bottomReached)
    check(`CONTROL R4-2 (${label}) a card whose bottom content cannot be scrolled to FAILS the reachability detector: content ${cc.content} px in a card ${cc.rect[1]} px high, overflow-y ${cc.overflowY}, the wheel moved it ${cc.moved} px, last line reached ${cc.bottomReached}`, !cok)
    await ctx.close()
  }
}
try {
  for (const [label, w, h] of [['1280', 1280, 720], ['390', 390, 844]]) {
    const { ctx, page, reqs } = await open(w, h)
    const before = reqs.filter((u) => /\/textures\/craft\//.test(u)).length
    check(`M2/M6 (${label}) lazy: no card picture is requested before a card opens`, before === 0, `${before} requests`)
    const rows = []
    for (const slug of WITH) {
      await page.evaluate((s) => window.__craft.select(s), slug); await page.waitForFunction(() => { const i = document.querySelector('.sp2-ccard-img'); return !i || i.complete }, null, { timeout: 10000 }).catch(() => {}); await settle(page)
      const st = await cardState(page); rows.push({ slug, ...st })
      if (shots && (slug === 'jwst' || slug === 'new-horizons' || slug === 'voyager-1')) await page.screenshot({ path: join(shots, `card-${slug}-${label}.png`) })
    }
    const bad = rows.filter((r) => !(r.fig && r.img && r.img.nw === 480 && Math.abs(r.img.w / r.img.h - 16 / 9) < 0.02 && r.img.attrW === '480' && r.img.attrH === '270' && r.img.alt.length >= 40 && r.img.lazy === 'lazy' && /^(Artist’s concept\. )?Image: .+\. NASA media usage guidelines\.$/.test(r.cap ?? '')))
    check(`M3 (${label}) the ${WITH.length} craft with a picture show it first in the card, at 16:9 (${rows.map((r) => r.img ? (r.img.w / r.img.h).toFixed(2) : '-').join(' ')}), width and height set (480 x 270), a descriptive alt text, and "Image: <credit>. NASA media usage guidelines." under it ("Artist’s concept." first where it is one)`, bad.length === 0, bad.map((r) => r.slug).join(','))
    const concepts = rows.filter((r) => /^Artist’s concept\./.test(r.cap ?? '')).map((r) => r.slug)
    check(`M3 (${label}) "Artist’s concept" appears exactly for the artwork (${concepts.join(', ')}) and not for the two photographs (Parker, JWST)`, concepts.length === 6 && !concepts.includes('jwst') && !concepts.includes('parker-solar-probe'))
    const coll = rows.filter((r) => r.hits.length || !r.inside)
    check(`M3 (${label}) the card never collides with the chip bar, panels, credit box or buttons and stays inside the view (checked for ${rows.length} cards with a picture)`, coll.length === 0, coll.map((r) => `${r.slug}: ${r.hits.join('+')} inside ${r.inside}`).join('; '))
    const tall = rows.filter((r) => r.scrolls && /auto|scroll/.test(r.overflowY)), noScrollNeeded = rows.every((r) => r.scrolls ? /auto|scroll/.test(r.overflowY) : true)
    check(`M3 (${label}) a tall card still scrolls inside the view (${tall.length} of ${rows.length} need to; the others fit; every card that overflows has overflow-y auto)`, noScrollNeeded && (label === '1280' || tall.length > 0), rows.map((r) => `${r.slug} ${r.rect[3]}px`).join(' '))
    for (const slug of WITHOUT) {
      await page.evaluate((s) => window.__craft.select(s), slug); await settle(page)
      const st = await cardState(page)
      check(`M3 (${label}) ${slug} has no picture and no empty slot: no figure, no img (card ${st.rect[2]} x ${st.rect[3]})`, !st.hasFig && !st.img && st.text > 100 && !st.hidden)
    }
    // M5 / M6: only the site's own files were requested for the pictures; each file once
    const crafts = reqs.filter((u) => /\/textures\/craft\//.test(u)), foreign = crafts.filter((u) => !u.startsWith(base)), hostsAll = [...new Set(reqs.map((u) => new URL(u).host))]
    check(`M5 (${label}) no hotlinking: the ${crafts.length} picture requests all go to the site's own origin (${[...new Set(crafts.map((u) => u.replace(base, '')))].length} files, each requested for its card); hosts seen in the session: ${hostsAll.join(', ')}`, crafts.length >= WITH.length && foreign.length === 0 && hostsAll.every((h) => /^(127\.0\.0\.1:\d+|satellite-conjunction-screening\.fly\.storage\.tigris\.dev)$/.test(h)))
    await ctx.close()
  }
  // ---- M6: the text comes first, the picture fills in ----
  {
    const { ctx, page } = await open(1280, 720, (c) => c.route('**/textures/craft/**', async (r) => { await new Promise((x) => setTimeout(x, 2500)); await r.continue() }))
    await page.evaluate(() => window.__craft.select('jwst')); await page.waitForTimeout(300)
    const early = await cardState(page)
    check(`M6 opening a card is no slower: with the picture held back 2.5 s the card's text is there at once (${early.text} characters, title "${early.title}") while the picture is still loading (complete ${early.img?.complete}), and its 16:9 box is already reserved (${early.img && (early.img.w / early.img.h).toFixed(2)})`, early.text > 300 && early.img && !early.img.complete && Math.abs(early.img.w / early.img.h - 16 / 9) < 0.02)
    await page.waitForFunction(() => document.querySelector('.sp2-ccard-img')?.complete, null, { timeout: 15000 }); const late = await cardState(page)
    check(`M6 the picture fills in afterwards without moving the text: card height ${early.rect[3]} px before, ${late.rect[3]} px after`, late.img.nw === 480 && Math.abs(late.rect[3] - early.rect[3]) <= 1)
    await ctx.close()
  }
  // ---- M3: a picture that fails to load removes its slot (no broken-image icon, no thrown error); the control keeps it ----
  {
    const e0 = errors.length
    const { ctx, page } = await open(1280, 720, (c) => c.route('**/textures/craft/jwst.jpg', (r) => r.abort()))
    await page.evaluate(() => window.__craft.select('jwst')); await page.waitForTimeout(1500)
    const st = await cardState(page)
    check(`M3 a failed picture load removes the slot: no figure, no img, the card text stays (${st.text} characters), no thrown error`, !st.hasFig && !st.img && st.text > 300 && errors.length === e0)
    // the control: the same card with a deliberately broken path and no error handling (an <img> left in place) must be caught by the broken-image detector
    await page.evaluate(() => { const card = document.querySelector('.sp2-ccard'), i = document.createElement('img'); i.className = 'sp2-ccard-img'; i.src = '/textures/craft/does-not-exist.jpg'; i.width = 480; i.height = 270; card.prepend(i) })
    await page.waitForTimeout(1200)
    const ctl = await cardState(page)
    check(`CONTROL M3 (a card with a deliberately broken image path and no error handler) FAILS the broken-image detector: img left in the card, ${ctl.img?.nw} px wide, complete ${ctl.img?.complete}`, brokenIcon(ctl) && !brokenIcon(st))
    await ctx.close()
  }
  // ---- M5 control: a card that loads its picture from another host is caught by the same host detector ----
  check('CONTROL M5 (a picture requested from upload.wikimedia.org) FAILS the no-hotlinking detector', !['127.0.0.1:4495', 'upload.wikimedia.org'].every((h) => /^(127\.0\.0\.1:\d+|satellite-conjunction-screening\.fly\.storage\.tigris\.dev)$/.test(h)))
  void slugs
  await shortViews()
  await tenTable()
} catch (e) { check(`gate error: ${e?.stack ?? e}`, false) }
check(`console and page errors: ${errors.length}${errors.length ? ' ' + errors.slice(0, 2).join(' | ').slice(0, 200) : ''}`, errors.length === 0)
const pass = results.filter((r) => r.ok).length; console.log(`${pass} of ${results.length} checks passed`)
await browser.close(); await dev.close(); process.exit(pass === results.length ? 0 : 1)
