import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { getRun, parseRecording, importReplay, selectFrame } from '../../src/engine/index.js'

const visit = (page, order = 'AABB', mode = 'plain', step = 0) =>
  page.goto(`/lab/last-ticket/v1?order=${order}&mode=${mode}&step=${step}`)
const button = (page, name) => page.getByRole('button', { name, exact: true })
const click = (page, name) => button(page, name).click()
const status = (page) => page.locator('.timeline [role=status]')
const combo = (page) => page.getByRole('combobox')
const ledger = async (page, stock, receipts) => {
  await expect(page.getByTestId('stock')).toHaveText(String(stock))
  await expect(page.getByTestId('bookings')).toHaveText(String(receipts.length))
  await expect(page.getByTestId('receipt')).toHaveCount(receipts.length)
  for (const id of receipts)
    await expect(page.getByTestId('receipt').filter({ hasText: 'Buyer ' + id })).toHaveCount(1)
}

test('normal checkout, one swap, oversale and repairs on a touch phone', async ({
  browser,
  baseURL,
}) => {
  const page = await browser.newPage({
    baseURL,
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })
  const tap = (name) => button(page, name).tap()
  await page.goto('/')
  await click(page, 'Play the race')
  await expect(combo(page)).toHaveValue('AABB')
  await ledger(page, 1, '')
  await expect(page.locator('.pending')).toHaveCount(4)
  await expect(page.locator('.explore')).toHaveCount(0)
  await tap('One')
  await expect(button(page, 'One')).toHaveAttribute('aria-pressed', 'true')
  await tap('Play my prediction')
  await expect(page.locator('.play')).toBeFocused()
  await expect(page.locator('.answer')).toContainText('Correct.', { timeout: 9000 })
  await ledger(page, 0, 'A')
  await page.locator('.prediction .link').tap()
  await expect(combo(page)).toHaveValue('ABAB')
  await expect(status(page)).toContainText('Turn 1 of 4')
  await ledger(page, 1, '')
  await tap('Play changed order')
  await expect(page.locator('.prediction h2')).toHaveText('One ticket. Two confirmed bookings.', {
    timeout: 7500,
  })
  await ledger(page, 0, 'AB')
  await expect(page.locator('.answer')).toHaveCount(0)
  await tap('Try a row lock')
  await ledger(page, 0, 'A')
  await tap('First difference at turn 2')
  await expect(page.locator('.prediction')).toContainText('B is waiting for A to finish')
  await ledger(page, 1, '')
  await tap('Next')
  await expect(page.locator('.trace .now .event')).toHaveText(['Booked', 'Read 0 on resume'])
  await ledger(page, 0, 'A')
  await tap('Guarded write')
  await expect(page.locator('.delta')).toContainText('observations so far match')
  await tap('Next')
  await expect(page.locator('.delta')).toContainText('First difference at turn 4')
  await expect(page.locator('.trace .guard_miss')).toHaveText('No row changed')
  await ledger(page, 0, 'A')
  await tap('Start over')
  await expect(combo(page)).toHaveValue('AABB')
  await expect(button(page, 'Plain read')).toHaveAttribute('aria-pressed', 'true')
  await ledger(page, 1, '')
  await page.close()
})

test('keyboard only, skip link, disabled reasoning, swap, skip prediction and playback', async ({
  page,
}) => {
  await visit(page)
  await expect(combo(page)).toBeVisible()
  const tab = async (control) => {
    for (let i = 0; i < 30; i++) {
      await page.keyboard.press('Tab')
      if (await control.evaluate((el) => el === document.activeElement)) return
    }
    await expect(control).toBeFocused()
  }
  await tab(page.getByText('Skip to player'))
  await page.keyboard.press('Enter')
  await tab(button(page, 'Swap steps 1 and 2'))
  await expect(button(page, 'Swap steps 1 and 2')).toHaveAttribute(
    'aria-description',
    /check before finishing/,
  )
  await page.keyboard.press('Enter')
  await expect(combo(page)).toHaveValue('AABB')
  const middle = button(page, 'Swap steps 2 and 3')
  await tab(middle)
  await expect(middle).toHaveCSS('outline-style', 'solid')
  await page.keyboard.press('Space')
  await expect(middle).toBeFocused()
  await expect(combo(page)).toHaveValue('ABAB')
  await tab(button(page, 'Play without guessing'))
  await page.keyboard.press('Enter')
  await expect(page.locator('.play')).toBeFocused()
  await page.keyboard.press('Space')
  await expect(page.locator('.play')).toHaveAccessibleName('Play')
  await tab(button(page, 'Run to end'))
  await page.keyboard.press('Enter')
  await expect(button(page, 'Run to end')).toBeFocused()
  await ledger(page, 0, 'AB')
})

test('manual builder cancels cleanly, requires two of each, and commits with only the common prefix', async ({
  page,
}) => {
  await visit(page, 'ABBA', 'lock', 3)
  const pick = (id) =>
    page.getByRole('dialog').getByRole('button', { name: new RegExp('Buyer ' + id + '$') })
  await click(page, 'Build an order')
  await pick('B').click()
  await click(page, 'Cancel')
  await expect(status(page)).toContainText('Turn 3 of 4')
  await expect(page.locator('.trace .queued')).toBeVisible()
  await expect(button(page, 'Build an order')).toBeFocused()
  await click(page, 'Build an order')
  await pick('A').click()
  await pick('A').click()
  await expect(pick('A')).toBeDisabled()
  await expect(button(page, 'Use order')).toBeDisabled()
  await click(page, 'Undo')
  await expect(pick('A')).toBeEnabled()
  await click(page, 'Clear')
  await expect(button(page, 'Undo')).toBeDisabled()
  for (const id of 'ABAB') await pick(id).click()
  await click(page, 'Use order')
  await expect(status(page)).toContainText('Row lock ABAB. Turn 2 of 4')
  await expect(page.locator('.trace .queued')).toHaveCount(0)
  await ledger(page, 1, '')
  await click(page, 'Run to end')
  await click(page, 'Back')
  await click(page, 'Swap steps 1 and 2')
  await expect(status(page)).toContainText('BAAB. Turn 0 of 4')
  await ledger(page, 1, '')
  await expect(page.locator('.trace .event')).toHaveCount(0)
  await expect(page.getByRole('option')).toHaveCount(6)
  await combo(page).selectOption('BBAA')
  await click(page, 'Run to end')
  await ledger(page, 0, 'B')
  await expect(page.locator('.delta')).toContainText('identical events')
})

test('the ABBA request queue, release order, cached values and guarded miss are inspectable', async ({
  page,
}) => {
  await visit(page, 'ABBA', 'lock', 2)
  await page.locator('summary').first().click()
  await expect(page.locator('.insight code')).toContainText('FOR UPDATE')
  await expect(page.locator('.insight')).toContainText('A holds the row lock')
  await click(page, 'Next')
  await expect(page.locator('.insight')).toContainText('no new SQL')
  await expect(page.locator('.readings')).toContainText('Queued')
  await ledger(page, 1, '')
  await click(page, 'Next')
  await ledger(page, 0, 'A')
  await expect(page.locator('.insight')).toHaveCount(3)
  await expect(page.locator('.event-log li').last()).toHaveText(/A committed.*B resumed.*B saw zero/)
  await expect(page.locator('.trace .now .event')).toHaveText(['Booked', 'Read 0 on resume', 'Sold out'])
  await click(page, 'Guarded write')
  await expect(page.locator('.insight code')).toContainText('RETURNING remaining')
  await expect(page.locator('.insight')).toContainText('returned no row')
  await ledger(page, 0, 'B')
  await click(page, 'Go to turn 3 B finish')
  await expect(page.locator('.insight')).toContainText('returned count of 0')
  await expect(page.locator('.event-log li')).toHaveCount(3)
  await click(page, 'Plain read')
  await click(page, 'Run to end')
  await expect(page.locator('.insight code')).toContainText('SET remaining = %s')
  await expect(page.locator('.insight')).toContainText('cached value 1')
  await ledger(page, 0, 'AB')
})

test('rapid controls, pause, resume, strategy changes and browser history invalidate timers', async ({
  page,
}) => {
  await page.clock.install()
  await visit(page, 'ABAB')
  await expect(combo(page)).toBeVisible()
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 1000))
  const play = page.locator('.play')
  const length = () => page.evaluate(() => history.length)
  const start = await length()
  await play.evaluate((el) => {
    for (let n = 0; n < 7; n++) el.click()
  })
  await expect(play).toHaveAccessibleName('Pause')
  await page.clock.runFor(1200)
  await expect(status(page)).toContainText('Turn 1 of 4')
  await play.click()
  await page.clock.runFor(3000)
  await expect(status(page)).toContainText('Turn 1 of 4')
  await play.click()
  await page.clock.runFor(1200)
  await expect(status(page)).toContainText('Turn 2 of 4')
  expect(await length()).toBe(start)
  await click(page, 'Row lock')
  await page.clock.runFor(5000)
  await expect(status(page)).toContainText('Turn 2 of 4')
  await expect(page.locator('.trace .wait')).toBeVisible()
  await play.click()
  await page.goBack()
  await page.clock.runFor(5000)
  await expect(status(page)).toContainText('Plain read ABAB. Turn 2 of 4')
  await page.goForward()
  await expect(status(page)).toContainText('Row lock ABAB. Turn 2 of 4')
  await page.reload()
  await expect(status(page)).toContainText('Row lock ABAB. Turn 2 of 4')
  await click(page, 'Run to end')
  await click(page, 'Replay')
  await ledger(page, 1, '')
  await click(page, 'Swap steps 2 and 3')
  await page.clock.runFor(5000)
  await expect(status(page)).toContainText('AABB. Turn 0 of 4')
})

test('graph hints and apply, completed search, matrix and transfer exercise', async ({ page }) => {
  await visit(page, 'AABB', 'plain', 4)
  await page.getByText('Find the smallest change').click()
  await expect(page.locator('.graph button')).toHaveCount(6)
  await expect(page.locator('.graph line')).toHaveCount(6)
  await click(page, 'Hint')
  await expect(page.locator('.search-result')).toContainText('turns 2 and 3')
  await click(page, 'Reveal path')
  await expect(page.locator('.search-result')).toContainText('AABB → ABAB')
  await expect(page.locator('.graph line.lit')).toHaveCount(1)
  await click(page, 'Apply')
  await expect(status(page)).toContainText('ABAB. Turn 1 of 4')
  await click(page, 'Run to end')
  await click(page, 'Hint')
  await expect(page.locator('.search-result')).toContainText('already oversells')
  await click(page, 'Row lock')
  await click(page, 'Reveal path')
  await expect(page.locator('.search-result')).toContainText('All six tested orders passed.')
  await expect(page.locator('.search-result')).toContainText('6 of 6')
  await page.getByText('Compare all six orders').click()
  await expect(page.locator('.matrix button')).toHaveCount(18)
  await expect(page.locator('.matrix button.over')).toHaveCount(4)
  await click(page, 'ABBA, Guarded write, 1 · B')
  await expect(status(page)).toContainText('Guarded write ABBA. Turn 4 of 4')
  await ledger(page, 0, 'B')
  await page.getByText('Who gets the ticket in ABBA under each fix?').click()
  await expect(button(page, 'Check predictions')).toBeDisabled()
  await page.getByRole('group', { name: 'Row lock', exact: true }).getByText('Buyer A').click()
  await page.getByRole('group', { name: 'Guarded write', exact: true }).getByText('Buyer B').click()
  await click(page, 'Check predictions')
  await expect(page.locator('.solutions strong')).toHaveText([
    'Row lock · Correct',
    'Guarded write · Correct',
  ])
  await click(page, 'See A book on turn 4')
  await ledger(page, 0, 'A')
  await click(page, 'See B book on turn 3')
  await expect(status(page)).toContainText('Guarded write ABBA. Turn 3 of 4')
  await ledger(page, 0, 'B')
})

test('unavailable versions and malformed or repeated fields recover visibly', async ({ page }) => {
  for (const [path, reason] of [
    ['/lab/last-ticket/v9?step=4', 'version is unavailable'],
    ['/?mode=lock&mode=guard', 'repeated'],
    ['/?step=4.1', 'Invalid'],
    ['/?order=BBBA', 'Invalid'],
  ]) {
    await page.goto(path)
    await expect(page.getByRole('alert')).toContainText(reason)
    await expect(status(page)).toContainText('Plain read AABB. Turn 0 of 4')
    await click(page, 'Open supported lesson')
    await expect(page.getByRole('alert')).toHaveCount(0)
    await expect(page).toHaveURL(/v1\?order=AABB&mode=plain&step=0$/)
  }
})

test('missing or corrupted data has no fabricated outcomes and retry reloads the requested frame', async ({
  page,
}) => {
  const url = '**/traces/last-ticket-v1.json'
  for (const response of [
    { status: 503 },
    { status: 200, body: '{"runs":[]}' },
    { status: 200, body: '{' },
  ]) {
    await page.route(url, (route) => route.fulfill(response))
    await visit(page, 'ABAB', 'plain', 4)
    await expect(page.getByRole('alert')).toContainText('Recording unavailable')
    await expect(page.locator('.timeline')).toHaveCount(0)
    await expect(page.getByTestId('receipt')).toHaveCount(0)
    await page.unroute(url)
    await click(page, 'Retry')
    await ledger(page, 0, 'AB')
  }
})

test('a precise link opens in a new context, denied clipboard selects text, and the downloaded run round-trips', async ({
  page,
  browser,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async () => {
          throw Error('Denied')
        },
      },
    }),
  )
  await visit(page, 'ABAB', 'lock', 2)
  await click(page, 'Share replay')
  await click(page, 'Copy replay link')
  const field = page.getByLabel('Replay link', { exact: true })
  await expect(page.getByRole('dialog')).toContainText('copy it manually')
  const link = await field.inputValue()
  expect(link).toMatch(/\/lab\/last-ticket\/v1\?order=ABAB&mode=lock&step=2$/)
  expect(await field.evaluate((el) => el.value.substring(el.selectionStart, el.selectionEnd))).toBe(link)
  const fresh = await browser.newPage()
  await fresh.goto(link)
  await expect(status(fresh)).toContainText('B is waiting for A to finish')
  await expect(fresh.locator('.play')).toHaveAccessibleName('Play')
  await ledger(fresh, 1, '')
  await fresh.close()
  const download = page.waitForEvent('download')
  await click(page, 'Download JSON')
  const file = await download
  expect(file.suggestedFilename()).toBe('taalmel-last-ticket-v1-ABAB-lock-step2.json')
  const data = JSON.parse(await readFile(await file.path(), 'utf8'))
  const db = parseRecording(await readFile('public/traces/last-ticket-v1.json', 'utf8'))
  const selected = importReplay(db, data)
  expect(data.run.frames).toHaveLength(4)
  expect(selected).toEqual({ mode: 'lock', order: 'ABAB', step: 2 })
  expect(selectFrame(getRun(db, selected.mode, selected.order), selected.step).buyers.B.waitingFor).toBe(
    'A',
  )
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('copied URLs exclude predictions and other private state', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/')
  await click(page, 'Play the race')
  await click(page, 'Two')
  await click(page, 'Share replay')
  await click(page, 'Copy replay link')
  await expect(page.getByRole('dialog')).toContainText('Copied')
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    new URL('/lab/last-ticket/v1?order=AABB&mode=plain&step=0', page.url()).href,
  )
})

test('standalone HTML works without HTTP access, including offline navigation and sharing', async ({
  page,
  context,
}) => {
  const remote = []
  page.on('request', (req) => {
    if (req.url().startsWith('http')) remote.push(req.url())
  })
  await context.setOffline(true)
  const url = pathToFileURL('portable/Taalmel.html').href
  await page.goto(url + '?order=ABBA&mode=lock&step=3')
  await expect(page.locator('.trace .queued')).toBeVisible()
  await click(page, 'Guarded write')
  await click(page, 'Next')
  await ledger(page, 0, 'B')
  await click(page, 'Share replay')
  await expect(page.getByLabel('Replay link', { exact: true })).toHaveValue(
    '/lab/last-ticket/v1?order=ABBA&mode=guard&step=4',
  )
  expect(remote).toEqual([])
})

test('every one of the 90 browser frames shows only the recorded prefix', async ({ page }) => {
  test.setTimeout(90000)
  const db = parseRecording(await readFile('public/traces/last-ticket-v1.json', 'utf8'))
  await page.setViewportSize({ width: 320, height: 740 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const run of db.runs) {
    await visit(page, run.order, run.strategy, 0)
    await expect(combo(page)).toHaveValue(run.order)
    for (let step = 0; step <= 4; step++) {
      if (step) await click(page, 'Next')
      const current = step ? run.frames[step - 1] : { remaining: 1, confirmed: [] }
      const results = await page.evaluate(() => ({
        stock: Number(document.querySelector('[data-testid=stock]').textContent),
        booked: Number(document.querySelector('[data-testid=bookings]').textContent),
        receipts: [...document.querySelectorAll('.stub')].map((el) =>
          el.classList.contains('A') ? 'A' : 'B',
        ),
        effects: [...document.querySelectorAll('.trace tbody tr')].map(
          (row) => row.querySelectorAll('.event').length,
        ),
        past: document.querySelectorAll('.trace tr.past').length,
        overflow: document.documentElement.scrollWidth > innerWidth,
      }))
      expect(results, run.strategy + ' ' + run.order + ' step ' + step).toEqual({
        stock: current.remaining,
        booked: current.confirmed.length,
        receipts: current.confirmed,
        effects: run.frames.map((frame, i) => (i < step ? frame.events.length : 0)),
        past: step,
        overflow: false,
      })
    }
  }
})
