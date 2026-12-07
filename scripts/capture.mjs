import { mkdir } from 'node:fs/promises'
import { chromium } from '@playwright/test'

const url = process.argv[2] ?? 'http://127.0.0.1:5173/stadiums'
await mkdir('artifacts', { recursive: true })
const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-swiftshader'] })
try {
  for (const [name, width, height] of [['desktop', 1440, 900], ['mobile', 390, 844]]) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1, reducedMotion: 'reduce' })
    await page.goto(url)
    await page.locator('h1').waitFor()
    await page.evaluate(async () => {
      await document.fonts.ready
      await document.querySelector('[data-stadium-poster]').decode()
    })
    await page.screenshot({ path: `artifacts/stadiums-${name}.png`, animations: 'disabled' })
    await page.close()
  }
  console.log('Captured desktop and mobile covers in artifacts/.')
} finally { await browser.close() }
