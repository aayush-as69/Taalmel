import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport: { width: 320, height: 800 }, reducedMotion: 'reduce' })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.context().setOffline(true)
  const root = pathToFileURL('portable/Taalmel.html').href
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  const shot = async (name) => {
    await page.evaluate(() => document.fonts.ready)
    await page.screenshot({ path: 'docs/screenshots/full-' + name + '.png', fullPage: true })
    const width = await page.evaluate(() => document.documentElement.scrollWidth)
    assert(width <= 320, name + ' overflows at 320px')
    console.log(name, width)
  }
  await page.goto(root + '?page=simulation')
  for (const a of ['Send', 'Commit', 'Lose reply']) await click(a)
  const url = page.url()
  await click('Retry new ID')
  await page.getByText(/Durable stock 0/).waitFor()
  await click('Previous')
  await click('Retry original')
  await page
    .getByText(/Original receipt/)
    .first()
    .waitFor()
  await page.goto(url)
  await page.getByText(/Lose reply · Unknown/).waitFor()
  await shot('network')
  await page.goto(root + '?page=lab/inventory/v1&run=0&step=2&compare=17')
  await page.getByText(/No matching request/).waitFor()
  await click('हिन्दी')
  await shot('gap')
  await page.goto(root + '?order=ABAB&mode=lock&step=2')
  await page.locator('.timeline').waitFor()
  await shot('ticket-hi')
  await click('English')
  await page.getByRole('button', { name: 'Next', exact: true }).waitFor()
  assert.equal(new URL(page.url()).searchParams.get('step'), '2')
  await click('हिन्दी')
  await page.goto(root)
  await page.locator('.landing').waitFor()
  await shot('landing-hi')
  await page.goto(root + '?page=challenge/transfers/v1&case=m7')
  for (const a of '010110111') await click(a === '1' ? 'हाँ' : 'नहीं')
  await page.getByText(/10\/10 · लक्ष्य पूरा हुआ/).waitFor()
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
