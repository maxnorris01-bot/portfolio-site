// The terrain tiles (Mapzen terrarium: height = red * 256 + green + blue / 256 - 32768 metres) have bad pixels along some shores,
// thousands of metres deep, which shade as spikes and pits. Every height below sea level is set to 0 before the map reads a tile.

/** Raises every below-sea-level pixel of RGBA data to 0 m, in place. */
export function floorAtSeaLevel(pixels: Uint8ClampedArray): void {
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i] >= 128) continue
    pixels[i] = 128
    pixels[i + 1] = 0
    pixels[i + 2] = 0
  }
}

/** Fetches one tile and returns it cleaned, as PNG bytes. */
export async function cleanTile(url: string, signal: AbortSignal): Promise<ArrayBuffer> {
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error(`terrain tile: HTTP ${response.status}`)
  // No colour management or premultiplying: the colours are numbers.
  const image = await createImageBitmap(await response.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })
  const canvas = new OffscreenCanvas(image.width, image.height)
  const context = canvas.getContext('2d', { willReadFrequently: true })!
  context.drawImage(image, 0, 0)
  const data = context.getImageData(0, 0, image.width, image.height)
  floorAtSeaLevel(data.data)
  context.putImageData(data, 0, 0)
  return (await canvas.convertToBlob({ type: 'image/png' })).arrayBuffer()
}
