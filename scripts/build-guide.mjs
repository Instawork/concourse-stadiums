/**
 * Regenerate the standalone guide and its blank A4 PDF:
 *   node scripts/build-guide.mjs
 *
 * Edit the worksheets or their print styles in public/field-guide/index.html.
 * The marked font block is the only generated part of that HTML. Fonts come
 * from the local npm install; rendering uses local Chromium or Google Chrome.
 * Set CHROME_PATH to select a different installed Chromium executable.
 */
import { existsSync } from 'node:fs'
import { readFile, rename, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

const require = createRequire(import.meta.url)
const directory = fileURLToPath(new URL('../public/field-guide/', import.meta.url))
const index = join(directory, 'index.html')
const pdf = join(directory, 'stadium-field-guide.pdf')
const fonts = [
  ['Barlow Condensed', '700', '@fontsource/barlow-condensed', 'barlow-condensed-latin-700-normal.woff2'],
  ['DM Sans', '100 1000', '@fontsource-variable/dm-sans', 'dm-sans-latin-wght-normal.woff2'],
  ['IBM Plex Mono', '400', '@fontsource/ibm-plex-mono', 'ibm-plex-mono-latin-400-normal.woff2'],
]

async function embedFonts(source) {
  const marker = /<!-- BEGIN EMBEDDED FONTS -->[\s\S]*?<!-- END EMBEDDED FONTS -->/g
  if ([...source.matchAll(marker)].length !== 1) {
    throw new Error('Expected exactly one embedded font block in the guide HTML.')
  }
  const localFonts = await Promise.all(fonts.map(async ([family, weight, pkg, filename]) => {
    const root = dirname(require.resolve(`${pkg}/package.json`))
    const [data, license] = await Promise.all([
      readFile(join(root, 'files', filename)),
      readFile(join(root, 'LICENSE'), 'utf8'),
    ])
    return {
      face: `@font-face { font-family: "${family}"; font-style: normal; font-weight: ${weight}; font-display: swap; src: url("data:font/woff2;base64,${data.toString('base64')}") format("woff2"); }`,
      notice: `/* ${family}\n${license.trim().replaceAll('*/', '* /')}\n*/`,
    }
  }))
  const block = [
    '<!-- BEGIN EMBEDDED FONTS -->',
    '  <style id="guide-fonts">',
    ...localFonts.map(({ face }) => face),
    ...localFonts.map(({ notice }) => notice),
    '  </style>',
    '  <!-- END EMBEDDED FONTS -->',
  ].join('\n')
  return source.replace(marker, () => block)
}

function localBrowser() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH
  return [
    chromium.executablePath(),
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/google-chrome',
    ...[process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA]
      .filter(Boolean).map((root) => join(root, 'Google', 'Chrome', 'Application', 'chrome.exe')),
  ].find((candidate) => existsSync(candidate))
}

async function render(html) {
  const browser = await chromium.launch({ headless: true, executablePath: localBrowser() })
  try {
    const page = await browser.newPage({ offline: true, viewport: { width: 794, height: 1123 } })
    await page.emulateMedia({ media: 'print' })
    await page.setContent(html, { waitUntil: 'load' })
    const missing = await page.evaluate(async () => {
      await document.fonts.ready
      return [...document.fonts].filter((face) => face.status !== 'loaded').map((face) => face.family)
    })
    if (missing.length) throw new Error(`Guide fonts did not load: ${missing.join(', ')}`)
    return await page.pdf({
      format: 'A4',
      preferCSSPageSize: true,
      displayHeaderFooter: false,
      printBackground: true,
      tagged: true,
      outline: true,
    })
  } finally {
    await browser.close()
  }
}

async function publish(path, data) {
  const temporary = `${path}.${process.pid}.tmp`
  try {
    await writeFile(temporary, data, { flag: 'wx' })
    await rename(temporary, path)
  } finally {
    await rm(temporary, { force: true })
  }
}

const original = await readFile(index, 'utf8')
const standalone = await embedFonts(original)
const pdfBytes = await render(standalone)
await publish(pdf, pdfBytes)
if (standalone !== original) await publish(index, standalone)
console.log(`Built public/field-guide/index.html and stadium-field-guide.pdf (${pdfBytes.length.toLocaleString('en-US')} bytes).`)
