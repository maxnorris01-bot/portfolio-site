// C3d B: the clock engine's loader. The engine chunk is imported once, the first time `get()` is called (the first press of a clock control or the DEV hook); `loaded()` says whether that has happened. Pure: the importer is passed in.
export function createLoader<T>(load: () => Promise<T>) {
  let p: Promise<T> | null = null
  return { get: (): Promise<T> => (p ??= load()), loaded: () => p !== null }
}
