// Where the city files are read from. VITE_RELOCATE_DATA_URL is the address of a data-only site (docs/relocate-v1.md); unset or
// empty, they are asked of this site under /data/relocate, which only the local command serves. It is read when the site is built.
const base = (address: string | undefined) => address?.trim().replace(/\/+$/, '') || '/data/relocate'
export const cityListUrl = (address: string | undefined): string => `${base(address)}/cities.json`
export const cityFileUrl = (id: string, address: string | undefined): string => `${base(address)}/${encodeURIComponent(id)}.json`
