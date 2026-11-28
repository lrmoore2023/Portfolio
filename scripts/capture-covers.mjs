// Renders the research-case cover loops offline: drives the ?cover=<name> dev
// harness frame by frame (scenes are deterministic and periodic), then encodes
// with the bundled ffmpeg. Needs the dev server running.
//
//   node scripts/capture-covers.mjs [resize] [artist-lora] [minimax]
//
// Outputs: public/projects/<name>/{cover.mp4, cover-poster.webp}
import puppeteer from 'puppeteer-core'
import ffmpegPath from 'ffmpeg-static'
import { spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'

const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const BASE = process.env.DEV_URL || 'http://localhost:5173'
const FPS = 30
const LOOP = 8
const W = 1600
const H = 900
const TMP = 'scripts/.cover-frames'
const names = process.argv.slice(2).length ? process.argv.slice(2) : ['resize', 'artist-lora', 'minimax']
// the poster is a resolved moment of each loop, not its (sometimes empty) first frame
const POSTER_AT = { resize: 0.9, 'artist-lora': 0, minimax: 5.6 }
// dense line art compresses badly — give the ridgeline loop a higher CRF
const CRF = { 'artist-lora': 31 }

const ff = (args) => {
  const r = spawnSync(ffmpegPath, ['-v', 'error', '-y', ...args], { stdio: 'inherit' })
  if (r.status !== 0) throw new Error('ffmpeg failed')
}

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--hide-scrollbars'] })
for (const name of names) {
  const out = `public/projects/${name}`
  mkdirSync(out, { recursive: true })
  rmSync(TMP, { recursive: true, force: true })
  mkdirSync(TMP, { recursive: true })

  const page = await browser.newPage()
  await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 })
  page.on('pageerror', (e) => console.error('[page]', e.message))
  await page.goto(`${BASE}/?cover=${name}`, { waitUntil: 'networkidle0' })
  await page.waitForFunction('typeof window.__coverSeek === "function"', { timeout: 15000 })

  const grab = (t) => page.evaluate((s) => {
    window.__coverSeek(s)
    return document.querySelector('canvas').toDataURL('image/png')
  }, t)
  const total = FPS * LOOP
  for (let i = 0; i < total; i++) {
    const url = await grab(i / FPS)
    writeFileSync(join(TMP, `frame_${String(i).padStart(4, '0')}.png`), Buffer.from(url.split(',')[1], 'base64'))
  }
  writeFileSync(join(TMP, 'poster.png'), Buffer.from((await grab(POSTER_AT[name] ?? 0)).split(',')[1], 'base64'))
  await page.close()

  ff(['-framerate', String(FPS), '-i', `${TMP}/frame_%04d.png`, '-an', '-c:v', 'libx264', '-crf', String(CRF[name] ?? 24), '-preset', 'slow',
    '-pix_fmt', 'yuv420p', '-movflags', '+faststart', `${out}/cover.mp4`])
  ff(['-i', `${TMP}/poster.png`, '-q:v', '82', `${out}/cover-poster.webp`])
  console.log('done →', out)
}
await browser.close()
rmSync(TMP, { recursive: true, force: true })
