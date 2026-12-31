import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { openBrowser } from './browser-runtime.mjs'
import { preparePlan } from './onboarding-helper.mjs'

const { browser, entry, close } = await openBrowser()
mkdirSync('test-output', { recursive: true })

try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(entry)
  assert.match(await page.locator('.welcome-panel').evaluate(el => getComputedStyle(el).animationName), /ff-enter/)
  await preparePlan(page, {
    goal: 'Start strength training', equipment: ['Dumbbells', 'Strength machines', 'Cable station', 'Barbell + rack'],
    regular: true, days: 6, minutes: 90,
  })
  const setup = page.getByRole('main')
  await setup.getByText('Push / Pull / Legs recommended').waitFor()
  await setup.getByText('Choose a split', { exact: true }).click()
  for (const label of ['Full body', 'Upper / Lower', 'Push / Pull / Legs', 'Bro split', 'Arnold split', 'Upper / Lower + PPL']) {
    await setup.getByText(label, { exact: true }).waitFor()
  }
  await setup.getByText('Upper / Lower', { exact: true }).click()
  await page.screenshot({ animations: 'disabled', path: 'test-output/planner-90-setting.png' })
  await setup.getByRole('button', { name: 'Show my workout' }).click()
  await page.getByRole('heading', { name: 'Upper A' }).waitFor()
  await page.getByRole('button', { name: 'View split' }).click()
  await page.getByRole('dialog').getByText('Lower B', { exact: true }).waitFor()
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click()
  const moves = async () => Number((await page.locator('.hero-copy p').innerText()).split(' ')[0])
  const longCount = await moves()
  await page.getByRole('button', { name: 'Start my visit' }).click()
  assert(longCount > 6)
  await page.getByRole('button', { name: 'Complete set 1' }).click()
  await page.getByRole('button', { name: 'Set 1, done' }).waitFor()
  await page.getByRole('timer').getByText('sec rest', { exact: false }).waitFor()
  await page.getByRole('button', { name: 'Start set 2' }).click()
  await page.getByRole('timer').waitFor({ state: 'detached' })
  await page.screenshot({ animations: 'disabled', path: 'test-output/planner-90-workout.png' })
  await page.getByRole('button', { name: '← Pause' }).click()
  await page.getByRole('button', { name: 'Discard draft' }).click()
  await page.getByRole('button', { name: 'Discard workout' }).click()
  await page.getByRole('button', { name: 'Edit plan', exact: true }).click()
  const settings = page.getByRole('dialog')
  for (const short of ['10 min', '20 min', '30 min']) await settings.getByText(short, { exact: true }).waitFor()
  await settings.getByText('60 min', { exact: true }).click()
  await page.getByRole('button', { name: 'Save changes' }).click()
  assert(await moves() < longCount)
  await page.getByRole('button', { name: 'Start my visit' }).click()
  await page.getByRole('button', { name: '← Pause' }).click()
  await page.reload()
  await page.getByRole('button', { name: 'Resume workout' }).waitFor()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  assert.equal(await page.locator('.hero').evaluate(el => getComputedStyle(el).animationName), 'none')
  await page.setViewportSize({ width: 320, height: 700 })
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  assert.deepEqual(errors, [])
  console.log('Passed plan setup, automatic and manual options, six splits, 60 vs. 90 minutes, set tracking, reduced motion, and narrow-phone layout.')
} finally {
  await close()
}
