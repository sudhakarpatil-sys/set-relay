import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { openBrowser } from './browser-runtime.mjs'
import { enterApp } from './onboarding-helper.mjs'

mkdirSync('test-output', { recursive: true })
const { browser, entry, close } = await openBrowser()
const errors = []
try {
  for (const [width,height,reduced] of [[390,844,false],[320,568,true],[375,812,false],[430,932,true],[1366,768,false]]) {
    const page = await browser.newPage({ viewport:{width,height}, reducedMotion:reduced?'reduce':'no-preference' })
    page.on('pageerror', e => errors.push(e.message))
    page.setDefaultTimeout(10000)
    await page.goto(entry)
    const check = async name => {
      await page.evaluate(() => document.fonts.ready)
      const layout = await page.evaluate(() => ({
        overflow:document.documentElement.scrollWidth-innerWidth,
        phone:document.querySelector('.phone').getBoundingClientRect().width,
        animations:document.getAnimations().filter(a => a.playState==='running').length,
      }))
      assert.equal(layout.overflow,0,name+' overflows at '+width)
      assert(layout.phone<=436 && layout.phone<=width)
      if (reduced) assert.equal(layout.animations,0,'Motion active on '+name)
      if (width===390) await page.screenshot({animations:'disabled',path:'test-output/'+name+'.png'})
    }
    const motion = async (selector,animation) => {
      const actual = await page.locator(selector).first().evaluate(el=>getComputedStyle(el).animationName)
      assert.equal(actual,reduced?'none':animation)
    }
    await motion('.plate-pair .front-plate','approach')
    await check('welcome')
    await enterApp(page,{name:'Rio',equipment:['Dumbbells']})
    const start = page.getByRole('button',{name:'Start my visit',exact:true})
    await start.waitFor()
    await check('today-plan')
    const bounds = await start.boundingBox()
    const nav = page.getByRole('navigation')
    assert(bounds.y+ bounds.height <= (await nav.boundingBox()).y, 'Hidden start at '+width)
    for (const tab of ['Together','Food','Progress','Today']) {
      await nav.getByRole('button',{name:tab,exact:true}).click()
      if (tab==='Together') await motion('.relay-track .lane-fill','handoff')
      if (tab==='Progress') await motion('.level-header .dial-arc','trace')
      await check('new-'+tab.toLowerCase())
    }
    await start.click()
    const sets = page.getByRole('progressbar',{name:'Checked sets'})
    assert.equal(await sets.getAttribute('aria-valuenow'),'0')
    const pose = () => page.locator('.form-illustration polyline').evaluateAll(lines=>lines.map(line=>[...line.animatedPoints].map(p=>p.x.toFixed(1)+','+p.y.toFixed(1)).join(' ')).join('|'))
    const moves = async () => { const before = await pose(); await page.waitForTimeout(700); return before !== await pose() }
    assert.equal(await moves(),!reduced,'Form clip on the workout')
    if (width===390) {
      await page.getByRole('button',{name:'Form guide',exact:true}).click()
      await page.locator('.drawer .form-illustration').waitFor()
      if (reduced) assert.equal(await page.getByRole('button',{name:'Pause the movement'}).count(),0)
      else {
        await page.locator('.focus-card .form-illustration').evaluate(svg=>svg.pauseAnimations())
        assert(await moves(),'Form clip in the guide')
        await page.screenshot({path:'test-output/form-guide.png'})
        await page.getByRole('button',{name:'Pause the movement'}).click()
        assert.equal(await moves(),false,'Paused clip still moves')
        await page.getByRole('button',{name:'Play the movement'}).click()
        assert(await moves(),'Clip resumes')
      }
      await page.getByRole('button',{name:'Close',exact:true}).click()
    }
    await page.getByRole('button',{name:'Complete set 1',exact:true}).click()
    assert.equal(await sets.getAttribute('aria-valuenow'),'1')
    await motion('.session-meter i.checked','ff-load')
    await page.locator('.rest-chip .dial-arc').waitFor()
    await check('new-rest')
    await page.getByRole('button',{name:'Start set 2'}).click()
    await page.locator('.rest-chip').waitFor({state:'detached'})
    await page.close()
    console.log('Layout, navigation, motion and set feedback passed at',width,height,reduced?'reduced':'standard')
  }
  assert.deepEqual(errors,[])
} finally {
  await close()
}
