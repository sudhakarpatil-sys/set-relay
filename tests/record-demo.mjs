// Records two real browser profiles using the app at the same time, then adds captions. Needs ffmpeg on the PATH.
// Everything on the phones is the running app. The names and workouts are fictional.
import { execFileSync } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { barcodePng } from './barcode-image.mjs'
import { openBrowser } from './browser-runtime.mjs'
import { mainAction } from './onboarding-helper.mjs'

const release = process.env.SET_RELAY_RELEASE || 'release/v6'
const work = 'test-output/recording'
rmSync(work, { recursive: true, force: true })
mkdirSync(work, { recursive: true })
mkdirSync(release, { recursive: true })

const { browser, entry, close } = await openBrowser()
const pace = Number(process.env.DEMO_PACE || 1) // Below 1 is a quick rehearsal.
const now = () => Date.now() / 1000
const wait = seconds => new Promise(done => setTimeout(done, Math.max(0, seconds) * 1000 * pace))
const chapters = []
/** Start a scene. The one before it stays up for at least the seconds it asked for. */
async function chapter(title, text, seconds) {
  const last = chapters.at(-1)
  if (last) await wait(last.seconds - (now() - last.at) / pace)
  chapters.push({ at: now(), title, text, seconds })
}
// Days that pass between two scenes. The app really runs through them, but they are cut from the video.
const cuts = []
async function offCamera(run) {
  const last = chapters.at(-1)
  await wait(last.seconds - (now() - last.at) / pace)
  const from = now()
  await run()
  cuts.push({ from, to: now() })
}
const onFilm = at => at - cuts.reduce((sum, cut) => sum + Math.max(0, Math.min(at, cut.to) - cut.from), 0)

async function phone(id) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })
  const page = await context.newPage()
  page.setDefaultTimeout(15000)
  await page.clock.install({ time: new Date('2027-01-04T18:00:00') })
  await page.addInitScript(() => addEventListener('pointerdown', event => {
    const dot = document.createElement('div')
    dot.style.cssText = `position:fixed;z-index:99;pointer-events:none;left:${event.clientX - 22}px;top:${event.clientY - 22}px;width:44px;height:44px;border-radius:50%;background:#fff6;border:2px solid #fff`
    const layer = document.querySelector('dialog[open]') ?? document.body
    layer.append(dot)
    dot.animate([{ transform: 'scale(.5)', opacity: 1 }, { transform: 'scale(1.3)', opacity: 0 }], 600).finished.then(() => dot.remove())
  }, true))
  const frames = []
  const client = await context.newCDPSession(page)
  client.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    const file = id + String(frames.length).padStart(5, '0') + '.jpg'
    writeFileSync(work + '/' + file, Buffer.from(data, 'base64'))
    frames.push({ at: metadata.timestamp, file })
    void client.send('Page.screencastFrameAck', { sessionId }).catch(() => undefined)
  })
  const film = () => client.send('Page.startScreencast', { format: 'jpeg', quality: 90, maxWidth: 780, maxHeight: 1688 })
  const tap = async (name, pause = .9) => { await page.getByRole('button', { name, exact: typeof name === 'string' }).first().click(); await wait(pause) }
  const tab = name => page.getByRole('navigation').getByRole('button', { name, exact: true }).click()
  const show = async (target, pause = .8) => { await target.evaluate(node => node.scrollIntoView({ behavior: 'smooth', block: 'center' })); await wait(pause) }
  const goTo = async day => { await page.clock.setSystemTime(new Date(day + 'T18:00:00')); await page.reload(); await page.getByRole('navigation').waitFor() }
  return { page, frames, film, tap, tab, show, goTo }
}

try {
  const [asha, dev] = [await phone('a'), await phone('b')]
  await Promise.all([asha, dev].map(async ({ page, film }) => { await page.goto(entry); await page.evaluate(() => document.fonts.ready); await film() }))

  await chapter('Two friends. One weekly relay.', 'Asha has a gym. Dev has ten minutes and a bedroom floor. Set Relay gives both the same credit for showing up.', 5)
  await chapter('A plan in two short steps.', 'Goal, place, time and days. The goal changes the exercises, reps and rest. No sign-up.', 7)
  await asha.tap('Get started', .6)
  await asha.page.getByLabel('Gym nickname').pressSequentially('Asha', { delay: 80 })
  await wait(.4)
  await asha.tap('Continue', 1)
  await asha.page.getByText('20 min', { exact: true }).click()
  await wait(.9)
  await asha.tap('Show my workout', 1.8)

  await chapter('One link starts it.', 'Asha picks a day and decides, in plain words, what Dev may see. Then sends one link.', 9)
  await asha.tab('Together')
  await wait(1.4)
  await asha.tap('Invite a friend', 1.6)
  await asha.tap('Share my lane and invite', 1.6)
  const link = await asha.page.getByLabel('Share link').inputValue()
  await asha.tap('Close', .5)
  await dev.page.goto(link)
  await wait(2)
  await chapter('Dev joins with a different plan.', 'At home, ten minutes, no equipment. The two phones now update by themselves.', 10)
  await dev.tap('Set up my workout')
  await dev.page.getByLabel('Gym nickname').pressSequentially('Dev', { delay: 80 })
  await dev.tap('Continue', .8)
  await dev.page.getByText('Home', { exact: true }).click()
  await dev.page.getByText('10 min', { exact: true }).click()
  await wait(.8)
  await dev.tap('Show my workout', 1.6)
  await dev.tap('Join and share my lane', 1)
  await asha.page.getByRole('heading', { name: 'This week’s relay' }).waitFor()

  await chapter('One set at a time.', 'One exercise, one main button, and a moving picture of the exercise.', 7.4)
  await asha.tap('Go to my workout', .8)
  await asha.tap('Start my visit', 2.4)
  await asha.tap('Mark as done', 1.2)
  await mainAction(asha.page).click()

  await chapter('Not sure how? Look first.', 'Every one of the 45 exercises has a moving guide, a setup and a mistake to watch for. Busy machine? Swap it.', 11)
  await wait(.8)
  await asha.tap('Form guide', 5)
  await asha.tap('Close', .5)
  await asha.tap(/Swap$/, 2.8)
  await asha.tap('Close', .3)

  await chapter('Every rep moves you forward.', 'Each set moves Asha’s lane, and Dev sees it move.', 12)
  for (let i = 0; i < 30; i++) {
    const label = await mainAction(asha.page).innerText()
    if (label === 'Finish visit') break
    await mainAction(asha.page).click()
    await wait(/^(Complete|Mark)/.test(label) ? 1.8 : .7)
  }
  await wait(1)
  await asha.tap('Finish visit', .3)
  await dev.page.getByRole('heading', { name: 'Your turn' }).waitFor()
  await chapter('The baton is passed.', 'Dev’s phone says it is their turn. No nagging, and any workout by Sunday counts.', 5)

  await chapter('Not today? Five minutes counts.', 'Dev is tired and picks an easy walk. It earns full credit, so a bad day does not break the week.', 8.5)
  await dev.tap('Go to my workout', 1.2)
  await dev.tap('Not today', 2)
  await dev.tap(/Easy walk/, 1.4)
  await dev.tap('Mark as done', 1)
  await dev.tap('Finish visit', 1.4)
  await chapter('Both finished. Relay complete.', 'Different workouts, different places, equal credit. The duo streak starts.', 8)
  await asha.tap('See our relay', .4)
  await dev.tap('See our relay', 1.8)
  await asha.tap('Nice work!', .3)
  await dev.page.getByText('Asha says “Nice work!”').waitFor()

  // Two days later they plan a visit at the same gym.
  await offCamera(async () => {
    await asha.tap('Plan our next visit', 0)
    await asha.page.getByLabel('Visit date').fill('2027-01-06')
    await asha.tap('Save visit', 0)
    await dev.tap('Accept new time', 0)
    await asha.page.getByText('Waiting for Dev to accept.').waitFor({ state: 'detached' })
    await Promise.all([asha, dev].map(phone => phone.goTo('2027-01-06')))
    await dev.tap('Not today', 0)
    await dev.tap(/Switch to gym/, 0)
    for (const { page, tap } of [asha, dev]) {
      await tap('Start my visit', 0)
      // Both go to the leg press, from their own list or as a swap.
      const press = page.getByRole('dialog').getByRole('button', { name: /Seated leg press/ }).last()
      await tap(/^Move \d+ of \d+$/, 0)
      if (!await press.count()) {
        await tap('Close', 0)
        for (let i = 0; i < 6 && !/^Complete/.test(await mainAction(page).innerText()); i++) await mainAction(page).click()
        await tap(/Swap$/, 0)
      }
      await press.click()
      await page.getByText('Sharing one station?', { exact: false }).click()
    }
    await asha.page.getByText(/Dev · \d of/).waitFor()
    await dev.page.getByText(/Asha · \d of/).waitFor()
    for (const { page } of [asha, dev]) await page.getByRole('button', { name: /Pass turn/ }).evaluate(node => node.scrollIntoView({ block: 'center' }))
    await new Promise(done => setTimeout(done, 600))
  })
  await chapter('Same gym? Take turns.', 'They share one machine. Pass the turn after a set, and both phones show whose turn it is.', 9.5)
  await wait(1.4)
  await asha.tap('Complete set 1', 1.2)
  await asha.tap(/Your turn · Pass turn/, .2)
  await dev.page.getByRole('button', { name: /^Your turn/ }).waitFor()
  await wait(1.2)
  await dev.tap('Complete set 1', 1)
  await dev.tap(/Your turn · Pass turn/, .4)
  await offCamera(async () => {
    for (const { page, tap, tab } of [asha, dev]) {
      await page.getByRole('button', { name: /^Move \d+ of \d+$/ }).click()
      await tap('Finish early', 0)
      await tab('Together')
      await page.getByText('Sharing and more').click()
    }
    await asha.page.getByText('Weekly challenges').click()
    await dev.page.getByText('Our month together').click()
    await asha.page.getByText(/✓ Dynamic duo/).waitFor()
    await dev.page.getByText(/Days you both trained · 2/).waitFor()
    await asha.page.getByText('Weekly challenges').evaluate(node => node.scrollIntoView({ block: 'center' }))
    await dev.page.getByText('Our month together').evaluate(node => node.scrollIntoView({ block: 'center' }))
  })
  await chapter('Challenges for two.', 'Train in one session, try a new move, or return together. The month shows the days you both showed up.', 8)

  // Two more weeks of visits and meals, entered in the app like any other.
  await offCamera(async () => {
    async function visit({ page, tap, goTo }, day, kg, reps) {
      await goTo(day)
      await tap('Start my visit', 0)
      for (let i = 0; i < 40; i++) {
        const label = await mainAction(page).innerText()
        if (label === 'Finish visit') break
        if (/^Complete/.test(label)) {
          const weight = page.getByLabel('Weight', { exact: true })
          if (await weight.count()) await weight.fill(String(kg))
          await page.getByLabel('Reps', { exact: true }).fill(String(reps))
        }
        await mainAction(page).click()
      }
      await tap('Finish visit', 0)
    }
    async function eat({ page, tap, tab }, dish, amount) {
      await tab('Food')
      if (!await page.locator('.food-ideas').isVisible()) await page.getByText('What could I eat?', { exact: false }).click()
      await page.locator('.food-ideas').getByRole('button', { name: dish }).click()
      await page.getByLabel('Amount').fill(String(amount))
      await tap('Save meal', 0)
    }
    await Promise.all([
      (async () => {
        const reps = { '08': 8, '11': 9, '13': 10, '15': 10, '18': 11, '20': 12, '22': 12 }
        const meals = { '17': [[/Dosa/, 4], [/Chole/, 2], [/Roti/, 4], [/Palak paneer/, 2]], '18': [[/Idli/, 4], [/Dal rice/, 2], [/Roti/, 3], [/Chole/, 2]],
          '19': [[/Poha/, 2], [/Rice/, 2], [/Palak paneer/, 2], [/Roti/, 3]], '20': [[/Idli/, 4], [/Chole/, 2], [/Rice/, 2], [/Roti/, 4]],
          '21': [[/Dosa/, 3], [/Dal rice/, 2], [/Palak paneer/, 1], [/Roti/, 3]], '22': [[/Poha/, 2], [/Dal rice/, 2], [/Palak paneer/, 1]] }
        for (const day of [...new Set([...Object.keys(reps), ...Object.keys(meals)])].sort()) {
          if (reps[day]) await visit(asha, '2027-01-' + day, 20, reps[day])
          else await asha.goTo('2027-01-' + day)
          for (const [dish, amount] of meals[day] ?? []) await eat(asha, dish, amount)
        }
        await asha.tab('Food')
        await asha.tap('Set my targets', 0)
        for (const [label, value] of [['Calories (kcal)', 1900], ['Protein (g)', 70], ['Carbs (g)', 240], ['Fiber (g)', 28]]) await asha.page.getByLabel(label + ' target').fill(String(value))
        await asha.tap('Save targets', 0)
        await asha.page.getByText('What could I eat?', { exact: false }).click()
        await asha.page.evaluate(() => scrollTo(0, 0))
      })(),
      (async () => {
        for (const [i, day] of ['08', '11', '13', '15', '18'].entries()) await visit(dev, '2027-01-' + day, 10, 8 + i)
        await dev.goTo('2027-01-22')
        await dev.tab('Food')
      })(),
    ])
    await new Promise(done => setTimeout(done, 900))
  })
  const barcode = Buffer.from((await barcodePng(dev.page, '8901719101038')).split(',')[1], 'base64')
  await chapter('Food without the guesswork.', 'Calories, protein, carbs and fiber, with Indian portions. Dev reads a barcode. Food is never shared.', 15)
  await Promise.all([
    (async () => {
      await wait(2.6)
      const ideas = asha.page.getByText('What could I eat?', { exact: false })
      await asha.show(ideas, .7)
      await ideas.click()
      await wait(.5)
      await asha.tap('fiber', 1)
      await asha.page.getByRole('button', { name: /Rajma/ }).last().click()
      await wait(1.2)
      await asha.page.getByLabel('Amount').fill('2')
      await wait(1.6)
      await asha.tap('Save meal', .2)
      await asha.page.evaluate(() => scrollTo({ top: 0, behavior: 'smooth' }))
    })(),
    (async () => {
      await wait(4.5)
      await dev.tap('Barcode', 1.2)
      await dev.page.getByLabel('Upload barcode photo').setInputFiles({ name: 'packet.png', mimeType: 'image/png', buffer: barcode })
      await dev.page.getByText('Barcode read from the photo.', { exact: false }).waitFor()
      await wait(1.2)
      await dev.tap('Look up product', 0)
      await dev.page.getByLabel('Portion in grams').fill('25')
      await wait(2.6)
      await dev.tap('Save meal', .2)
      await dev.page.evaluate(() => scrollTo({ top: 0, behavior: 'smooth' }))
    })(),
  ])
  await chapter('A week of meals at a glance.', 'Calories for each of the last seven days, with fiber, sugar and sodium for today.', 5.5)
  await asha.tap('7-day trend', .3)
  await asha.show(asha.page.getByRole('heading', { name: 'Calories logged in the last 7 days' }), .5)

  await chapter('A streak that allows rest.', 'It counts weeks, not days. A rest week protects it when life gets busy.', 9)
  await Promise.all([asha.tab('Today'), dev.tab('Today')])
  await Promise.all([asha, dev].map(phone => phone.show(phone.page.locator('.streak-card'), 2.6)))
  await dev.tap('How streaks work', 2.4)
  await dev.tap('Use a rest week', .4)

  await chapter('XP, levels and badges.', '50 XP for every visit day, with extra for records, weekly targets and coming back.', 9.5)
  await Promise.all([asha.tab('Progress'), dev.tab('Progress')])
  await wait(2)
  await asha.page.getByText('Badges and XP').click()
  await asha.show(asha.page.getByRole('button', { name: /^Steady/ }), 1.6)
  await asha.tap(/^Stronger/, 1)

  await chapter('See it adding up.', 'Best reps at the same weight, personal records, and a card to share. You choose what goes out.', 10)
  await asha.show(asha.page.getByRole('heading', { name: 'Exercise progress' }), .2)
  const moves = asha.page.getByLabel('Movement')
  await moves.selectOption({ label: 'Seated leg press' })
  await asha.show(asha.page.locator('.bars'), 2.6)
  await dev.show(dev.page.getByRole('button', { name: 'Create a share card' }), .8)
  await dev.tap('Create a share card', 2.6)
  await dev.tap('Close', .2)

  await chapter('Missed a day? Come back small.', 'Dev missed Wednesday and gets one familiar move, with nothing lost.', 7)
  await dev.tab('Today')
  await dev.page.evaluate(() => scrollTo(0, 0))
  await wait(2.4)
  await dev.tap('Other ways back', 2.6)
  await dev.tap('Close', .3)
  await chapter('Set Relay', 'Different workouts. Equal credit. Weights, exercises and food stay on your phone.', 7)
  await Promise.all([asha.tab('Together'), dev.tab('Together')])
  await Promise.all([asha, dev].map(({ page }) => page.evaluate(() => scrollTo(0, 0))))
  await wait(7)
  const end = now()

  // The captions sit on a picture with two transparent holes. The recordings play behind them.
  const stage = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
  for (const [i, { title, text }] of chapters.entries()) {
    await stage.setContent(`<style>*{box-sizing:border-box}body{margin:0;width:1920px;height:1080px;overflow:hidden;font-family:'Manrope Variable',Manrope,'Segoe UI',sans-serif;color:#f4f7f2}
      .hole{position:absolute;top:71px;width:433px;height:938px;border-radius:46px;box-shadow:0 0 0 7px #2a352c,0 0 0 3000px transparent}
      .shade{position:absolute;inset:0}main{position:absolute;left:96px;top:0;width:690px;height:1080px;display:flex;flex-direction:column;justify-content:center}
      h1{font-size:84px;line-height:1.02;letter-spacing:-.05em;margin:0 0 32px;font-weight:800}p{font-size:34px;line-height:1.45;color:#a4aea5;margin:0}
      b{position:absolute;top:71px;font-size:34px;letter-spacing:-.05em}b i{font-style:normal;color:#b7ff00}ol{display:flex;gap:7px;padding:0;margin:48px 0 0}li{list-style:none;height:6px;width:25px;border-radius:6px;background:#26302a}li.on{background:#b7ff00}
      footer{position:absolute;bottom:71px;font-size:20px;line-height:1.5;color:#7d897f}</style>
      <svg class="shade" width="1920" height="1080"><defs><radialGradient id="g" cx=".7" cy="0" r="1"><stop stop-color="#18261a"/><stop offset=".7" stop-color="#050706"/></radialGradient><mask id="m"><rect width="1920" height="1080" fill="#fff"/><rect x="880" y="71" width="433" height="938" rx="46"/><rect x="1391" y="71" width="433" height="938" rx="46"/></mask></defs><rect width="1920" height="1080" fill="url(#g)" mask="url(#m)"/></svg>
      <div class="hole" style="left:880px"></div><div class="hole" style="left:1391px"></div>
      <main><b>set<i>relay</i></b><h1>${title}</h1><p>${text}</p><ol>${chapters.map((_, n) => `<li class="${n <= i ? 'on' : ''}">`).join('')}</ol><footer>Recorded from the running app in two browser profiles.<br>Fictional names and dates. Time between scenes is cut.</footer></main>`)
    await stage.screenshot({ path: work + '/stage' + i + '.png', omitBackground: true })
  }

  const start = chapters[0].at
  const playlist = (name, items) => {
    const rows = items.map((item, i) => ({ file: item.file, from: onFilm(Math.max(start, item.at)), to: onFilm(Math.max(start, items[i + 1]?.at ?? end)) })).filter(row => row.to > row.from)
    writeFileSync(work + '/' + name, rows.map(row => `file '${row.file}'\nduration ${(row.to - row.from).toFixed(4)}`).join('\n') + `\nfile '${rows.at(-1).file}'\n`)
  }
  playlist('a.txt', asha.frames)
  playlist('b.txt', dev.frames)
  playlist('stage.txt', chapters.map(({ at }, i) => ({ at, file: 'stage' + i + '.png' })))
  const list = name => ['-f', 'concat', '-safe', '0', '-i', work + '/' + name]
  const target = release + '/Set-Relay-demo.mp4'
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...list('a.txt'), ...list('b.txt'), ...list('stage.txt'), '-filter_complex',
    '[0]fps=30,scale=433:938[a];[1]fps=30,scale=433:938[b];[2]fps=30,format=rgba[s];color=0x050706:s=1920x1080:r=30[c];[c][a]overlay=880:71[x];[x][b]overlay=1391:71[y];[y][s]overlay=0:0,format=yuv420p[v]',
    '-map', '[v]', '-t', (onFilm(end) - start).toFixed(2), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '19', '-movflags', '+faststart', target])

  const clock = seconds => Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0')
  writeFileSync(work + '/chapters.json', JSON.stringify(chapters.map(({ at, title, text }) => ({ time: clock(onFilm(at) - start), seconds: Number((onFilm(at) - start).toFixed(2)), title, text })), null, 2))
  console.log(target, clock(onFilm(end) - start), 'frames', asha.frames.length, dev.frames.length)
} finally {
  await close()
}
