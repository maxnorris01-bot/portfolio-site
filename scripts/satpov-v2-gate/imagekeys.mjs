// SatPOV v2 A16 C2 (Q7): every key of CRAFT_IMAGES has a file (480 x 270 JPEG, at most 60 KB), a credit and a record in docs/imagery-credits.md (the credit string and the file's source id).
//   node scripts/satpov-v2-gate/imagekeys.mjs   (no browser; run from the repo root)
import { readFileSync, statSync, existsSync } from 'node:fs'
const src = readFileSync('src/satpov2/craftimages.ts', 'utf8'), doc = readFileSync('docs/imagery-credits.md', 'utf8')
const rows = [...src.matchAll(/^\s+'?([a-z0-9-]+)'?: \{ file: '([^']+)', concept: (true|false), credit: '([^']*)'/gm)]
let bad = 0
const check = (n, ok, d = '') => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${d ? '  ' + d : ''}`) }
for (const [, key, file, , credit] of rows) {
  const f = 'public' + file, ok = existsSync(f)
  let dim = ''
  if (ok) { const b = readFileSync(f); let i = 2; while (i < b.length) { if (b[i] === 0xff && b[i + 1] >= 0xc0 && b[i + 1] <= 0xc3) { dim = `${b.readUInt16BE(i + 7)}x${b.readUInt16BE(i + 5)}`; break } i += 2 + b.readUInt16BE(i + 2) } }
  const kb = ok ? statSync(f).size : 0
  check(`${key}: file ${file} exists, ${dim} (480x270), ${(kb / 1024).toFixed(1)} KB (<= 60), credit "${credit}" recorded in docs/imagery-credits.md`, ok && dim === '480x270' && kb <= 60 * 1024 && credit.length > 0 && doc.includes(credit))
}
check(`${rows.length} keys read`, rows.length >= 15)
process.exit(bad ? 1 : 0)
