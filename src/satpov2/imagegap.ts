// C3i 4: gaps in the daily imagery (a strip the satellite swath did not cover: GIBS answers with transparent pixels or its black no-data fill) must show the Earth's own base map, never black and never the sky behind the Earth.
// Pure pixel logic for the world mosaic (earthimg.ts): a hole is a pixel that is (nearly) transparent or pure black; clearing makes every hole fully transparent and every other pixel fully opaque, so that a canvas painted with the
// base map first and the tile over it keeps the base map wherever the tile has a hole. No imports.
export const BLACK = 3 // GIBS's no-data fill is pure black; the same threshold as src/globe/gibs.ts maskNoData
export const ALPHA_MIN = 16
/** Whether one RGBA pixel is a hole. */
export const isHole = (r: number, g: number, b: number, a: number): boolean => a < ALPHA_MIN || (r <= BLACK && g <= BLACK && b <= BLACK)
/** Make holes fully transparent and the rest fully opaque, in place; returns the number of holes. */
export function clearHoles(px: Uint8ClampedArray): number {
  let n = 0
  for (let i = 0; i < px.length; i += 4) {
    if (isHole(px[i], px[i + 1], px[i + 2], px[i + 3])) { px[i] = px[i + 1] = px[i + 2] = px[i + 3] = 0; n++ } else px[i + 3] = 255
  }
  return n
}
/** What the mosaic shows at one pixel: the tile's colour, or the base map's where the tile has a hole (the same as painting the tile over the base with normal alpha compositing). */
export const composeOver = (base: [number, number, number], px: [number, number, number, number]): [number, number, number] => (isHole(px[0], px[1], px[2], px[3]) ? base : [px[0], px[1], px[2]])
