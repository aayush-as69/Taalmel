import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
test('Recordings, fault branch, offline-compatible exports and neutral challenges', async ({ page }) => {
  test.setTimeout(120000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.setViewportSize({ width: 320, height: 820 })
  await page.goto('/lab/transfers/v1?run=0&step=3')
  await expect(page.locator('.edge')).toHaveCount(1)
  await page.getByRole('button', { name: /Next/ }).focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('.edge')).toHaveCount(2)
  await page.getByText('Replay file').click()
  const downloaded = page.waitForEvent('download')
  await page.getByText('Download Recorded replay').click()
  const file = await (await downloaded).path()
  await page.getByText('Run to end').click()
  await expect(page.locator('.accounts')).toContainText('₹900')
  await page.locator('input[type=file]').setInputFiles(file)
  await expect(page.locator('.edge')).toHaveCount(2)
  await page.goto('/lab/delivery/v1?run=0&step=2')
  await page.getByText('Retry R17').click()
  await page.getByText('Run to end').click()
  await expect(page.locator('.balances')).toContainText('Stock 1')
  await page.goto('/lab/inventory/v1?run=0&step=2')
  await page.locator('select').last().selectOption({ index: 4 })
  await expect(page.locator('.boards h2')).toHaveText(['B reads [5]', 'B reads [9]'])
  await page.goto('/challenge/transfers/v1')
  await expect(page.locator('main')).not.toContainText('Correct')
  await page.getByRole('button', { name: 'Yes' }).click()
  await page.getByText('हिन्दी').click()
  await expect(page.locator('main')).toContainText('1/9')
  await page.goto('/lab/transfers/v1?step=3&step=4')
  await expect(page.locator('main')).toContainText('यह रीप्ले नहीं खुला।')
  await page.getByText('English').click()
  await expect(page.locator('main')).toContainText('Invalid replay')
  expect(errors).toEqual([])
})
test('New labs · WCAG A and AA checkpoints', async ({ page }) => {
  test.setTimeout(120000)
  for (const path of [
    'labs',
    'lab/transfers/v1?step=3',
    'lab/transfers/v1?step=4',
    'lab/transfers/v1?run=4&step=4',
    'challenge/inventory/v1',
    'teach',
  ]) {
    await page.goto('/' + path)
    await page.locator('main').waitFor()
    const report = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
    expect.soft(report.violations.map((v) => [path, v.id, v.nodes.map((n) => n.target)])).toEqual([])
  }
})
test('Instructor key stays out of the printable student sheet', async ({ page }) => {
  await page.goto('/teach')
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('.printOnly li')).toHaveCount(9)
  await expect(page.locator('.answerKey')).toHaveCount(0)
  await page.emulateMedia({ media: 'screen' })
  await page.getByText('Instructor answer key').click()
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('.answerKey')).toBeVisible()
  await expect(page.locator('.answerKey li')).toHaveCount(9)
  await expect(page.locator('.printOnly')).toHaveCount(0)
})

test('Public Hindi practice keeps the new case and matching hint without signing in', async ({
  page,
}) => {
  test.setTimeout(90000)
  const api = []
  page.on('request', (r) => {
    if (new URL(r.url()).pathname.startsWith('/api/')) api.push(r.url())
  })
  await page.setViewportSize({ width: 320, height: 820 })
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  await page.goto('/challenge/inventory/v1?case=m7')
  await click('हिन्दी')
  const quiz = page.locator('main section')
  await expect(quiz.locator('h2')).toContainText('गोदाम')
  await click('संकेत')
  await click('संकेत')
  await expect(quiz.getByRole('status')).toContainText('दोनों कर्मचारियों')
  await expect(quiz.getByRole('status')).not.toContainText('रोलबैक')
  for (const bit of '10101010') await click(bit === '1' ? 'हाँ' : 'नहीं')
  await page.reload()
  await expect(quiz).toContainText('P1')
  await expect(quiz).not.toContainText('गोदाम')
  await click('English')
  await expect(quiz).toContainText('P1 falls from 5 to 3')
  await click('हिन्दी')
  await click('हाँ')
  await expect(quiz).toContainText('10/10 · लक्ष्य पूरा हुआ')
  await page.goto('/lab/transfers/v1?run=0&step=3')
  await expect(page.locator('.edge')).toContainText('खाता 202 अभी B ने लॉक कर रखा है')
  await expect(page.locator('.edge')).toContainText('A को इंतज़ार है')
  await page.goto('/lab/last-ticket/v1?order=ABBA&mode=lock&step=3')
  await expect(page.locator('.timeline [role=status]')).toContainText('कतार')
  await expect(page.locator('.timeline')).not.toContainText(/अनुरोध (check|finish)/)
  await page.evaluate(() => document.fonts.ready)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  expect(api).toEqual([])
})
