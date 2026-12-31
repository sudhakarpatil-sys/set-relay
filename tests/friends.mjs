import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { openBrowser } from './browser-runtime.mjs'
import { enterApp, finishVisit } from './onboarding-helper.mjs'

const { browser, entry, close } = await openBrowser()
mkdirSync('test-output', { recursive: true })
const settings = { viewport: { width: 390, height: 844 } }

async function nav(page, target) {
  await page.getByRole('navigation').getByRole('button', { name: target, exact: true }).click()
}
async function getLink(page) {
  const dialog = page.getByRole('dialog')
  const link = await dialog.getByRole('textbox', { name: 'Share link' }).inputValue()
  await dialog.getByRole('button', { name: 'Close', exact: true }).click()
  return link
}

// Automatic updates are switched off here, so every step has to work with links alone.
try {
  const host = await (await browser.newContext(settings)).newPage()
  const guest = await (await browser.newContext(settings)).newPage()
  for (const page of [host, guest]) await page.clock.install({ time: new Date('2027-01-01T12:00:00') })
  const errors = []
  for (const page of [host, guest]) {
    page.on('pageerror', error => errors.push(error.message))
    await page.route('**/api/relay', route => route.fulfill({ status: 503, body: '{}' }))
  }
  await host.goto(entry)
  await enterApp(host, { name: 'Asha', equipment: ['Dumbbells'] })
  await nav(host, 'Together')
  await host.getByRole('button', { name: 'Invite a friend' }).click()
  await host.getByLabel('Visit time').fill('18:30')
  await host.getByRole('button', { name: 'Share my lane and invite' }).click()
  const invite = await getLink(host)
  await host.getByRole('heading', { name: 'Waiting for your friend' }).waitFor()

  await guest.goto(invite)
  await guest.getByRole('heading', { name: 'Asha saved you a lane' }).waitFor()
  await guest.reload()
  await guest.getByRole('heading', { name: 'Asha saved you a lane' }).waitFor()
  await enterApp(guest, { name: 'Dev', goal: 'Build muscle', equipment: ['Strength machines', 'Dumbbells', 'Bike or treadmill'] })
  await guest.getByRole('button', { name: 'Join and share my lane' }).click()
  await guest.getByText('Using links for now').waitFor()
  await guest.getByRole('button', { name: 'Share acceptance' }).click()
  await host.goto(await getLink(guest))
  await host.getByRole('button', { name: 'Confirm buddy' }).click()
  await host.getByRole('heading', { name: 'This week’s relay' }).waitFor()

  const firstMoves = []
  for (const page of [host, guest]) {
    await page.getByRole('button', { name: 'Go to my workout' }).click()
    await page.getByRole('button', { name: 'Start my visit' }).click()
    firstMoves.push(await page.locator('.focus-card h1').innerText())
    await finishVisit(page)
    await page.getByRole('heading', { name: 'Baton passed' }).waitFor()
    await nav(page, 'Together')
  }
  assert.deepEqual(firstMoves, ['Goblet squat', 'Seated leg press'])

  await host.getByText('Sharing and more').click()
  await host.getByRole('button', { name: 'Recommend my last move' }).click()
  await host.getByRole('button', { name: 'Create share link' }).click()
  await guest.goto(await getLink(host))
  await guest.getByRole('button', { name: 'Import update' }).click()
  await guest.getByRole('heading', { name: 'You both showed up' }).waitFor()
  await guest.getByRole('button', { name: 'Use in my next visit' }).click()

  await host.getByRole('button', { name: 'Plan again' }).click()
  assert.equal(await host.getByLabel('Visit date').inputValue(), '2027-01-08')
  await host.getByLabel('Visit date').fill('2027-01-03')
  await host.getByRole('button', { name: 'Save visit', exact: true }).click()
  await guest.goto(await getLink(host))
  await guest.getByRole('button', { name: 'Accept invite' }).click()
  await guest.getByRole('button', { name: 'Share acceptance' }).click()
  await host.goto(await getLink(guest))
  await host.getByRole('button', { name: 'Confirm buddy' }).click()
  await host.getByText('1 wk duo streak').waitFor()
  for (const page of [host, guest]) await page.clock.setSystemTime(new Date('2027-01-03T14:00:00'))

  await guest.getByRole('button', { name: 'On my own' }).click()
  await guest.getByRole('button', { name: 'Share update', exact: true }).click()
  const solo = await getLink(guest)
  await host.goto(solo)
  await host.getByRole('button', { name: 'Import update' }).click()
  await host.getByText('Dev is training separately.', { exact: false }).waitFor()
  await host.goto(solo)
  await host.getByText('You already have this update or a newer one.', { exact: true }).waitFor()
  await host.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).click()
  await nav(host, 'Today')
  await host.getByRole('heading', { name: 'Full body B' }).waitFor()
  await host.getByRole('button', { name: 'Start my visit' }).click()
  await finishVisit(host)
  assert.equal(await host.locator('.history-row').count(), 2)

  // A missed day offers one familiar move and counts as a visit.
  await guest.clock.setSystemTime(new Date('2027-01-04T14:00:00'))
  await guest.reload()
  await guest.getByRole('button', { name: 'Start short visit' }).click()
  await finishVisit(guest)
  assert.equal(await guest.locator('.history-row').count(), 2)
  await guest.reload()
  assert.equal(await guest.locator('.history-row').count(), 2)

  await host.goto(entry + '#share=bogus')
  await host.getByText('This buddy link could not be opened.', { exact: false }).waitFor()
  assert.deepEqual(errors, [])
  console.log('Passed the link-only backup: invite, reply, different plans, solo update, duplicate protection, comeback, new time and invalid link.')
} finally {
  await close()
}
