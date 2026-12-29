// Seattle's file names its neighborhoods in capitals, a few of them run together. This is how they read on screen.

/** Words that are not simply capitalised. */
const WORDS: Record<string, string> = { SLU: 'SLU', SW: 'SW', SODO: 'SoDo', LAKECITY: 'Lake City', BITTERLAKE: 'Bitter Lake', SANDPOINT: 'Sand Point' }

/** "ROOSEVELT/RAVENNA" → "Roosevelt/Ravenna": each run of letters on its own, so slashes and dashes stay as they are. */
export const titleCase = (name: string): string => name.replace(/[A-Z]+/g, (word) => WORDS[word] ?? word[0] + word.slice(1).toLowerCase())
