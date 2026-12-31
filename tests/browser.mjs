import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { openBrowser } from './browser-runtime.mjs'
import { enterApp, finishVisit, mainAction } from './onboarding-helper.mjs'

const { browser, entry, close } = await openBrowser()
mkdirSync('test-output', { recursive: true })

try {
  const alice = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const phone = await alice.newPage()
  const errors = []
  phone.on('pageerror', error => errors.push(error.message))
  await phone.goto(entry)
  await phone.getByRole('heading', { name: 'Train together, at your pace' }).waitFor()
  assert.equal(await phone.getByRole('navigation', { name: 'Main navigation' }).count(), 0)
  await phone.screenshot({ animations: 'disabled', path: 'test-output/today-start.png' })
  await enterApp(phone, { name: 'Asha', goal: 'Build muscle', equipment: ['Dumbbells'] })
  await phone.getByRole('button', { name: 'Start my visit' }).click()
  await phone.getByRole('heading', { name: 'Goblet squat' }).waitFor()
  assert.equal(await phone.locator('.focus-card').count(), 1)
  await phone.getByRole('button', { name: 'Move 1 of 5' }).waitFor()
  await phone.getByRole('button', { name: 'Form guide', exact: true }).click()
  await phone.getByRole('dialog', { name: 'Goblet squat' }).getByText('Watch for').waitFor()
  await phone.screenshot({ animations: 'disabled', path: 'test-output/form-guide.png' })
  await phone.getByRole('button', { name: 'Close', exact: true }).click()
  await phone.getByRole('button', { name: 'Move 1 of 5' }).click()
  await phone.getByRole('dialog').locator('.list-row').last().click()
  await phone.getByRole('button', { name: 'Swap', exact: true }).click()
  await phone.getByRole('button', { name: /Forearm plank/ }).click()
  await phone.getByRole('heading', { name: 'Forearm plank' }).waitFor()
  // A visit needs one set, or a clear answer that they trained.
  await phone.getByRole('button', { name: 'Move 5 of 5' }).click()
  await phone.getByRole('button', { name: 'Finish early' }).click()
  await phone.getByText('A visit counts once you’ve moved.', { exact: false }).waitFor()
  await phone.getByRole('button', { name: 'Back to my workout' }).click()
  assert.equal(await mainAction(phone).innerText(), 'Complete set 1')
  await finishVisit(phone)
  await phone.getByText(/1 of [123] workouts this week/).waitFor()
  await phone.reload()
  await phone.getByText(/1 of [123] workouts this week/).waitFor()
  assert.deepEqual(errors, [])
  await phone.setViewportSize({ width: 1280, height: 900 })
  assert((await phone.locator('.phone').boundingBox()).width <= 436)
  await phone.setViewportSize({ width: 320, height: 700 })
  assert(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  console.log('Passed setup, solo workout, form guide, swaps, refresh persistence, and phone-width layout.')
} finally {
  await close()
}
