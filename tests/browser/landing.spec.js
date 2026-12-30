import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { parseRecording } from '../../src/engine/index.js'

const button = (page, name) => page.getByRole('button', { name, exact: true })
const menuLink = (page, name) => page.getByRole('navigation').getByRole('link', { name })
const status = (page) => page.locator('.timeline [role=status]')
const select = (page) => page.getByRole('combobox', { name: 'Request order' })
const home = async (page, url = '/') => {
  await page.goto(url)
  await expect(button(page, 'Play the race')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

test('walkthrough toggles the middle requests and keeps the order through compare, lab and back', async ({
  page,
}) => {
  await home(page)
  await expect(menuLink(page, 'GitHub')).toHaveAttribute(
    'href',
    'https://github.com/aayush-as69/Taalmel',
  )
  await menuLink(page, 'How it works').click()
  await expect(menuLink(page, 'How it works')).toHaveAttribute('aria-current', 'location')
  await expect(page.locator('.walk-step')).toHaveText(['AChecks', 'AFinishes', 'BChecks', 'BFinishes'])
  const slips = page.locator('.demo-result .receipt-slip')
  await expect(slips).toHaveCount(1)
  await button(page, 'Swap steps 2 and 3').press('Space')
  await expect(button(page, 'Swap back to AABB')).toBeFocused()
  await expect(page.locator('.walk-step')).toHaveText(['AChecks', 'BChecks', 'AFinishes', 'BFinishes'])
  await expect(slips).toHaveCount(2)
  await button(page, 'Swap back to AABB').click()
  await expect(slips).toHaveCount(1)
  await button(page, 'Try the swap').click()
  await page.getByRole('link', { name: 'Compare fixes' }).click()
  await expect(select(page)).toHaveValue('ABAB')
  await expect(menuLink(page, 'Experiment')).toHaveAttribute('aria-current', 'location')
  await button(page, 'Open in lab').click()
  await expect(status(page)).toContainText('Plain read ABAB. Turn 0')
  await page.goBack()
  await expect(select(page)).toHaveValue('ABAB')
  await expect(slips).toHaveCount(2)
  await page.goForward()
  await expect(status(page)).toContainText('Plain read ABAB. Turn 0')
  await page.getByRole('link', { name: /Taalmel.*home/ }).click()
  await expect(button(page, 'Play the race')).toBeVisible()
})

test('every card and receipt follows the recording for all six orders', async ({ page }) => {
  const { runs } = parseRecording(await readFile('public/traces/last-ticket-v1.json', 'utf8'))
  await home(page, '/#experiment')
  await expect(select(page)).toHaveValue('ABBA')
  await expect(menuLink(page, 'Experiment')).toHaveAttribute('aria-current', 'location')
  await expect(page.locator('.verdict')).toHaveCount(3)
  await expect(select(page).locator('option')).toHaveCount(6)
  for (const order of new Set(runs.map((r) => r.order))) {
    await select(page).selectOption(order)
    for (const { strategy, frames } of runs.filter((r) => r.order === order)) {
      const result = frames.at(-1).confirmed
      const card = page.locator('.comparison').filter({ has: page.locator('.art-' + strategy) })
      await expect(card.locator('.receipt-slip .buyer')).toHaveText(result)
      await expect(card.locator('.verdict')).toContainText(
        result.length === 2 ? 'Both get a ticket' : 'Buyer ' + result[0] + ' wins',
      )
    }
  }
  await select(page).selectOption('BAAB')
  await page.locator('.comparison').nth(1).click()
  await expect(status(page)).toContainText('Row lock BAAB. Turn 4')
  await expect(page.getByTestId('receipt')).toContainText('Buyer B')
})

test('compact navigation, theme, SQL statements, focus restore and guarded result on mobile', async ({
  browser,
  baseURL,
}) => {
  const page = await browser.newPage({
    baseURL,
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    colorScheme: 'light',
  })
  await home(page)
  await button(page, 'Open menu').tap()
  await page.keyboard.press('Escape')
  await expect(button(page, 'Open menu')).toBeFocused()
  await button(page, 'Use dark theme').tap()
  await button(page, 'Open menu').tap()
  await menuLink(page, 'Experiment').tap()
  await expect(page.getByRole('navigation')).toBeHidden()
  await button(page, 'View SQL').tap()
  const modal = page.getByRole('dialog')
  await expect(modal).toContainText('SET remaining = %s')
  await button(modal, 'Row lock').tap()
  await expect(modal).toContainText('FOR UPDATE')
  await page.keyboard.press('Escape')
  await expect(button(page, 'View SQL')).toBeFocused()
  await button(page, 'View SQL').tap()
  await button(modal, 'Guarded write').tap()
  await expect(modal).toContainText('AND remaining > 0 RETURNING remaining')
  await button(modal, 'Open in lab').tap()
  await expect(status(page)).toContainText('Guarded write ABBA. Turn 4')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(page.getByTestId('receipt')).toContainText('Buyer B')
  await page.close()
})

test('guided replays play the selected order and leave a normal shareable URL', async ({ page }) => {
  await home(page)
  await button(page, 'Watch replay').click()
  await expect(page.locator('.play')).toHaveAccessibleName('Pause')
  await expect(page.getByTestId('receipt')).toHaveCount(2, { timeout: 12000 })
  await expect(page).toHaveURL(/v1\?order=ABAB&mode=plain&step=4$/)
  await page.goBack()
  await button(page, 'Replay turns').click()
  await expect(status(page)).toContainText('Plain read AABB')
  await expect(status(page)).toContainText('Turn 4 of 4', { timeout: 12000 })
  await expect(page.getByTestId('receipt')).toHaveCount(1)
})

test('standalone home, images, swap, lab and back work offline', async ({ page, context }) => {
  const requests = []
  page.on('request', (r) => {
    if (r.url().startsWith('http')) requests.push(r.url())
  })
  await context.setOffline(true)
  await home(page, pathToFileURL('portable/Taalmel.html').href)
  for (const selector of ['.ticket-print', '.security-icon']) {
    const width = await page
      .locator(selector)
      .first()
      .evaluate(async (el) => {
        const image = new Image()
        image.src = getComputedStyle(el).backgroundImage.slice(5, -2)
        await image.decode()
        return image.naturalWidth
      })
    expect(width).toBeGreaterThan(400)
  }
  await button(page, 'Swap steps 2 and 3').click()
  await page.getByRole('link', { name: 'Compare fixes' }).click()
  await button(page, 'Open in lab').click()
  await expect(status(page)).toContainText('Plain read ABAB')
  await page.goBack()
  await expect(select(page)).toHaveValue('ABAB')
  expect(requests).toEqual([])
})

for (const [theme, width] of [
  ['light', 1440],
  ['dark', 390],
]) {
  test('landing accessibility and reflow in ' + theme + ' theme', async ({ page }) => {
    test.setTimeout(60000)
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
    await page.setViewportSize({ width, height: 900 })
    await home(page)
    const scan = async () => {
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      expect
        .soft(violations.map((v) => [v.id, v.nodes.map((n) => [n.target, n.failureSummary])]))
        .toEqual([])
    }
    await scan()
    await button(page, 'Swap steps 2 and 3').click()
    await expect(
      page.locator('.walk-order').evaluate((node) => node.getAnimations({ subtree: true }).length),
    ).resolves.toBe(0)
    await button(page, 'View SQL').click()
    await scan()
    await page.keyboard.press('Escape')
    for (const w of [320, 360, 390, 540, 768, 801, 900, 1024, 1280, 1440, 1920]) {
      await page.setViewportSize({ width: w, height: 850 })
      const issues = await page.evaluate(() => {
        const bad = []
        if (document.documentElement.scrollWidth > innerWidth) bad.push('page')
        for (const el of document.querySelectorAll(
          'h1,h2,h3,.walk-step,button,.home-header a,.home-actions a,select,.verdict,.receipt-paper strong',
        )) {
          const { width, left, right } = el.getBoundingClientRect()
          if (!width) continue
          if (left < -1 || right > innerWidth + 1 || el.scrollWidth > el.clientWidth + 2)
            bad.push(el.textContent)
        }
        return bad
      })
      expect.soft(issues, 'Overflow at ' + w).toEqual([])
    }
  })
}
