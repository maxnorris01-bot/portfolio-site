// Where the city files are read from. VITE_RELOCATE_DATA_URL is the address of a data-only site (docs/relocate-v1.md); unset or
// empty, they are the files in public/data/relocate. It is read when the site is built.
export const cityFileUrl = (id: string, address: string | undefined): string => `${address?.trim().replace(/\/+$/, '') || '/data/relocate'}/${id}.json`
