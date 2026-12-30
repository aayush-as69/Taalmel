import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'

const views = {
  opening: ['AABB', 'plain', 0],
  normal: ['AABB', 'plain', 4],
  oversold: ['ABAB', 'plain', 4],
  waiting: ['ABAB', 'lock', 2],
  guarded: ['ABBA', 'guard', 4],
  release: ['ABBA', 'lock', 4],
}
async function load(page, state) {
  const [order, mode, step] = views[state]
  await page.goto(
    state === 'opening' ? '/' : `/lab/last-ticket/v1?order=${order}&mode=${mode}&step=${step}`,
  )
  await expect(page.getByRole('combobox')).toHaveValue(order)
  await expect(page.locator('.timeline [role=status]')).toContainText('Turn ' + step + ' of 4')
  await page.evaluate(() => document.fonts.ready)
}
async function capture(page, info, name) {
  const dir = process.env.UPDATE_SCREENSHOTS === '1' ? 'docs/screenshots' : info.outputDir
  await mkdir(dir, { recursive: true })
  await page.screenshot({ path: join(dir, name + '.png'), fullPage: true, animations: 'disabled' })
}
async function fit(page) {
  const problems = await page.evaluate(() => {
    const issues = []
    if (document.documentElement.scrollWidth > innerWidth) issues.push('page overflow')
    for (const el of document.querySelectorAll(
      'button,select,summary,.token,.event,th,td,pre,h1,.readings,.receipts,.transport',
    )) {
      const { width, height, left, right } = el.getBoundingClientRect()
      if (!width) continue
      if (
        matchMedia('(pointer:coarse)').matches &&
        el.matches('button,select,summary') &&
        (width < 43.9 || height < 43.9)
      )
        issues.push(['small touch target', el.className, el.textContent, width, height])
      if (left < -1 || right > innerWidth + 1 || el.scrollWidth > el.clientWidth + 2)
        issues.push([
          el.className,
          el.textContent.slice(0, 26),
          el.clientWidth,
          el.scrollWidth,
          left,
          right,
        ])
    }
    return issues
  })
  expect(problems).toEqual([])
}
function watch(page) {
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  return errors
}

for (const width of [320, 390, 768, 1440]) {
  test(
    'production render, responsive layout and reduced motion at ' + width + ' px',
    async ({ browser, baseURL }, info) => {
      const page = await browser.newPage({
        baseURL,
        viewport: { width, height: width < 700 ? 844 : 960 },
        hasTouch: width <= 768,
        reducedMotion: 'reduce',
        colorScheme: width === 768 ? 'dark' : 'light',
      })
      const errors = watch(page)
      const states =
        width === 320
          ? ['opening', 'oversold', 'release']
          : width === 768
            ? ['opening', 'release', 'guarded']
            : Object.keys(views)
      for (const state of states) {
        await load(page, state)
        await capture(page, info, state + '-' + width)
        await fit(page)
        await expect(page.locator('.lane-title')).toHaveCount(2)
        if (state === 'opening') {
          await page.locator('.swap').nth(1).click()
          expect(
            await page
              .locator('.sequence')
              .evaluate((node) => node.getAnimations({ subtree: true }).length),
          ).toBe(0)
          await expect(page.getByRole('combobox')).toHaveValue('ABAB')
        }
        if (state === 'release') {
          for (const summary of await page.locator('summary').all()) await summary.click()
          await page.getByRole('button', { name: 'Reveal path' }).click()
          await fit(page)
          if (width === 390 || width === 1440) await capture(page, info, 'explore-' + width)
        }
      }
      await page.getByRole('button', { name: 'Build an order' }).click()
      await fit(page)
      await page.keyboard.press('Escape')
      await page.getByRole('button', { name: 'Share replay' }).click()
      await fit(page)
      expect(errors).toEqual([])
      await page.close()
    },
  )
}

test('200% equivalent reflow in a 1440 by 1080 display', async ({ browser, baseURL }, info) => {
  const page = await browser.newPage({
    baseURL,
    viewport: { width: 720, height: 540 },
    deviceScaleFactor: 2,
  })
  await load(page, 'release')
  await page.locator('summary').first().click()
  await fit(page)
  await capture(page, info, 'zoom-200')
  await page.close()
})

for (const theme of ['light', 'dark']) {
  test('automated WCAG 2 A and AA checks in ' + theme + ' appearance', async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
    await page.setViewportSize({ width: theme === 'light' ? 1440 : 390, height: 950 })
    const check = async () => {
      const result = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      expect
        .soft(result.violations.map((v) => [v.id, v.nodes.map((n) => [n.target, n.failureSummary])]))
        .toEqual([])
    }
    await load(page, 'opening')
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
    await check()
    await page.getByRole('button', { name: 'Build an order' }).click()
    await check()
    await page.keyboard.press('Escape')
    await load(page, 'oversold')
    for (const summary of await page.locator('summary').all()) await summary.click()
    await page.getByRole('button', { name: 'Reveal path' }).click()
    await check()
    await page.getByRole('button', { name: 'Row lock', exact: true }).click()
    await check()
    await page
      .getByRole('button', { name: 'Use ' + (theme === 'dark' ? 'light' : 'dark') + ' theme' })
      .click()
    await expect(page.locator('html')).not.toHaveAttribute('data-theme', theme)
  })
}
