import { mkdir } from 'node:fs/promises'
import { chromium } from '@playwright/test'

// Screens of the match day at chosen story progress values.
// usage: node scripts/capture-story.mjs [url] [width] [height] [p1,p2,...]
const url = process.argv[2] ?? 'http://127.0.0.1:5173/stadiums/'
const width = Number(process.argv[3] ?? 1440), height = Number(process.argv[4] ?? 900)
const marks = (process.argv[5] ?? '0,0.05,0.2,0.27,0.4,0.52,0.58,0.62,0.72,0.78,0.86,0.97').split(',').map(Number)

await mkdir('artifacts/story', { recursive: true })
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 })
page.on('console', m => { if (m.type() === 'error') console.log('console:', m.text()) })
page.on('pageerror', e => console.log('pageerror:', e.message))
await page.goto(url, { waitUntil: 'networkidle' })
await page.waitForSelector('.story[data-drawn]', { timeout: 60000 })
await page.waitForTimeout(2500)
for (const p of marks) {
  await page.evaluate(p => {
    const s = document.querySelector('#match-day')
    const travel = s.offsetHeight - innerHeight
    window.scrollTo({ top: s.offsetTop + travel * p, behavior: 'instant' })
  }, p)
  await page.waitForTimeout(2600)
  const name = `artifacts/story/${width}-${String(Math.round(p * 100)).padStart(3, '0')}.png`
  await page.screenshot({ path: name })
  console.log(name)
}
await browser.close()
