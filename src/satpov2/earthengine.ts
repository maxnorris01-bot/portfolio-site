// C1 (S2, S3): v2's Earth engine: the old tool's GlobeEngine, unchanged, with the Earth satellite tools (earthsat.ts) attached to every one that v2 builds. earthhandoff.ts imports this module in place of the engine's own,
// so the tools travel in the same lazy chunk graph as the engine (no new shared chunks, nothing added to the page's chunk). The subclass only listens: it passes every pick on and remembers the catalogue it was given.
import { GlobeEngine as Base } from '../globe/engine'
import type { CatalogObject } from '../globe/types'
import { attach } from './earthsat'

type Args = ConstructorParameters<typeof Base>
export class GlobeEngine extends Base {
  private objs: CatalogObject[] = []
  constructor(container: Args[0], textureUrl: Args[1], callbacks: NonNullable<Args[2]> = {}, ...rest: [Args[3]?, Args[4]?]) {
    const sink = { pick: (i: number | null): void => void i }
    super(container, textureUrl, { ...callbacks, onPick: (i) => { callbacks.onPick?.(i); sink.pick(i) } }, ...rest)
    sink.pick = attach(this, container, () => this.objs).pick
    // C3i 2: the imagery tiles (src/globe/earthTiles.ts) are blended without a depth test at render order 100 and up, and the satellite dots were at the default 0, so wherever a tile was drawn it painted over the dots: in View from here they showed only at the limb, beyond the tiles. The dots and their rings are drawn after the tiles; they still depth-test against the Earth, so a dot behind the Earth stays hidden.
    const o = this as unknown as Record<string, { renderOrder: number } | undefined>
    for (const k of ['catalogPoints', 'ringA', 'ringB', 'ringInspect']) { const m = o[k]; if (m) m.renderOrder = 1000 }
  }
  override setCatalog(objects: CatalogObject[]) { this.objs = objects; super.setCatalog(objects) }
}
