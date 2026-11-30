// Renders resume/resume.html to public/resume.pdf (one Letter page).
//   node scripts/build-resume.mjs
// A private copy that also prints the site password next to the portfolio link:
//   node scripts/build-resume.mjs --pass=<password> --out=../resume-pass.pdf
// The password is only ever passed on the command line; keep that copy out of the repo.
import puppeteer from 'puppeteer-core'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'

const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const arg = (n) => (process.argv.find((a) => a.startsWith(`--${n}=`)) || '').split('=').slice(1).join('=')
const pass = arg('pass')
const out = arg('out') || 'public/resume.pdf'
if (pass && resolve(out).startsWith(resolve('.'))) throw new Error('refusing to write a password copy inside the repo')
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true })
const page = await browser.newPage()
await page.setViewport({ width: 816, height: 1056, deviceScaleFactor: 2 })
await page.goto(pathToFileURL(resolve('resume/resume.html')).href, { waitUntil: 'networkidle0' })
await page.evaluate(() => document.fonts.ready)
if (pass) await page.evaluate((pw) => { document.querySelector('#portfolio').textContent += ` (password: ${pw})` }, pass)
// content height in CSS px; anything over 1056 spills onto a second page
const used = await page.evaluate(() => {
  const last = [...document.body.children].pop()
  return Math.ceil(last.getBoundingClientRect().bottom + parseFloat(getComputedStyle(document.body).paddingBottom))
})
if (process.argv.includes('--shot')) await page.screenshot({ path: 'scripts/shots/resume.png' })
await page.pdf({ path: out, format: 'Letter', printBackground: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } })
await browser.close()
console.log(`${out} written — content uses ${used} of 1056 px${used > 1056 ? ' (OVERFLOWS one page)' : ''}`)
