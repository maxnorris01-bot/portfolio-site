// (re)Locate on a wide window: with the credits closed, the header, the map stage and the credits bar fill the window and the document
// does not scroll, in every city, with every "Color by" option, with and without an area open. With an area open the profile runs to
// the foot and the bar stops at its edge. Opening the bar (by keyboard) brings it to the top and closing it goes back. Run by check-layout.mjs, alone with --relocate.
import { serveRelocate } from './relocate-local.mjs'

const SIZES = [[1715, 980], [1366, 700], [1280, 760]]

export async function checkRelocate(chromium) {
  const misses = []
  // The page is behind a build-time flag: on for this server only, so the other checks measure the site as it is released. The
  // cities are the ones in the pipeline's upload folder (relocate-local.mjs).
  const flag = process.env.VITE_SHOW_RELOCATE
  const server = await serveRelocate({ port: 0 })
  const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  try {
    for (const [w, h] of SIZES) {
      const context = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce' })
      const page = await context.newPage()
      await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/relocate`, { waitUntil: 'load' })
      const size = () => page.evaluate(() => ({ down: document.documentElement.scrollHeight - innerHeight, across: document.documentElement.scrollWidth - innerWidth }))
      let states = 0
      let worst = 0
      await page.getByRole('combobox', { name: 'City' }).click()
      const cities = await page.getByRole('listbox', { name: 'Cities' }).getByRole('option').allInnerTexts()
      await page.keyboard.press('Escape')
      for (const city of cities) {
        await page.getByRole('combobox', { name: 'City' }).click()
        await page.getByRole('option', { name: city, exact: true }).click()
        await page.waitForSelector('.rl-list button', { timeout: 60000 })
        await page.evaluate(() => document.fonts.ready)
        const options = await page.locator('.rl-bar select option').evaluateAll((all) => all.map((o) => o.value))
        for (const area of [false, true]) {
          if (area) {
            await page.locator('.rl-list button').first().click()
            await page.waitForSelector('.rl-detail')
          }
          for (const option of options) {
            await page.selectOption('.rl-bar select', option)
            await page.waitForTimeout(100)
            const s = await size()
            states++
            worst = Math.max(worst, s.down)
            if (s.down > 0 || s.across > 0) misses.push(`${w}x${h} relocate ${city} ${option}${area ? ', area open' : ''}: the document scrolls (${s.down}px down, ${s.across}px across)`)
          }
        }
        // With the area still open and then with it closed: the bar is at the foot of the window, and the profile runs from the header
        // to the foot beside it. Enter opens the bar and brings it under the header, Space closes it and goes back.
        for (const area of [true, false]) {
          const where = `${w}x${h} relocate ${city}${area ? ', area open' : ''}`
          if (!area) await page.locator('.rl-detail .rl-close').click()
          const at = () => page.evaluate(() => {
            const bar = document.querySelector('.rl-credits summary').getBoundingClientRect()
            const d = document.querySelector('.rl-credits')
            const panel = document.querySelector('.rl-detail')?.getBoundingClientRect()
            return { open: d.open, top: bar.top, bottom: bar.bottom, width: bar.width, y: scrollY, header: document.querySelector('header').getBoundingClientRect().bottom, vw: document.documentElement.clientWidth, vh: innerHeight,
              credits: d.querySelector('.rl-credit-grid').getBoundingClientRect().top, panel: panel && { top: panel.top, bottom: panel.bottom, left: panel.left, right: panel.right } }
          })
          const closed = await at()
          if (closed.open) misses.push(`${where}: the credits start open`)
          const edge = area ? closed.panel.left : closed.vw
          if (Math.abs(closed.bottom - closed.vh) > 1 || Math.abs(closed.width - edge) > 1) misses.push(`${where}: the bar does not fill the foot up to ${edge} (bottom ${closed.bottom} of ${closed.vh}, width ${closed.width})`)
          if (area && (Math.abs(closed.panel.top - closed.header) > 1 || Math.abs(closed.panel.bottom - closed.vh) > 1 || Math.abs(closed.panel.right - closed.vw) > 1))
            misses.push(`${where}: the profile does not run from the header to the foot (${closed.panel.top} to ${closed.panel.bottom}, header ${closed.header}, window ${closed.vh})`)
          await page.locator('.rl-credits summary').focus()
          await page.keyboard.press('Enter')
          await page.waitForTimeout(200)
          const open = await at()
          if (!open.open || Math.abs(open.top - open.header) > 1) misses.push(`${where}: opened by keyboard, the bar is at ${open.top}, not under the header at ${open.header}`)
          if (Math.abs(open.width - open.vw) > 1) misses.push(`${where}: the opened bar is ${open.width} wide, not ${open.vw}`)
          if (area && open.panel.bottom > open.top + 1) misses.push(`${where}: the profile (to ${open.panel.bottom}) lies over the opened credits (from ${open.top})`)
          await page.keyboard.press('Space')
          await page.waitForTimeout(200)
          const back = await at()
          if (back.open || back.y !== 0) misses.push(`${where}: closed by keyboard, the page is at ${back.y}, not the top`)
        }
      }
      console.log(`relocate ${w}x${h}: ${states} states, most scroll ${worst}px`)
      await context.close()
    }
  } finally {
    await browser.close()
    await server.close()
    if (flag === undefined) delete process.env.VITE_SHOW_RELOCATE
    else process.env.VITE_SHOW_RELOCATE = flag
  }
  for (const m of misses) console.error('  ' + m)
  console.log(misses.length ? `(re)Locate: ${misses.length} target(s) missed.` : '(re)Locate: all layout targets met.')
  return misses.length === 0
}
