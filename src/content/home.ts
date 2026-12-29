import { uiEditor } from '../data/uiEditor.ts'

// The Home page's words and pictures, in one place.
// (re)Locate's card and the sentence that mentions it are separate exports: pages/Home.tsx reads them only when
// VITE_SHOW_RELOCATE is on, so a build with it off drops them, name and picture address included.

export const HOME_TITLE = 'From aircraft to AI.'

export const HOME_INTRO =
  'I’ve spent 10+ years as a mass properties engineer at Northrop Grumman and Joby Aviation. The work taught me to build reliable data, check the numbers, and explain them clearly.'

/** The second paragraph: its middle sentence names what the tools range over, with or without (re)Locate. */
// Joined strings, not a function call: a call here would stay in a build that never reads the (re)Locate one.
const ABOUT_START = 'Now I’m putting that into tools I build with AI. They range from '
const ABOUT_END = ' to riding along with a satellite. Each one is live, so try them out!'

export const HOME_ABOUT = `${ABOUT_START}shopping${ABOUT_END}`
export const HOME_ABOUT_RELOCATE = `${ABOUT_START}picking a neighborhood${ABOUT_END}`

/** One card per tool: the whole card is a link to its page. `fit: 'whole'` shows all of a picture, never cropped; `credit` sits on its bottom edge. */
export type Tool = { id: string; name: string; to: string; text: string; image: { src: string; width: number; height: number; alt: string; fit?: 'whole' }; credit?: string }

export const HOME_RELOCATE: Tool = {
  id: 'relocate',
  name: '(re)Locate',
  to: '/relocate',
  text: 'Moving? See which neighborhoods in several US cities fit what you care about.',
  image: { src: '/home/relocate.webp', width: 1060, height: 818, alt: 'Map of Portland with each neighborhood shaded from red to green by how well it scores' },
  credit: '© OpenMapTiles © OpenStreetMap | Mapzen, USGS, NOAA',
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
