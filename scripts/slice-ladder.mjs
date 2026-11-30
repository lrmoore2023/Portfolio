// Slices the approach filmstrip into individual tiles so the page can caption
// them in plain language (the sheet's baked labels use internal codes).
//   node scripts/slice-ladder.mjs
import sharp from 'sharp'
import { mkdirSync } from 'node:fs'

// intermediate written by build-case-assets.mjs images
const SRC = 'scripts/shots/ladder-sheet.webp'
const OUT = 'public/projects/resize/ladder'
const COLS = [516, 1076, 1637, 2199, 2760]
const ROWS = [40, 414]
const TILES = { baseline: [0, 0], vlm: [0, 1], typed: [0, 2], critic: [0, 3], retrieval: [0, 4], solver: [1, 0], checks: [1, 1], nochecks: [1, 2], rules: [1, 3], visref: [1, 4] }
const IN = 5 // trim the sheet's highlight borders

mkdirSync(OUT, { recursive: true })
await sharp(SRC).extract({ left: 30, top: 42, width: 427, height: 642 }).webp({ quality: 86 }).toFile(`${OUT}/source.webp`)
for (const [name, [r, c]] of Object.entries(TILES)) {
  await sharp(SRC).extract({ left: COLS[c] + IN, top: ROWS[r] + IN, width: 532 - 2 * IN, height: 300 - 2 * IN })
    .webp({ quality: 86 }).toFile(`${OUT}/${name}.webp`)
}
console.log('ladder tiles →', OUT)
