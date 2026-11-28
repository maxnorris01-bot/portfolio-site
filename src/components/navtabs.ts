import { uiEditor } from '../data/uiEditor.ts'
import { satpovV2 } from '../satpov2/flag.ts'

export type Tab = { to: string; label: string }

/** The tool buttons, with the UI Editor added as the last one. */
export const withUiEditor = (tools: Tab[]): Tab[] => [...tools, { to: uiEditor.route, label: uiEditor.name }]

/** SatPOV v2 added as the last tool button only when its flag is on (the nav is exactly as before with it off). */
export const withSatpovV2 = (tools: Tab[], on: boolean): Tab[] => (on ? [...tools, { to: satpovV2.route, label: satpovV2.name }] : tools)
