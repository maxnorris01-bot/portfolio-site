import { uiEditor } from '../data/uiEditor.ts'

// The Home page's words and pictures, in one place.
// The (re)Locate card and the four-tool headline are separate exports: pages/Home.tsx reads them only when VITE_SHOW_RELOCATE is
// on, so a build with it off drops them, name and picture address included.

export const HOME_TITLE_THREE = 'Three tools you can try right now.'
export const HOME_TITLE_FOUR = 'Four tools you can try right now.'

export const HOME_INTRO =
  'I’m Max Norris, an applied AI and data engineer. Before this I spent 10+ years as an aerospace engineer at Northrop Grumman and Joby Aviation, after studying physics at Cal State Northridge.'

/** One card per tool: the whole card is a link to its page. `fit: 'whole'` shows all of a picture, never cropped; `credit` sits under it. */
export type Tool = { id: string; name: string; to: string; text: string; image: { src: string; width: number; height: number; alt: string; fit?: 'whole' }; credit?: string }

export const HOME_RELOCATE: Tool = {
  id: 'relocate',
  name: '(re)Locate',
  to: '/relocate',
  text: 'Moving? See which neighborhoods in 8 US cities fit what you care about.',
  image: { src: '/home/relocate.webp', width: 1060, height: 818, alt: 'Map of Portland with each neighborhood shaded from red to green by how well it scores' },
  credit: 'Map © OpenMapTiles, data from OpenStreetMap. Terrain: Mapzen, USGS, NOAA.',
}

export const HOME_TOOLS: Tool[] = [
  {
    id: 'satpov',
    name: 'SatPOV',
    to: '/satellite-conjunction-screening',
    text: 'See every tracked satellite on a 3D globe, then ride along with one.',
    image: { src: '/home/satpov.webp', width: 920, height: 739, alt: 'Thousands of tracked satellites drawn as dots around a globe of the Earth' },
  },
  {
    id: 'shopai',
    name: 'ShopAI',
    to: '/shop',
    text: 'Describe what you want to buy. AI ranks real listings and learns from your ratings.',
    image: { src: '/home/shopai.webp', width: 1172, height: 596, alt: 'The ShopAI search box with example searches such as “modern couch under $1000”', fit: 'whole' },
  },
  {
    id: 'uieditor',
    name: uiEditor.name,
    to: uiEditor.route,
    text: 'Paste your HTML, drag things around, and get your code back with only your changes.',
    image: { src: '/home/uied.webp', width: 990, height: 499, alt: `A sample landing page open in ${uiEditor.name}`, fit: 'whole' },
  },
]

/** The row under the cards. */
export const HOME_BUILT: { term: string; text: string }[] = [
  { term: 'Data', text: 'Python pipelines that pull, check and score public data.' },
  { term: 'AI', text: 'Product ranking with spending limits and 1,700+ automated tests.' },
  { term: 'Web', text: 'React and TypeScript, running on Vercel and Fly.io.' },
]
