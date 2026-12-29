import type { CityFile } from '../src/relocate/types.ts'

export type Plan = Record<string, Set<string>>
export const CITIES: string[]
export const REMOVED: string
export const LAYERS: string[]
export function publishable<T extends object>(data: T): T
export function stripLayers<T extends CityFile>(data: T, layers: string[]): T
export function stripPlan(standing: Record<string, string[]>, options: string[]): Plan
export function copyCities(options: { from: string; to: string; plan: Plan }): void
