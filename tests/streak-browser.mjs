import assert from 'node:assert/strict'
import { openBrowser } from './browser-runtime.mjs'
import { enterApp, finishVisit } from './onboarding-helper.mjs'

const { browser, entry, close } = await openBrowser()
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  const day = date => new Date(date + 'T12:00:00')
  await page.clock.install({ time: day('2027-01-04') })
  await page.goto(entry)
  await enterApp(page, { name: 'Asha', days: 2, minutes: 45 })
  const card = page.getByRole('region', { name: 'Training streak' })
  await card.getByText('0 of 2 workouts this week').waitFor()

  async function workout() {
    await page.getByRole('button', { name: /^(Start my visit|Start short visit)$/ }).click()
    await finishVisit(page)
  }
  async function jump(date) {
    await page.clock.setSystemTime(day(date))
    await page.reload()
  }

  await workout()
  await card.getByText('1 of 2 workouts this week').waitFor()
  await jump('2027-01-06')
  await workout()
  await card.getByText('Target met').waitFor()
  await card.getByRole('heading', { name: '1 week' }).waitFor()
  await card.scrollIntoViewIfNeeded()
  await page.screenshot({ animations: 'disabled', path: 'test-output/streak-week.png' })

  await jump('2027-01-11')
  await card.getByRole('button', { name: 'How streaks work' }).click()
  await page.getByRole('button', { name: 'Use a rest week' }).click()
  await card.getByText('Rest week active.', { exact: false }).waitFor()
  await page.reload()
  await card.getByText('Rest week active.', { exact: false }).waitFor()
  await jump('2027-01-18')
  await card.getByRole('heading', { name: '1 week' }).waitFor()
  await card.getByRole('button', { name: 'How streaks work' }).click()
  assert.equal(await page.getByRole('button', { name: 'Use a rest week' }).count(), 0)
  await page.getByRole('button', { name: 'Got it' }).click()
  await workout()
  await jump('2027-01-20')
  await workout()
  await card.getByRole('heading', { name: '2 weeks' }).waitFor()
  await jump('2027-02-01')
  await card.getByRole('heading', { name: '0 weeks' }).waitFor()
  await card.getByText('2 weeks', { exact: true }).waitFor()
  assert.equal(await page.locator('.history-row').count(), 3)

  const returning = await browser.newPage()
  await returning.addInitScript(() => {
    localStorage.setItem('first-four-v1', JSON.stringify({
      id: 'b1c222bc-0c36-4ada-8596-8ad554c9af75',
      profile: { name: 'Old buddy', equipment: ['body'], goal: 'routine', minutes: 20, day: '2027-01-02' },
      visits: [], meals: [], skippedDay: null, pair: null,
    }))
  })
  await returning.goto(entry)
  await returning.getByRole('button', { name: 'Plan settings' }).click()
  assert(await returning.getByRole('dialog').getByLabel('20 min', { exact: true }).isChecked())
  console.log('Passed weekly streak, protected rest, recovery after a missed week, personal best, and migration of a prior profile.')
} finally {
  await close()
}

