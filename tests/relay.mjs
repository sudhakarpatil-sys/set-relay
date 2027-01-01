import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { openBrowser } from './browser-runtime.mjs'
import { enterApp, mainAction } from './onboarding-helper.mjs'

// The promise of the app: one link, then both phones keep up by themselves.
const { browser, entry, close } = await openBrowser()
mkdirSync('test-output', { recursive: true })
try {
  const phone = async () => {
    const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true })).newPage()
    page.setDefaultTimeout(15000)
    return page
  }
  const [asha, dev, stranger] = [await phone(), await phone(), await phone()]
  const errors = []
  for (const page of [asha, dev, stranger]) page.on('pageerror', error => errors.push(error.message))
  const tab = (page, name) => page.getByRole('navigation').getByRole('button', { name, exact: true }).click()
  const press = (page, name) => page.getByRole('button', { name, exact: true }).click()

  await asha.goto(entry)
  await enterApp(asha, { name: 'Asha', minutes: 20, equipment: ['Strength machines'] })
  await tab(asha, 'Together')
  await press(asha, 'Invite a friend')
  await press(asha, 'Share my lane and invite')
  const link = await asha.getByLabel('Share link').inputValue()
  await press(asha, 'Close')

  await dev.goto(link)
  await dev.getByRole('heading', { name: 'Asha saved you a lane' }).waitFor()
  await enterApp(dev, { name: 'Dev', minutes: 10, goal: 'Start strength training' })
  await press(dev, 'Join and share my lane')
  await asha.getByRole('heading', { name: 'This week’s relay' }).waitFor()
  await asha.getByText('Dev', { exact: true }).waitFor()

  // A third person opening the same link cannot take a seat or read the pair.
  await stranger.goto(link)
  await enterApp(stranger, { name: 'Zed' })
  await press(stranger, 'Join and share my lane')
  await stranger.getByText('This relay is full').waitFor()

  // Each set moves the lane, and the friend sees it move.
  await press(asha, 'Go to my workout')
  await press(asha, 'Start my visit')
  await mainAction(asha).click()
  await dev.getByText(/^\d+% today$/).waitFor()
  await dev.getByText(/^Asha has completed \d+% of today’s workout\.$/).waitFor()
  for (let i = 0; i < 30 && await mainAction(asha).innerText() !== 'Finish visit'; i++) await mainAction(asha).click()
  await mainAction(asha).click()
  await asha.getByRole('heading', { name: 'Baton passed' }).waitFor()
  await dev.getByRole('heading', { name: 'Your turn' }).waitFor()

  // The friend's half can be a five-minute walk.
  await press(dev, 'Go to my workout')
  await press(dev, 'Not today')
  await dev.getByRole('button', { name: /Easy walk/ }).click()
  await press(dev, 'Mark as done')
  await press(dev, 'Finish visit')
  await dev.getByRole('heading', { name: 'Relay complete' }).waitFor()
  await press(asha, 'See our relay')
  await asha.getByRole('heading', { name: 'You both showed up' }).waitFor()
  await asha.getByText('1 wk duo streak').waitFor()

  await tab(dev, 'Together')
  await press(asha, 'Nice work!')
  await dev.getByText('Asha says “Nice work!”').waitFor()

  // A new time is a proposal: it waits for a yes.
  await press(asha, 'Plan our next visit')
  await press(asha, 'Save visit')
  await dev.getByRole('heading', { name: 'Asha picked a new time' }).waitFor()
  await press(dev, 'Accept new time')
  await asha.getByText('Waiting for Dev to accept.').waitFor({ state: 'detached' })
  const [file] = await Promise.all([asha.waitForEvent('download'), press(asha, 'Add to calendar')])
  assert.equal(file.suggestedFilename(), 'set-relay-visit.ics')

  await dev.getByText('Sharing and more').click()
  await dev.getByText('Links and leaving').click()
  await press(dev, 'Leave this relay')
  await press(dev, 'Leave relay')
  await asha.getByRole('heading', { name: 'Dev left this relay' }).waitFor()
  assert.deepEqual(errors, [])
  console.log('Passed one-link pairing, live lanes, equal credit, cheers, a proposed time, calendar file, a full relay and leaving.')
} finally {
  await close()
}
