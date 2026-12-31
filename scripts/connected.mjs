import AxeBuilder from '@axe-core/playwright'
import { chromium } from 'playwright'
import { randomUUID } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
assert(process.env.CLASS_DSN.endsWith('_test'))
const name = randomUUID(),
  password = randomUUID()
execFileSync(
  'python',
  [
    '-c',
    `from classroom.service import connect,generate_password_hash
import sys
with connect() as db:db.execute("insert into users values(%s,%s,true)",(sys.stdin.readline().strip(),generate_password_hash(sys.stdin.read().strip())))`,
  ],
  { input: name + '\n' + password },
)
const b = await chromium.launch({ executablePath: process.env.TAALMEL_CHROMIUM_PATH })
try {
  const page = async (user, op) => {
    const context = await b.newContext({ baseURL: 'http://127.0.0.1:5099' })
    const p = await context.newPage()
    p.on('pageerror', (e) => console.error(e.message))
    p.on('requestfailed', (r) => console.error(r.url(), r.failure()))
    await p.goto('/classroom')
    await p
      .getByLabel('name', { exact: true })
      .nth(op === 'login' ? 0 : 1)
      .fill(user)
    await p
      .getByLabel('password')
      .nth(op === 'login' ? 0 : 1)
      .fill(password)
    await click(p, op)
    return p
  }
  const click = (p, name) => p.getByRole('button', { name, exact: true }).click()
  const t = await page(name, 'login')
  await t.getByLabel('title').fill('Concurrency lab')
  await click(t, 'create')
  await click(t, 'invite')
  await t
    .locator('section > p')
    .filter({ hasText: /GMT|UTC/ })
    .waitFor()
  const code = (await t.locator('section > p').first().innerText()).split(' ')[0]
  const s = await page(randomUUID(), 'register')
  await s.getByLabel('invite').fill(code)
  await click(s, 'join')
  await s.getByText('Concurrency lab').waitFor()
  await t.getByLabel('Due locally').fill('2099-03-20T12:00')
  await click(t, 'Assign v1')
  await t.getByText('Submitted 0 / 1').waitFor()
  await s.reload()
  await click(s, 'No')
  await s.getByText(/Does A asking/).waitFor()
  await s.reload()
  await s.getByText(/Does A asking/).waitFor()
  for (const a of '10110101') await click(s, a === '1' ? 'Yes' : 'No')
  await click(s, 'Submit')
  await s.getByText(/Receipt #/).waitFor()
  await t.reload()
  await t.getByText('Submitted 1 / 1').waitFor()
  await t.evaluate(() => document.fonts.ready)
  await t.screenshot({
    path: 'docs/screenshots/full-classroom.png',
    fullPage: true,
    mask: [t.locator('section > p').first()],
  })
  const report = await new AxeBuilder({ page: t }).withTags(['wcag2a', 'wcag2aa']).analyze()
  assert.deepEqual(
    report.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
    [],
  )
  await t.getByText(/Review evidence/).click()
  await t.locator('.edge').waitFor()
  assert(!(await t.locator('body').innerText()).includes(name))
  await t.goto('/classroom')
  await t.getByLabel('Variation').selectOption('m7')
  await t.getByLabel('Default language').selectOption('hi')
  await t.getByLabel('Allow hints').check()
  await t.getByLabel('Release scores').selectOption('manual')
  await t.getByLabel('Due locally').fill('2099-03-20T12:00')
  await click(t, 'Assign v1')
  await t.getByText('Submitted 0 / 1').waitFor()
  const path = await t.locator('article h2 a').last().getAttribute('href')
  await s.goto(path)
  await s.getByText(/क्या A को अपना काम आगे बढ़ाने के लिए इंतज़ार करना पड़ रहा है/).waitFor()
  await click(s, 'Use hint')
  await s.getByText(/Trace each request/).waitFor()
  for (const a of '010110111') await click(s, a === '1' ? 'Yes' : 'No')
  await click(s, 'Submit')
  await s.getByText(/Awaiting release/).waitFor()
  await t.reload()
  await t.getByText(/Matched learners 1/).waitFor()
  await click(t, 'Release results')
  await t.getByRole('button', { name: 'Release results' }).waitFor({ state: 'detached' })
  await s.reload()
  await s.getByText(/10\/10 Mastered/).waitFor()
  const guest = await b.newPage({ viewport: { width: 320, height: 800 } })
  await guest.goto('http://127.0.0.1:5099/classroom')
  await click(guest, 'हिन्दी')
  await click(guest, 'साइन इन करें')
  await guest.getByText(/फ़ॉर्म की जानकारी/).waitFor()
  await click(guest, 'English')
  await guest.getByText(/Check the form fields/).waitFor()
  await click(guest, 'हिन्दी')
  await guest.getByLabel('यूज़रनेम', { exact: true }).first().fill(randomUUID())
  await guest.getByLabel('पासवर्ड', { exact: true }).first().fill(randomUUID())
  await click(guest, 'साइन इन करें')
  await guest
    .getByText('साइन इन नहीं हुआ। अपना यूज़रनेम और पासवर्ड जाँचकर फिर कोशिश करें।', { exact: true })
    .waitFor()
  assert(await guest.evaluate(() => document.documentElement.scrollWidth <= 320))
  console.log('Connected journey passed')
} finally {
  await b.close()
}
