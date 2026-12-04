// SatPOV v2 PR 5: real planet textures (static files in public/textures/planets/, built from agency sources: docs/imagery-credits.md).
// Loaded lazily the first time a body is focused; until a texture arrives (or if it fails) the placeholder globe stays. Earth is the
// globe engine's. PR 5b adds the Moon.
import * as THREE from 'three'
import type { BodyName } from './world'

/** Where a source map's left edge sits (east longitude) and which way east runs across it (+1 to the right, -1 to the left). */
export type LonConvention = { leftEastLon: number; dir: 1 | -1 }
export type PlanetTexture = { file: string; convention: LonConvention; credit: string }

export const PLANET_TEXTURES: Partial<Record<BodyName, PlanetTexture>> = {
  Mercury: { file: '/textures/planets/mercury.jpg', convention: { leftEastLon: -180, dir: 1 }, credit: 'Texture: MESSENGER MDIS global colour mosaic (Arizona State University, USGS), 2011–2015.' },
  Venus: { file: '/textures/planets/venus.jpg', convention: { leftEastLon: 240, dir: 1 }, credit: 'Texture: Magellan radar mosaic (NASA/JPL), 1990–1992. A radar map, not a photograph; colours are simulated.' },
  Mars: { file: '/textures/planets/mars.jpg', convention: { leftEastLon: -180, dir: 1 }, credit: 'Texture: Viking Orbiter colour mosaic (USGS, NASA PDS), 1976–1980.' },
  Jupiter: { file: '/textures/planets/jupiter.jpg', convention: { leftEastLon: 0, dir: 1 }, credit: 'Texture: Hubble OPAL (NASA, ESA, A. Simon (GSFC), M. H. Wong (UC Berkeley)), 11 Dec 2025; polar caps from JunoCam (NASA / JPL / SwRI / MSSS / Gerald Eichstädt / John Rogers, CC BY): north PJ54 (7 Sep 2023), PJ62, 65, 66 and 67 (13 Jun to 24 Nov 2024), south PJ17 (21 Dec 2018) and PJ21 (21 Jul 2019). Cloud tops as of those dates, not the planet’s present appearance.' },
  Saturn: { file: '/textures/planets/saturn.jpg', convention: { leftEastLon: 0, dir: 1 }, credit: 'Texture: Hubble OPAL (NASA, ESA, A. Simon (GSFC), M. H. Wong (UC Berkeley)), composite of 14 Sep 2026, 22 Aug 2024 (the band near the rings) and 6 Jun 2018 (north of 70.6° N). Cloud tops as of those dates, not the planet’s present appearance.' },
  Uranus: { file: '/textures/planets/uranus.jpg', convention: { leftEastLon: 360, dir: -1 }, credit: 'Texture: Hubble OPAL (NASA, ESA, A. Simon (GSFC), M. H. Wong (UC Berkeley)), 19 Oct 2026; south of 4° N: Hubble archive images (NASA, ESA, STScI; MAST) in blue, green and red filters of Jul 1997 (F467M, F547M, F673N), Jul 2001 (F467M, F547M, F658N), Aug 2003 (F435W, F550M, F658N) and Jul–Aug 2006 (F435W, F550M, F658N), low resolution, colour scaled to match. Cloud tops as of those dates, not the planet’s present appearance.' },
  // PR 5b: the Moon, greyscale (one 643 nm band), public domain (USGS; cite Arizona State University).
  Moon: { file: '/textures/planets/moon.jpg', convention: { leftEastLon: -180, dir: 1 }, credit: 'Texture: LROC WAC global mosaic (Arizona State University, USGS), 2009–2011; greyscale, brightness adjusted.' },
  Neptune: { file: '/textures/planets/neptune.jpg', convention: { leftEastLon: 0, dir: 1 }, credit: 'Texture: Hubble OPAL (NASA, ESA, A. Simon (GSFC), M. H. Wong (UC Berkeley)). Cloud tops as of 31 Aug 2026, not the planet’s present appearance. North of 27° N: estimated, not imaged (extended from the Hubble bands at 17–27° N; replaces Hubble’s artefacted rows at 27–30° N).' },
}

/**
 * PR 5c: Saturn's rings, a 4096 x 1 radial strip (colour from Cassini ISS PIA11142, alpha from Cassini RSS normal optical depth, PDS
 * CORSS_8001) spanning r0 to r1 km from Saturn's centre (docs/satpov-v2-pr5c-rules.md). Loaded lazily with Saturn; null on failure.
 */
export const RING_TEXTURE = { file: '/textures/planets/saturn-rings.png', r0Km: 72800, r1Km: 141000, credit: 'Rings: Cassini ISS 2008, optical depth: Marouf, NASA PDS (Cassini RSS 2005).' }
let ringLoad: Promise<THREE.Texture | null> | null = null
export function loadRingTexture(): Promise<THREE.Texture | null> {
  if (!ringLoad) {
    ringLoad = new Promise((resolve) => {
      new THREE.TextureLoader().load(RING_TEXTURE.file, (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace
        tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping
        tex.minFilter = THREE.LinearMipmapLinearFilter
        tex.anisotropy = 8
        tex.needsUpdate = true
        resolve(tex)
      }, undefined, () => { ringLoad = null; resolve(null) })
    })
  }
  return ringLoad
}

/**
 * Place an equirectangular map on the globe mesh. The mesh's local +X is the prime meridian (astronomy-engine), +Y the pole; on three's
 * SphereGeometry u = 0.5 at +X and u grows towards east (local -Z), so the geometry's u = 0.5 + lonE/360. A map whose left edge is at
 * `leftEastLon` with east running `dir` needs repeat.x = dir and offset.x = -dir * (0.5 + leftEastLon/360).
 */
export function mapTexture(tex: THREE.Texture, c: LonConvention): THREE.Texture {
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.ClampToEdgeWrapping
  tex.repeat.set(c.dir, 1)
  tex.offset.set(-c.dir * (0.5 + c.leftEastLon / 360), 0)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

const cache = new Map<BodyName, Promise<THREE.Texture | null>>()
/** The body's texture, loaded once on first request; null when it has none or the request fails (the placeholder stays). */
export function loadPlanetTexture(name: BodyName): Promise<THREE.Texture | null> {
  const t = PLANET_TEXTURES[name]
  if (!t) return Promise.resolve(null)
  let p = cache.get(name)
  if (!p) {
    p = new Promise((resolve) => {
      new THREE.TextureLoader().load(t.file, (tex) => resolve(mapTexture(tex, t.convention)), undefined, () => { cache.delete(name); resolve(null) })
    })
    cache.set(name, p)
  }
  return p
}
