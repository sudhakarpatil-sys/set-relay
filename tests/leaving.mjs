import assert from 'node:assert/strict'
import { openBrowser } from './browser-runtime.mjs'
import { enterApp, mainAction } from './onboarding-helper.mjs'

// What a friend sees when someone pauses, closes the app or leaves, including without a connection.
const { browser, entry, close } = await openBrowser()
try {
  const errors = []
  const watch = page => { page.setDefaultTimeout(15000); page.on('pageerror', error => errors.push(error.message)); return page }
  const phone = async () => watch(await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage())
  const tab = (page, name) => page.getByRole('navigation').getByRole('button', { name, exact: true }).click()
  const press = (page, name) => page.getByRole('button', { name, exact: true }).click()
  const connected = page => page.getByText('Updates by itself', { exact: true }).waitFor()
  const share = async page => Number.parseInt(await page.getByText(/^\d+% today$/).innerText())
  const saved = page => page.evaluate(() => JSON.parse(localStorage.getItem('first-four-v1')))
  const done = 'You left the relay. Your own progress is still here.'

  let asha = await phone()
  const dev = await phone()
  await asha.goto(entry)
  await enterApp(asha, { name: 'Asha', equipment: ['Dumbbells'] })
  await tab(asha, 'Together')
  await press(asha, 'Invite a friend')
  await press(asha, 'Share my lane and invite')
  const link = await asha.getByLabel('Share link').inputValue()
  await press(asha, 'Close')
  await dev.goto(link)
  await enterApp(dev, { name: 'Dev', minutes: 10 })
  await press(dev, 'Join and share my lane')
  await asha.getByText('Dev', { exact: true }).waitFor()

  // Pausing keeps the count and never claims that she is there now.
  const facts = async percent => {
    await dev.getByText('Asha has completed ' + percent + '% of today’s workout.').waitFor()
    assert.equal(await share(dev), percent)
    assert.equal(await dev.getByText(/right now/).count(), 0)
  }
  await press(asha, 'Go to my workout')
  await press(asha, 'Start my visit')
  await mainAction(asha).click()
  await dev.getByText(/^\d+% today$/).waitFor()
  const first = await share(dev)
  await press(asha, '← Pause')
  await dev.reload()
  await tab(dev, 'Together')
  await connected(dev)
  await facts(first)

  // Closing the app changes nothing either. Coming back moves the lane on, without a second visit.
  const pocket = asha.context()
  await asha.close()
  asha = watch(await pocket.newPage())
  await facts(first)
  await asha.goto(entry)
  await press(asha, 'Resume workout')
  await mainAction(asha).click()
  await mainAction(asha).click()
  await dev.waitForFunction(from => Number.parseInt([...document.querySelectorAll('.lanes span')].at(-1).textContent) > from, first)
  await facts(await share(dev))
  assert.equal((await saved(dev)).pair.peerVisits.length, 0)
  await press(asha, '← Pause')

  // Leaving without a connection says so, and stops sharing at once.
  const before = await saved(asha)
  const sent = []
  asha.on('request', request => { if (request.url().endsWith('/api/relay')) sent.push(request.postDataJSON()) })
  await tab(asha, 'Together')
  await asha.getByText('Sharing and more').click()
  await asha.getByText('Links and leaving').click()
  await press(asha, 'Leave this relay')
  await pocket.setOffline(true)
  sent.length = 0
  await press(asha, 'Leave relay')
  const pending = asha.getByRole('heading', { name: 'Not fully left yet' })
  const unfinished = async () => { await pending.waitFor(); assert.equal(await asha.getByText(done).count(), 0) }
  await unfinished()
  await asha.screenshot({ animations: 'disabled', path: 'test-output/leaving.png' })
  await facts(await share(dev))

  // Back online, but the service is down. A reload keeps the request, and new sets stay private.
  await pocket.route('**/api/relay', route => route.fulfill({ status: 503, body: '{}' }))
  const refused = asha.waitForResponse('**/api/relay')
  await pocket.setOffline(false)
  assert.equal((await refused).status(), 503)
  await unfinished()
  await asha.reload()
  await press(asha, 'Resume workout')
  await mainAction(asha).click()
  await press(asha, '← Pause')
  await tab(asha, 'Together')
  await unfinished()

  // A page that answers 200 without confirming is not proof, and neither is silence.
  await pocket.unroute('**/api/relay')
  await pocket.route('**/api/relay', route => route.fulfill({ status: 200, contentType: 'text/html', body: '<p>Sign in to Wi-Fi</p>' }))
  await press(asha, 'Try again now')
  await unfinished()
  await pocket.unroute('**/api/relay')
  await pocket.route('**/api/relay', () => {})
  await press(asha, 'Try again now')
  await asha.getByRole('button', { name: 'Removing…' }).waitFor()
  await unfinished()

  // The server removes it but the answer is lost. Her friend already sees it, and asking again is safe.
  await pocket.unroute('**/api/relay')
  await pocket.route('**/api/relay', async route => { await route.fetch(); await route.abort() })
  await press(asha, 'Try again now')
  await dev.getByRole('heading', { name: 'Asha left this relay' }).waitFor()
  await dev.getByText('Left the relay', { exact: true }).waitFor()
  assert.equal(await dev.getByText(/^\d+% today$/).count(), 0)
  await dev.screenshot({ animations: 'disabled', path: 'test-output/friend-left.png' })
  await unfinished()
  await pocket.unroute('**/api/relay')
  await asha.reload()
  await asha.getByText(done).waitFor()
  await tab(asha, 'Together')
  await asha.getByRole('heading', { name: 'Run your week as a relay' }).waitFor()
  assert.equal(await pending.count(), 0)
  await asha.reload()
  await press(asha, 'Resume workout')

  const after = await saved(asha)
  assert.equal(after.leaving, undefined)
  assert.deepEqual([after.visits, after.profile, after.id], [before.visits, before.profile, before.id])
  // The last regular poll can fall just before the press. From the first leave request on, nothing else goes out.
  const sinceLeaving = sent.slice(sent.findIndex(body => body.leave))
  assert(sinceLeaving.length >= 5 && sinceLeaving.every(body => body.leave === true && !body.packet), 'Something was shared after leaving')
  assert.deepEqual(errors, [])
  console.log('Passed pausing, closing and resuming without a live claim, and leaving offline, refused, unanswered and with a lost reply.')
} finally {
  await close()
}
