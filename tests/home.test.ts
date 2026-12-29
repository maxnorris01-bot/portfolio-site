import assert from 'node:assert/strict'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { after, test } from 'node:test'
import { createElement, type ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { StaticRouter } from 'react-router-dom'
import { createServer, type ViteDevServer } from 'vite'
import { HOME_RELOCATE, HOME_TOOLS } from '../src/content/home.ts'

const src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8')
const root = (f: string) => new URL(`../${f}`, import.meta.url)

const servers: ViteDevServer[] = []
after(() => Promise.all(servers.map((s) => s.close())))

/** The Home page rendered by a build of its own with the flag set as given. */
async function home(flag: 'true' | 'false') {
  const before = process.env.VITE_SHOW_RELOCATE
  process.env.VITE_SHOW_RELOCATE = flag
  try {
    const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'silent', optimizeDeps: { noDiscovery: true } })
    servers.push(server)
    const { default: Home } = (await server.ssrLoadModule('/src/pages/Home.tsx')) as { default: ComponentType }
    return renderToStaticMarkup(createElement(StaticRouter, { location: '/' }, createElement(Home)))
  } finally {
    if (before === undefined) delete process.env.VITE_SHOW_RELOCATE
    else process.env.VITE_SHOW_RELOCATE = before
  }
}

const cardsOf = (html: string) => [...html.matchAll(/<a class="home-tool" href="([^"]+)"[^>]*>(.*?)<\/a>/g)].map((m) => ({ to: m[1], body: m[2] }))

const CARDS = [
  ['(re)Locate', '/relocate', 'Moving? See which neighborhoods in several US cities fit what you care about.'],
  ['SatPOV', '/satellite-conjunction-screening', 'See every tracked satellite on a 3D globe, then ride along with one.'],
  ['ShopAI', '/shop', 'Describe what you want to buy. AI ranks real listings and learns from your ratings.'],
  ['UI Editor', '/ui-editor', 'Paste your HTML, drag things around, and get your code back with only your changes.'],
]

for (const [flag, from, expected] of [['true', 'picking a neighborhood', CARDS], ['false', 'shopping', CARDS.slice(1)]] as const) {
  test(`flag ${flag}: the headline, the two intro paragraphs, the cards in order and the Data / AI / Web row`, async () => {
    const html = await home(flag)
    assert.equal(html.match(/<h1[ >]/g)?.length, 1)
    assert.ok(html.includes('<h1 class="home-title">From aircraft to AI.</h1>'))
    const intro = [...(html.match(/<div class="home-intro">(.*?)<\/div>/)?.[1] ?? '').matchAll(/<p>(.*?)<\/p>/g)].map((m) => m[1])
    assert.deepEqual(intro, [
      'I’ve spent 10+ years as a mass properties engineer at Northrop Grumman and Joby Aviation. The work taught me to build reliable data, check the numbers, and explain them clearly.',
      `Now I’m putting that into tools I build with AI. They range from ${from} to riding along with a satellite. Each one is live, so try them out!`,
    ])
    assert.doesNotMatch(html, /tools you can try/i)
    const cards = cardsOf(html)
    assert.deepEqual(cards.map((c) => c.to), expected.map((c) => c[1]))
    assert.equal(html.match(/<a /g)?.length, expected.length, 'the whole card is its one link')
    cards.forEach((c, i) => {
      const [name, , text] = expected[i]
      assert.match(c.body, /<img [^>]*alt="[^"]{20,}"/, `${name}: alt text`)
      assert.ok(c.body.includes(`<h2 class="home-tool-name">${name}</h2>`), name)
      assert.ok(c.body.includes(text), text)
      assert.match(c.body.replace(/<!-- -->/g, ''), new RegExp(`<span class="home-tool-open">Open ${name.replace(/[()]/g, '\\$&')}</span>`))
    })
    for (const [term, text] of [['Data', 'Python pipelines that pull, check and score public data.'], ['AI', 'Product ranking with spending limits and 1,700+ automated tests.'], ['Web', 'React and TypeScript, running on Vercel and Fly.io.']]) {
      assert.ok(html.includes(`<dt>${term}</dt><dd>${text}</dd>`), term)
    }
    assert.ok(html.indexOf('class="home-tools"') < html.indexOf('class="home-built"'))
    if (flag === 'false') assert.doesNotMatch(html, /relocate|\(re\)Locate|neighborhood/i)
  })
}

test('the pictures are WebP files of 100 KB or less, at the size the page declares, at least 2x the widest card at 1440px', () => {
  for (const { image } of [HOME_RELOCATE, ...HOME_TOOLS]) {
    const file = root(`public${image.src}`)
    assert.ok(statSync(file).size <= 100 * 1024, `${image.src}: ${statSync(file).size} bytes`)
    const b = readFileSync(file)
    assert.equal(b.toString('latin1', 0, 4) + b.toString('latin1', 8, 16), 'RIFFWEBPVP8X', image.src)
    assert.deepEqual([b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1], [image.width, image.height], image.src)
    assert.ok(image.width >= 664, image.src)
  }
})

test('cards are two by two above 900px with the picture on the left, one column below; each has a visible focus ring', () => {
  const c = src('pages/Home.css')
  const wide = c.slice(c.indexOf('@media (min-width: 901px)'))
  assert.match(c, /\.home-tools \{[^}]*grid-template-columns: minmax\(0, 1fr\);/)
  assert.match(wide, /\.home-tools \{[^}]*grid-auto-rows: 1fr;[^}]*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\);[^}]*max-height:/)
  assert.match(wide, /li:last-child:nth-child\(odd\) \{\s*grid-column: 1 \/ -1/)
  assert.match(wide, /\.home-tool \{\s*flex-direction: row/)
  assert.match(wide, /\.home-picture \{[^}]*flex-basis: 58%/)
  assert.match(wide, /\.home-intro \{[^}]*grid-template-columns: repeat\(2/)
  assert.match(c, /\.home-tool:focus-visible \{[^}]*outline: 2px solid var\(--color-accent\)/)
  assert.doesNotMatch(c, /#[0-9a-f]{3}\b|font-family/i, 'the site\'s tokens and fonts only')
})

test('the headline is 38px, 27px on phones, as in the design', () => {
  const c = src('pages/Home.css')
  assert.match(c, /\.home-title \{\s*font-size: var\(--home-title-size\)/)
  assert.match(c, /--home-title-size: 38px/)
  assert.match(c, /@media \(max-width: 600px\) \{[^@]*--home-title-size: 27px/)
})

test('the ShopAI and UI Editor pictures are shown whole, neither cropped nor stretched', () => {
  assert.deepEqual(HOME_TOOLS.filter((t) => t.image.fit === 'whole').map((t) => t.id), ['shopai', 'uieditor'])
  assert.match(src('pages/Home.css'), /\.home-shot\.is-whole \{[^}]*object-fit: contain/)
})

test('the map credit sits on the bottom edge of the (re)Locate picture, and only there', async () => {
  const credit = '© OpenMapTiles © OpenStreetMap | Mapzen, USGS, NOAA'
  const cards = cardsOf(await home('true'))
  assert.match(cards[0].body, new RegExp(`<span class="home-picture"><img [^>]*/><span class="home-tool-credit">${credit.replace(/\|/g, '\\|')}</span></span>`))
  assert.equal(cards.filter((c) => c.body.includes('home-tool-credit')).length, 1)
  assert.doesNotMatch(await home('false'), /OpenMapTiles|OpenStreetMap|Mapzen|home-tool-credit/)
  assert.match(src('pages/Home.css'), /\.home-tool-credit \{[^}]*position: absolute;[^}]*font-size: 11px/)
})

test('the site description no longer names a subset of the tools', () => {
  const html = readFileSync(root('index.html'), 'utf8')
  assert.match(html, /Project portfolio with live tools you can try in your browser\./)
  assert.doesNotMatch(html, /live ShopAI and SatPOV|relocate|clearance/i)
})

test('nothing of the old Home page is left', () => {
  for (const f of ['components/SolarSystem.tsx', 'components/SolarSystem.css', 'components/solarmodel.ts', 'components/HomePanel.tsx']) assert.equal(existsSync(root(`src/${f}`)), false, f)
  assert.doesNotMatch(src('data/uiEditor.ts'), /planet/)
})

test('the layout check measures the new Home page', () => {
  const script = readFileSync(root('scripts/check-layout.mjs'), 'utf8')
  for (const size of ['1280, 730', '1280, 763', '1440, 900', '2560, 1300', '390, 844']) assert.ok(script.includes(`[${size}]`), size)
  for (const what of ['the page scrolls', 'sideways scroll', 'columns', 'header rows', '.home-tool']) assert.ok(script.includes(what), what)
  assert.doesNotMatch(script, /home-slot|home-info|planet/i)
  const pkg = JSON.parse(readFileSync(root('package.json'), 'utf8'))
  assert.equal(pkg.scripts['check:layout'], 'node scripts/check-layout.mjs')
})

test('SatPOV "Data and credits" runs the full width; "For context" keeps its reading width', () => {
  const css = src('pages/SatelliteTool.css')
  // Full width in columns: the block only stops growing at three 75-character columns (114em), so no line is over 80 characters.
  assert.match(css.slice(css.indexOf('.sat-credits-body {'), css.indexOf('}', css.indexOf('.sat-credits-body {'))), /column-count: 3;[^}]*max-width: 114em/s)
  assert.doesNotMatch(css, /\.sat-page \.globe-footnote/)
  assert.match(css, /\.sat-page \.globe-history-lede,\s*\.sat-page \.globe-history-sources \{\s*max-width: var\(--sat-measure\)/)
})
