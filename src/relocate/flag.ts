// (re)Locate is hidden until it is released: the build-time Vite variable VITE_SHOW_RELOCATE turns it on, and exactly 'true' does.
// Unset, empty or anything else is OFF. A build with it off has no page, and vite.config.ts takes the city files out of it. It does
// not hide the code or those files in the repository.
//
// App.tsx and NavBar.tsx read the variable themselves, written out in full, so that the build replaces it with its value and, with
// the flag off, drops the page, its nav entry and this module altogether. Keep their test the same as isRelocateOn.

export const isRelocateOn = (value: string | undefined): boolean => value === 'true'

/** The page's name and route, in one place. */
export const relocate = { name: '(re)Locate', route: '/relocate' } as const
