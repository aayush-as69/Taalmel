import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ executablePath: process.env.TAALMEL_CHROMIUM_PATH })
try {
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  await page.context().setOffline(true)
  page.on('pageerror', (e) => console.error(e))
  const url = pathToFileURL('portable/Taalmel.html').href
  for (const [name, w, path, step] of [
    ['wait', 320, 'transfers', 3],
    ['cycle', 390, 'transfers', 4],
    ['ledger', 1440, 'transfers', 8],
    ['inventory', 768, 'inventory', 2],
    ['reply', 390, 'delivery', 2],
    ['wal', 320, 'sqlite-wal', 2],
    ['challenge', 390, 'challenge'],
    ['projection', 768, 'teach'],
    ['ticket', 1440, 'ticket'],
  ]) {
    await page.setViewportSize({ width: w, height: 950 })
    await page.emulateMedia({ colorScheme: w === 390 ? 'dark' : 'light' })
    await page.goto(
      url +
        (path === 'teach'
          ? '?page=teach'
          : path === 'ticket'
            ? '?order=ABAB&mode=lock&step=2'
            : path === 'challenge'
              ? '?page=challenge/transfers/v1'
              : '?page=lab/' + path + '/v1&run=0&step=' + step),
    )
    await page.locator('h2').first().waitFor()
    if (name === 'projection') await page.getByText('अगला प्रश्न दिखाएँ').click()
    if (name === 'inventory') await page.locator('select').last().selectOption({ index: 4 })
    if (name === 'wal') await page.getByText('हिन्दी').click()
    await page.evaluate(() => document.fonts.ready)
    await page.screenshot({ path: 'docs/screenshots/full-' + name + '.png', fullPage: true })
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name)
    if (name === 'wait') {
      await page.getByText('Next →').click()
      await page.goto(url + '?page=labs')
      await page.getByText('Resume →').click()
      await page
        .getByText(/requests 101/)
        .first()
        .waitFor()
    }
    if (name === 'challenge') {
      for (const a of '110110101')
        await page.getByRole('button', { name: a === '1' ? 'हाँ' : 'नहीं', exact: true }).click()
      await page.getByText(/10\/10 · लक्ष्य पूरा हुआ/).waitFor()
    }
    console.log(name)
  }
} finally {
  await browser.close()
}
