// Verification sweep for the research cases (resize, artist LoRAs, MiniMax).
//   node scripts/verify-cases.mjs [case-id ...] [--width=1440] [--reduced]
// Opens each case, scrolls it in viewport steps and screenshots every step to
// scripts/shots/. Console and page errors are reported at the end.
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'

const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const BASE = process.env.DEV_URL || 'http://localhost:5173'
const SHOTS = 'scripts/shots'
const args = process.argv.slice(2)
const flag = (n, d) => (args.find((a) => a.startsWith(`--${n}=`)) || `=${d}`).split('=')[1]
const width = +flag('width', 1440)
const height = +flag('height', width < 600 ? 844 : 900)
const reduced = args.includes('--reduced')
const cases = args.filter((a) => !a.startsWith('--'))
const ids = cases.length ? cases : ['case-resize', 'case-artist-lora', 'case-minimax']

mkdirSync(SHOTS, { recursive: true })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const errors = []
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--hide-scrollbars', '--autoplay-policy=no-user-gesture-required'] })

for (const id of ids) {
  const page = await browser.newPage()
  await page.setViewport({ width, height })
  if (reduced) await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`[${id}] ${m.text()}`) })
  page.on('pageerror', (e) => errors.push(`[${id}] pageerror: ${e.message}`))
  await page.goto(BASE, { waitUntil: 'networkidle0' })
  await sleep(1800)
  if (id === 'home') {
    await page.screenshot({ path: `${SHOTS}/home-${width}-hero.png` })
    await page.evaluate(() => document.querySelector('#work').scrollIntoView())
    await sleep(1600)
    const total = await page.evaluate(() => document.querySelector('#work').offsetHeight)
    for (let y = 0, i = 0; y < total; y += height, i++) {
      await page.evaluate((yy) => window.scrollTo(0, document.querySelector('#work').offsetTop + yy), y)
      await sleep(1500)
      await page.screenshot({ path: `${SHOTS}/home-${width}-work${i}.png` })
    }
    await page.close()
    continue
  }
  // bring the card on screen first so its cover has revealed before the Flip
  await page.evaluate((c) => document.querySelector(`[data-case="${c}"]`).scrollIntoView({ block: 'center' }), id)
  await sleep(1600)
  await page.evaluate((c) => document.querySelector(`[data-case="${c}"]`).click(), id)
  await sleep(1800)
  if (id === 'case-resize' && args.includes('--demo')) {
    const shot = (n) => page.screenshot({ path: `${SHOTS}/demo-${width}-${n}.png` })
    await page.evaluate(() => document.querySelector('[data-rz]').scrollIntoView({ block: 'center' }))
    await sleep(900)
    await page.click('[data-rz-run]'); await sleep(2600); await shot('1-pool')
    await sleep(reduced ? 1500 : 7600); await shot('2-shortlist')
    await sleep(2200); await shot('3-pick')
    await page.click('[data-rz-edit]'); await sleep(1200)
    const box = await (await page.$('.cs-rz-layer[data-id="l1"]')).boundingBox()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down(); await page.mouse.move(box.x + box.width / 2 + 120, box.y + box.height / 2 + 40, { steps: 6 }); await page.mouse.up()
    await sleep(400); await shot('4-edit')
  }
  if (id === 'case-artist-lora' && args.includes('--demo')) {
    await page.evaluate(() => document.querySelector('[data-au-set="a-rank"]').scrollIntoView({ block: 'center' }))
    await sleep(900)
    await page.click('[data-au-set="a-rank"] .cs-au-play'); await sleep(2500)
    await page.evaluate(() => document.querySelectorAll('[data-au-set="a-rank"] .cs-au-var')[2].click()); await sleep(2500)
    const st = await page.evaluate(() => [...document.querySelectorAll('.cs-au.is-playing')].length + ' playing; time ' + document.querySelector('[data-au-set="a-rank"] .cs-au-time').textContent)
    console.log('audio:', st)
    await page.screenshot({ path: `${SHOTS}/demo-${width}-audio.png` })
  }
  const total = await page.evaluate(() => document.querySelector('.pv-panel').scrollHeight)
  let i = 0
  for (let y = 0; y < total; y += Math.round(height * 0.9)) {
    await page.evaluate((yy) => { document.querySelector('.pv-panel').scrollTop = yy }, y)
    await sleep(1300)
    await page.screenshot({ path: `${SHOTS}/${id}-${width}${reduced ? '-rm' : ''}-${String(i++).padStart(2, '0')}.png` })
  }
  // teardown check: close, reopen, close again
  await page.keyboard.press('Escape'); await sleep(2200)
  await page.evaluate((c) => document.querySelector(`[data-case="${c}"]`).click(), id); await sleep(1600)
  await page.keyboard.press('Escape'); await sleep(2200)
  console.log(`${id}: ${i} shots, height ${total}`)
  await page.close()
}
await browser.close()
console.log(errors.length ? `ERRORS:\n${errors.join('\n')}` : 'no console errors')
