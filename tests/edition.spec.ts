import { expect, test, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

const story = (page: Page) => page.locator('#match-day')

async function openPage(page: Page, route = '/stadiums/') {
  await page.goto(route)
  await expect(page.locator('html')).toHaveClass(/is-open/, { timeout: 15_000 })
}

test('both entry points deliver the page as HTML and hydrate into a live match day', async ({ page, request }) => {
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  for (const route of ['/', '/stadiums/']) {
    const response = await request.get(route)
    const html = await response.text()
    expect(html).toContain('data-prerendered')
    expect(html).toContain('Stewards hold their sections while the bowl fills.')
    await openPage(page, route)
    await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName('Behind the roar.')
    await expect(story(page)).toHaveAttribute('data-live', '')
    await expect(story(page)).toHaveAttribute('data-drawn', 'true', { timeout: 20_000 })
    await expect(page.getByRole('button', { name: 'Start the match day' })).toBeInViewport()
  }
  expect(errors).toEqual([])
})

test('scrolling the match day moves the clock, the light and the chapter copy together', async ({ page }) => {
  await openPage(page)
  await page.getByRole('button', { name: 'Start the match day' }).click()
  await expect(story(page)).toHaveAttribute('data-now', 'crew')
  await expect(page.locator('.hud-phase')).toHaveText('Before kick-off')
  const steps = [
    ['Gates', 'gates', 'day', /^T−1:\d\d$/],
    ['Kick-off', 'kickoff', 'night', /^\d+′$/],
    ['Half-time', 'halftime', 'night', /^HT \d\d′$/],
    ['Full time', 'fulltime', 'night', /^FT\+\d:\d\d$/],
  ] as const
  for (const [label, id, tone, reading] of steps) {
    await page.getByRole('navigation', { name: 'Match day chapters' }).getByRole('button', { name: label }).click()
    await expect(story(page)).toHaveAttribute('data-now', id)
    await expect(story(page)).toHaveAttribute('data-tone', tone)
    await expect(page.locator('.hud-reading')).toHaveText(reading)
    await expect.poll(() => page.locator(`[data-chapter="${id}"]`).evaluate(el => Number(getComputedStyle(el).getPropertyValue('--show')))).toBeGreaterThan(0.9)
  }
})

test('tapping the ground drops another steward into the stadium', async ({ page }) => {
  await openPage(page)
  await expect(story(page)).toHaveAttribute('data-drawn', 'true', { timeout: 20_000 })
  await page.getByRole('button', { name: 'Start the match day' }).click()
  await expect(story(page)).toHaveAttribute('data-now', 'crew')
  await page.waitForTimeout(1600)
  const box = (await page.locator('.story-stage').boundingBox())!
  await page.mouse.click(box.x + box.width * 0.68, box.y + box.height * 0.5)
  await expect(page.locator('.story-hint')).toHaveText('1 more on the crew. Keep going.')
})

test('the footage loads only when it comes near and credits its source', async ({ page }) => {
  await openPage(page)
  const video = page.locator('.footage video').first()
  expect(await video.evaluate(v => (v as HTMLVideoElement).currentSrc)).toBe('')
  await page.evaluate(() => window.scrollTo(0, document.querySelector<HTMLElement>('#footage')!.offsetTop))
  await expect(video).toHaveAttribute('src', /\/video\/empty-bowl\.mp4$/)
  await expect.poll(() => video.evaluate(v => (v as HTMLVideoElement).readyState), { timeout: 15_000 }).toBeGreaterThan(0)
  await expect(page.getByRole('heading', { name: /This isn’t a model/ })).toBeAttached()
  const credits = await page.request.get('/video/CREDITS.txt')
  expect(await credits.text()).toMatch(/CC BY 4\.0/)
})

test('crew passes hang from the rail, fling, and select by tap or keyboard', async ({ page }) => {
  await openPage(page)
  await page.evaluate(() => window.scrollTo(0, document.querySelector<HTMLElement>('#crews')!.offsetTop))
  const stageEl = page.locator('.lanyard-stage')
  await expect(stageEl).toHaveAttribute('data-live', '')
  await page.waitForTimeout(2500)
  for (const d of await page.locator('.lanyard-straps .strap').evaluateAll(paths => paths.map(p => p.getAttribute('d') ?? ''))) {
    expect(d).toMatch(/^M [\d.]+ 0\.0 /)
  }

  const brief = page.locator('.crew-brief h3')
  const concessions = page.getByRole('button', { name: 'Concessions pass' })
  await concessions.focus()
  await page.keyboard.press('Enter')
  await expect(concessions).toHaveAttribute('aria-pressed', 'true')
  await expect(brief).toHaveText('Food & beverage')

  const facilities = page.getByRole('button', { name: 'Facilities pass' })
  await page.waitForTimeout(1200)
  await facilities.click()
  await expect(facilities).toHaveAttribute('aria-pressed', 'true')
  await expect(brief).toHaveText('Facilities & changeover')

  const guest = page.getByRole('button', { name: 'Guest services pass' })
  await page.waitForTimeout(1200)
  const before = await guest.evaluate(el => el.style.transform)
  const box = (await guest.boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2 + 220, box.y + box.height / 2 - 60, { steps: 6 })
  await page.mouse.up()
  await expect.poll(() => guest.evaluate(el => el.style.transform)).not.toBe(before)
  await expect(guest).toHaveAttribute('aria-pressed', 'false')
})

test('tearing the ticket stub downloads the field guide, by drag or by keyboard', async ({ page, request }) => {
  await openPage(page, '/stadiums/#field-guide')
  const stub = page.getByRole('button', { name: 'Tear to download the field guide' })
  await stub.scrollIntoViewIfNeeded()
  const box = (await stub.boundingBox())!
  const x = box.x + box.width / 2, y = box.y + box.height / 2
  let download = page.waitForEvent('download')
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 90, y - 20, { steps: 4 })
  await page.mouse.move(x + 260, y - 70, { steps: 6 })
  await page.mouse.up()
  expect((await download).suggestedFilename()).toMatch(/\.pdf$/i)
  await expect(page.locator('.ticket-status')).toContainText('Your copy is downloading.')

  await page.getByRole('button', { name: 'Reset ticket' }).click()
  await expect(stub).toBeEnabled()
  download = page.waitForEvent('download')
  await stub.focus()
  await page.keyboard.press('Enter')
  expect(await (await download).failure()).toBeNull()

  const pdf = await request.get('/field-guide/stadium-field-guide.pdf')
  const bytes = await pdf.body()
  expect(bytes.subarray(0, 5).toString()).toBe('%PDF-')
  expect(bytes.toString('latin1').match(/\/Type\s*\/Page\b/g)).toHaveLength(2)
})

test('the shift slip distinguishes a late finish from paid time after a break', async ({ page }) => {
  await openPage(page, '/stadiums/#handback-title')
  const slip = page.locator('.shift-slip')
  await expect(slip.getByRole('heading', { name: '30 min past roster' })).toBeVisible()
  await expect(slip.getByRole('definition')).toHaveText(['14:00–22:00', '14:00–22:30', '30 min', '8 h 00'])
})

test('the page fits small phones, tablets and wide desktops', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openPage(page)
  for (const width of [320, 375, 390, 600, 720, 768, 900, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 840 })
    await page.evaluate(async () => {
      await document.fonts.ready
      await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
    })
    await expect.poll(() => page.evaluate(() => {
      const title = document.querySelector('.roar')!.getBoundingClientRect()
      const menu = document.querySelector('.mobile-nav summary')!.getBoundingClientRect()
      const header = document.querySelector('.masthead-inner')!.getBoundingClientRect()
      const passes = Array.from(document.querySelectorAll('.badge')).map(b => b.getBoundingClientRect().right)
      return Math.max(document.documentElement.scrollWidth - innerWidth, title.right - innerWidth, menu.right - header.right, ...passes.map(r => r - innerWidth))
    }), { message: `no page, headline or pass overflow at ${width}px` }).toBeLessThanOrEqual(1)
  }
})

test('the masthead index follows the reader in both directions', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openPage(page)
  const nav = page.getByRole('navigation', { name: 'Page sections', exact: true })
  const current = nav.locator('[aria-current="location"]')
  await expect(current).toHaveAttribute('href', '#match-day')
  for (const name of ['The crews', 'The real thing']) {
    const link = nav.getByRole('link', { name, exact: true })
    await link.click()
    await expect(link).toHaveAttribute('aria-current', 'location')
    await expect(current).toHaveCount(1)
  }
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await expect(current).toHaveCount(0)
  await page.locator('.masthead').getByRole('link', { name: 'Concourse, back to top' }).click()
  await expect(current).toHaveAttribute('href', '#match-day')
  await page.locator('.masthead').getByRole('link', { name: 'Field guide', exact: true }).click()
  await expect(page).toHaveURL(/\/field-guide\/index\.html$/)
})

test('mobile navigation opens, dismisses, and follows a section link', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await openPage(page, '/')
  const toggle = page.locator('.mobile-nav summary')
  await toggle.click()
  await expect(page.getByRole('navigation', { name: 'Mobile page sections' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(toggle).toBeFocused()
  await toggle.click()
  await page.getByRole('navigation', { name: 'Mobile page sections' }).getByText('The crews').click()
  await expect(page.locator('.mobile-nav')).not.toHaveAttribute('open')
  await expect(page.getByRole('heading', { name: 'Every post has a person.' })).toBeInViewport({ timeout: 6_000 })
  await toggle.click()
  await expect(page.getByRole('navigation', { name: 'Mobile page sections' }).getByRole('link', { name: 'The crews' })).toHaveAttribute('aria-current', 'location')
  await page.setViewportSize({ width: 1024, height: 768 })
  await expect(page.locator('.mobile-nav')).not.toHaveAttribute('open')
})

test('the whole story stays readable without JavaScript', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL })
  try {
    const page = await context.newPage()
    await page.goto('/stadiums/')
    await expect(page.locator('.intro')).toBeHidden()
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    for (const title of ['Every post filled before the gates open.', 'Breaks, without the gaps.', 'Every post has a person.']) {
      await page.getByRole('heading', { name: title }).scrollIntoViewIfNeeded()
      await expect(page.getByRole('heading', { name: title })).toBeVisible()
    }
    await page.getByRole('link', { name: 'Read online' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  } finally { await context.close() }
})

test('the composed page meets automated WCAG A/AA checks', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openPage(page)
  await page.evaluate(() => document.fonts.ready)
  const audit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  expect(audit.violations.map(v => ({ id: v.id, elements: v.nodes.map(n => n.target) }))).toEqual([])
})

test('without WebGL the rendered still carries the story and the intro still opens', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      return /webgl/.test(type) ? null : original.call(this, type as '2d', ...(rest as []))
    } as typeof original
  })
  await openPage(page)
  const poster = page.locator('.story-poster')
  await expect.poll(() => poster.evaluate(el => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
  await expect(poster).toBeVisible()
  await expect(story(page)).not.toHaveAttribute('data-drawn')
  await page.getByRole('button', { name: 'Start the match day' }).click()
  await expect(story(page)).toHaveAttribute('data-now', 'crew')
})

test('the mobile field guide retains entered values in its print layout', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/field-guide/index.html')
  await page.getByLabel('Fixture / event').fill('Evening fixture')
  await page.locator('#handover-notes').fill('South aisle sweep complete.')
  await expect(page.getByRole('button', { name: 'Print guide' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('.print-value').filter({ hasText: /^Evening fixture$/ })).toBeVisible()
  await expect(page.locator('.print-value.is-note')).toHaveText('South aisle sweep complete.')
  await expect(page.getByRole('navigation', { name: 'Field guide tools' })).toBeHidden()
})
