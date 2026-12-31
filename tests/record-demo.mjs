// Records two real browser profiles using the app at the same time, then adds captions. Needs ffmpeg on the PATH.
// Everything on the phones is the running app. The names and workouts are fictional.
import { execFileSync } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { openBrowser } from './browser-runtime.mjs'
import { mainAction } from './onboarding-helper.mjs'

const release = process.env.SET_RELAY_RELEASE || 'release/v6'
const work = 'test-output/recording'
rmSync(work, { recursive: true, force: true })
mkdirSync(work, { recursive: true })
mkdirSync(release, { recursive: true })

const { browser, entry, close } = await openBrowser()
const wait = seconds => new Promise(done => setTimeout(done, seconds * 1000))
const chapters = []
const chapter = (title, text) => chapters.push({ at: Date.now() / 1000, title, text })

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
  return { page, frames, film, tap, tab }
}

try {
  const [asha, dev] = [await phone('a'), await phone('b')]
  await Promise.all([asha, dev].map(async ({ page, film }) => { await page.goto(entry); await page.evaluate(() => document.fonts.ready); await film() }))

  chapter('Two friends. One weekly relay.', 'Asha has a gym. Dev has ten minutes and a bedroom floor. Set Relay gives both the same credit for showing up.')
  await wait(5.5)
  chapter('A plan in two short steps.', 'Goal, place, time and days. The goal changes the exercises, reps and rest. No sign-up.')
  await asha.tap('Get started')
  await asha.page.getByLabel('Gym nickname').pressSequentially('Asha', { delay: 90 })
  await wait(.6)
  await asha.tap('Continue', 1.4)
  await asha.page.getByText('20 min', { exact: true }).click()
  await wait(1.2)
  await asha.tap('Show my workout', 2.6)

  chapter('One link starts it.', 'Asha picks a day and decides, in plain words, what Dev may see. Then sends one link.')
  await asha.tab('Together')
  await wait(1.4)
  await asha.tap('Invite a friend', 1.6)
  await asha.tap('Share my lane and invite', 1.6)
  const link = await asha.page.getByLabel('Share link').inputValue()
  await asha.tap('Close', .5)
  await dev.page.goto(link)
  await wait(3)
  chapter('Dev joins with a different plan.', 'At home, ten minutes, no equipment. The two phones now update by themselves.')
  await dev.tap('Set up my workout')
  await dev.page.getByLabel('Gym nickname').pressSequentially('Dev', { delay: 90 })
  await dev.tap('Continue', .8)
  await dev.page.getByText('Home', { exact: true }).click()
  await dev.page.getByText('10 min', { exact: true }).click()
  await wait(.8)
  await dev.tap('Show my workout', 2)
  await dev.tap('Join and share my lane', 1)
  await asha.page.getByRole('heading', { name: 'This week’s relay' }).waitFor()
  await wait(2.5)

  chapter('Every rep moves you forward.', 'One exercise, one set, one main button. Each set moves Asha’s lane, and Dev sees it move.')
  await asha.tap('Go to my workout')
  await asha.tap('Start my visit', 2.2)
  for (let i = 0; i < 30; i++) {
    const label = await mainAction(asha.page).innerText()
    if (label === 'Finish visit') break
    await mainAction(asha.page).click()
    await wait(/^(Complete|Mark)/.test(label) ? 1.9 : .8)
  }
  await wait(1.5)
  await asha.tap('Finish visit', .5)
  await dev.page.getByRole('heading', { name: 'Your turn' }).waitFor()
  chapter('The baton is passed.', 'Dev’s phone says it is their turn. No nagging, and any workout by Sunday counts.')
  await wait(4.5)

  chapter('Not today? Five minutes counts.', 'Dev is tired and picks an easy walk. It earns full credit, so a bad day does not break the week.')
  await dev.tap('Go to my workout', 1.4)
  await dev.tap('Not today', 2.2)
  await dev.tap(/Easy walk/, 1.6)
  await dev.tap('Mark as done', 1.2)
  await dev.tap('Finish visit', 2.4)
  chapter('Both finished. Relay complete.', 'Different workouts, different places, equal credit. The duo streak starts.')
  await asha.tap('See our relay', .4)
  await dev.tap('See our relay', 2.6)
  await asha.tap('Nice work!', .3)
  await dev.page.getByText('Asha says “Nice work!”').waitFor()
  await wait(3)

  chapter('Missed a day? Come back small.', 'The clock is moved forward for this scene. Dev missed a visit and gets one familiar move, with nothing lost.')
  await dev.page.clock.setSystemTime(new Date('2027-01-08T18:00:00'))
  await dev.page.reload()
  await wait(3.5)
  await dev.tap('Other ways back', 3.5)
  await dev.tap('Close', .3)
  chapter('Set Relay', 'Different workouts. Equal credit. Weights, exercises and food stay on your phone.')
  await wait(4.5)
  const end = Date.now() / 1000

  // The captions sit on a picture with two transparent holes. The recordings play behind them.
  const stage = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
  for (const [i, { title, text }] of chapters.entries()) {
    await stage.setContent(`<style>*{box-sizing:border-box}body{margin:0;width:1920px;height:1080px;overflow:hidden;font-family:'Manrope Variable',Manrope,'Segoe UI',sans-serif;color:#f4f7f2}
      .hole{position:absolute;top:71px;width:433px;height:938px;border-radius:46px;box-shadow:0 0 0 7px #2a352c,0 0 0 3000px transparent}
      .shade{position:absolute;inset:0}main{position:absolute;left:96px;top:0;width:690px;height:1080px;display:flex;flex-direction:column;justify-content:center}
      h1{font-size:84px;line-height:1.02;letter-spacing:-.05em;margin:0 0 32px;font-weight:800}p{font-size:34px;line-height:1.45;color:#a4aea5;margin:0}
      b{position:absolute;top:71px;font-size:34px;letter-spacing:-.05em}b i{font-style:normal;color:#b7ff00}ol{display:flex;gap:8px;padding:0;margin:48px 0 0}li{list-style:none;height:6px;width:44px;border-radius:6px;background:#26302a}li.on{background:#b7ff00}
      footer{position:absolute;bottom:71px;font-size:20px;color:#7d897f}</style>
      <svg class="shade" width="1920" height="1080"><defs><radialGradient id="g" cx=".7" cy="0" r="1"><stop stop-color="#18261a"/><stop offset=".7" stop-color="#050706"/></radialGradient><mask id="m"><rect width="1920" height="1080" fill="#fff"/><rect x="880" y="71" width="433" height="938" rx="46"/><rect x="1391" y="71" width="433" height="938" rx="46"/></mask></defs><rect width="1920" height="1080" fill="url(#g)" mask="url(#m)"/></svg>
      <div class="hole" style="left:880px"></div><div class="hole" style="left:1391px"></div>
      <main><b>set<i>relay</i></b><h1>${title}</h1><p>${text}</p><ol>${chapters.map((_, n) => `<li class="${n <= i ? 'on' : ''}">`).join('')}</ol><footer>Recorded from the running app in two browser profiles. Fictional names.</footer></main>`)
    await stage.screenshot({ path: work + '/stage' + i + '.png', omitBackground: true })
  }

  const start = chapters[0].at
  const playlist = (name, items) => {
    const rows = items.map((item, i) => ({ file: item.file, from: Math.max(start, item.at), to: Math.max(start, items[i + 1]?.at ?? end) })).filter(row => row.to > row.from)
    writeFileSync(work + '/' + name, rows.map(row => `file '${row.file}'\nduration ${(row.to - row.from).toFixed(4)}`).join('\n') + `\nfile '${rows.at(-1).file}'\n`)
  }
  playlist('a.txt', asha.frames)
  playlist('b.txt', dev.frames)
  playlist('stage.txt', chapters.map(({ at }, i) => ({ at, file: 'stage' + i + '.png' })))
  const list = name => ['-f', 'concat', '-safe', '0', '-i', work + '/' + name]
  const target = release + '/Set-Relay-demo.mp4'
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...list('a.txt'), ...list('b.txt'), ...list('stage.txt'), '-filter_complex',
    '[0]fps=30,scale=433:938[a];[1]fps=30,scale=433:938[b];[2]fps=30,format=rgba[s];color=0x050706:s=1920x1080:r=30[c];[c][a]overlay=880:71[x];[x][b]overlay=1391:71[y];[y][s]overlay=0:0,format=yuv420p[v]',
    '-map', '[v]', '-t', (end - start).toFixed(2), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '19', '-movflags', '+faststart', target])

  const clock = seconds => Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0')
  writeFileSync(work + '/chapters.json', JSON.stringify(chapters.map(({ at, title, text }) => ({ time: clock(at - start), title, text })), null, 2))
  console.log(target, clock(end - start), 'frames', asha.frames.length, dev.frames.length)
} finally {
  await close()
}
