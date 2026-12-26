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
  }
  override setCatalog(objects: CatalogObject[]) { this.objs = objects; super.setCatalog(objects) }
}
