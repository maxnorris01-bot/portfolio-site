// SatPOV v2 (A5): the info-card pictures. Static files in public/textures/craft/ (480 x 270 JPEG, a centre crop to 16:9 of the agency's image), served from the site like the planet textures, loaded only
// when that craft's card opens. Every record here is in docs/imagery-credits.md with the page, the credit and the licence statement as written. A craft that is not in the table has no picture and
// no empty slot (Solar Orbiter and BepiColombo: ESA's Standard Licence terms were not confirmed, so no image ships; A16: no ESA, JAXA, ISRO, KARI or UAE craft has one either).
export type CraftImage = { file: string; alt: string; credit: string; concept: boolean }
const NASA = 'NASA media usage guidelines.'
export const CRAFT_IMAGES: Record<string, CraftImage> = {
  'voyager-1': { file: '/textures/craft/voyager-1.jpg', concept: true, credit: 'NASA/JPL-Caltech', alt: "Artist's concept of NASA's Voyager 1 spacecraft seen from the side, its large dish antenna and long boom against a dark, starry sky." },
  'voyager-2': { file: '/textures/craft/voyager-2.jpg', concept: true, credit: 'NASA/JPL-Caltech', alt: "Illustration of NASA's Voyager 2 spacecraft, its dish and boom labelled with the instruments that still work, against a starry sky." },
  'new-horizons': { file: '/textures/craft/new-horizons.jpg', concept: true, credit: 'NASA/Johns Hopkins University Applied Physics Laboratory/Southwest Research Institute', alt: "Artist's concept of NASA's New Horizons spacecraft in silhouette, flying between dark, rocky Kuiper Belt objects." },
  'parker-solar-probe': { file: '/textures/craft/parker-solar-probe.jpg', concept: false, credit: 'NASA/Kim Shiflett', alt: "Photograph of NASA's Parker Solar Probe in a clean room before launch: its black bus with wiring, the silver dish and a technician in a white suit at the left." },
  'europa-clipper': { file: '/textures/craft/europa-clipper.jpg', concept: true, credit: 'NASA/JPL-Caltech', alt: "Artist's concept of NASA's Europa Clipper spacecraft with its two long solar arrays and dish, in front of Jupiter's cloud bands." },
  jwst: { file: '/textures/craft/jwst.jpg', concept: false, credit: 'NASA/Chris Gunn', alt: "Photograph of the James Webb Space Telescope's golden hexagonal mirror segments, installed on its frame in a Goddard clean room." },
  juno: { file: '/textures/craft/juno.jpg', concept: true, credit: 'NASA/JPL-Caltech', alt: "Artist's concept of NASA's Juno spacecraft with its three large solar panels, Jupiter small in the distance." },
  mro: { file: '/textures/craft/mro.jpg', concept: true, credit: 'NASA/JPL', alt: "Artist's concept of NASA's Mars Reconnaissance Orbiter with its solar panels and big dish, above the limb of Mars." },
  escapade: { file: '/textures/craft/escapade.jpg', concept: false, credit: 'NASA/Kim Shiflett', alt: "Photograph of NASA's two ESCAPADE spacecraft on dollies in a high bay, their dark solar panels and gold-foil bodies seen from the side." },
  lro: { file: '/textures/craft/lro.jpg', concept: true, credit: 'NASA/GSFC', alt: "Artist's concept of NASA's Lunar Reconnaissance Orbiter above the grey Moon, with Earth small in the black sky." },
  ace: { file: '/textures/craft/ace.jpg', concept: true, credit: 'NASA', alt: "Artist's concept of NASA's Advanced Composition Explorer spacecraft with its solar panels and booms, the glowing Sun beside it." },
  roman: { file: '/textures/craft/roman.jpg', concept: false, credit: 'NASA/Sydney Rohde (Rocz)', alt: "Photograph of NASA's Nancy Grace Roman Space Telescope inside the two halves of its launch fairing, its silver-wrapped body and dark panels visible." },
  'stereo-a': { file: '/textures/craft/stereo-a.jpg', concept: true, credit: 'NASA/GSFC', alt: "Artist's concept of NASA's STEREO-A spacecraft with its solar panels, watching a bright, erupting Sun." },
  lucy: { file: '/textures/craft/lucy.jpg', concept: false, credit: 'NASA/Glenn Benson', alt: "Photograph of NASA's Lucy spacecraft on a rotation stand in a clean room, a technician in a white suit beside it." },
  psyche: { file: '/textures/craft/psyche.jpg', concept: true, credit: 'NASA/JPL-Caltech/ASU', alt: "Artist's concept of NASA's Psyche spacecraft: its silver dish and long dark solar arrays against a starry sky." },
}
/** The credit line under a picture: "Artist's concept." first where it is one, then "Image: <credit>. <licence>". */
export const imageCredit = (i: CraftImage) => `${i.concept ? "Artist’s concept. " : ''}Image: ${i.credit}. ${NASA}`

/** A16 (Q4): a data note on a craft's card, by slug (what the table shows that a reader could take for an error). */
export const CRAFT_NOTES: Record<string, string> = {
  psyche: "Data note: Horizons' own ephemeris for Psyche has a 26,600 km jump in position near 2027-01-05; the drawn path follows it.",
  hayabusa2: 'Data note: JAXA has retargeted Hayabusa2 to asteroid 2015 BM510; Horizons may not yet carry the new plan, so the path shown can differ from it.',
}
