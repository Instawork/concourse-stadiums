import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'

// Print the rest pose of each interactive Hairline figure for static HTML.
// Run with the dev site open. Collapse repeated computed SVG styles into
// classes so every print remains small, crisp and independent of page CSS.
const url = process.argv[2] ?? 'http://127.0.0.1:5173/stadiums'
const dest = new URL('../public/crew/', import.meta.url)
const browser = await chromium.launch({ channel: 'chromium' })
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' })
  await page.goto(`${url}#crews`)
  await page.locator('.credential-board').scrollIntoViewIfNeeded()
  await mkdir(dest, { recursive: true })
  for (const [i, id] of ['entry', 'concessions', 'facilities'].entries()) {
    if (i) await page.locator('.crew-row summary').nth(i).click()
    const svg = page.locator(`.credential[data-crew="${id}"] .pass-art svg`).first()
    await svg.waitFor()
    const print = await svg.evaluate(source => {
      const copy = source.cloneNode(true)
      const styles = new Map()
      const properties = ['fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'vector-effect', 'opacity']
      const els = [...source.querySelectorAll('*')], clones = [...copy.querySelectorAll('*')]
      for (const [n, el] of els.entries()) {
        const css = getComputedStyle(el)
        const style = properties.map(key => `${key}:${css.getPropertyValue(key)}`).join(';')
        if (!styles.has(style)) styles.set(style, `p${styles.size}`)
        clones[n].removeAttribute('style')
        clones[n].setAttribute('class', styles.get(style))
      }
      const sheet = document.createElementNS('http://www.w3.org/2000/svg', 'style')
      sheet.textContent = Array.from(styles, ([css, name]) => `.${name}{${css}}`).join('')
      copy.prepend(sheet)
      copy.removeAttribute('aria-hidden')
      return new XMLSerializer().serializeToString(copy)
    })
    await writeFile(new URL(`${id}.svg`, dest), print)
  }
  console.log('Printed three Hairline credential illustrations.')
} finally { await browser.close() }
