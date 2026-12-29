import type { CityFile } from '../src/relocate/types.ts'

export const REMOVED: string
export const LAYERS: string[]
export function publishable<T extends object>(data: T): T
export function stripLayers<T extends CityFile>(data: T, layers: string[]): T
