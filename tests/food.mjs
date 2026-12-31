import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { openBrowser } from './browser-runtime.mjs'
import { enterApp } from './onboarding-helper.mjs'

const { browser, entry, close } = await openBrowser()
mkdirSync('test-output', { recursive: true })

function barcodePng(page, code) {
  return page.evaluate(value => {
    const L = ['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011']
    const parity = ['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG','LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL']
    const invert = pattern => pattern.replace(/[01]/g, digit => digit === '0' ? '1' : '0')
    let pixels = '101'
    for (let i = 1; i <= 6; i++) {
      const pattern = L[Number(value[i])]
      pixels += parity[Number(value[0])][i - 1] === 'L' ? pattern : invert(pattern).split('').reverse().join('')
    }
    pixels += '01010'
    for (let i = 7; i <= 12; i++) pixels += invert(L[Number(value[i])])
    pixels += '101'
    const canvas = document.createElement('canvas')
    canvas.width = 4 * (pixels.length + 26)
    canvas.height = 180
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = 'white'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.fillStyle = 'black'
    for (let i = 0; i < pixels.length; i++) if (pixels[i] === '1') ctx.fillRect(4 * (i + 13), 20, 4, 135)
    return canvas.toDataURL('image/png')
  }, code)
}

try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(entry)
  await enterApp(page)
  await page.getByRole('navigation').getByRole('button', { name: 'Food', exact: true }).click()
  const totals = page.locator('.summary-grid')
  await page.getByRole('button', { name: 'Set my targets' }).click()
  await page.getByLabel('Calories (kcal) target').fill('2100')
  await page.getByLabel('Protein (g) target').fill('140')
  await page.getByLabel('Carbs (g) target').fill('245')
  await page.getByLabel('Fat (g) target').fill('65')
  await page.getByRole('button', { name: 'Save targets' }).click()
  await page.getByText('2100 kcal remaining').waitFor()

  await page.getByRole('button', { name: 'Add to Breakfast' }).click()
  await page.getByLabel('Search foods').fill('banana raw')
  await page.getByRole('button', { name: /Bananas, raw.*USDA/ }).first().click()
  await page.getByLabel('Portion in grams').fill('200')
  await page.getByRole('button', { name: 'Save meal', exact: true }).click()
  assert.match(await totals.innerText(), /178/)
  assert.match(await totals.innerText(), /45\.7/)
  await page.getByText('1922 kcal remaining').waitFor()
  assert.equal(await totals.locator('.fuel-ring b').innerText(), '8%')
  const offset = Number(await totals.locator('.dial-arc').getAttribute('stroke-dashoffset'))
  assert(Math.abs(offset - (100 - 178 / 2100 * 100)) < 0.01)
  const carbs = totals.locator('.macro-meter[aria-label="Carbs target"]')
  assert.equal(await carbs.getAttribute('aria-valuenow'), '19')
  const scale = await carbs.locator('i').evaluate(el => new DOMMatrix(el.style.transform).a)
  assert(Math.abs(scale - 45.7 / 245) < 0.001)
  await page.getByRole('button', { name: /Edit Bananas, raw/ }).click()
  await page.getByLabel('Portion in grams').fill('100')
  await page.getByRole('button', { name: 'Save meal changes' }).click()
  assert.match(await totals.innerText(), /89/)
  await page.getByRole('button', { name: 'Save breakfast as a meal' }).click()
  await page.getByLabel('Saved meal name').fill('Breakfast starter')
  await page.getByRole('button', { name: 'Save meal group' }).click()

  await page.getByRole('button', { name: 'Saved meals', exact: true }).click()
  await page.getByRole('button', { name: /Breakfast starter.*food entries/ }).click()
  assert.match(await totals.innerText(), /178/)
  await page.getByRole('button', { name: /Edit Bananas, raw/ }).first().click()
  await page.getByRole('button', { name: 'Delete meal' }).click()
  await page.getByRole('button', { name: 'Remove meal' }).click()
  assert.match(await totals.innerText(), /89/)

  await page.getByRole('button', { name: 'Add to Lunch' }).click()
  await page.getByRole('button', { name: 'Quick add', exact: true }).click()
  await page.getByLabel('Meal name').fill('Sample yogurt')
  await page.getByLabel('Calories (kcal)', { exact: true }).fill('120')
  await page.getByLabel('Protein (g)', { exact: true }).fill('8')
  await page.getByLabel('Carbs (g)', { exact: true }).fill('14')
  await page.getByLabel('Save this as a custom food').check()
  await page.getByRole('button', { name: 'Save meal', exact: true }).click()
  assert.match(await totals.innerText(), /209/)
  assert.match(await totals.innerText(), /9\.1/)
  assert.match(await totals.innerText(), /36\.8/)
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.screenshot({ animations: 'disabled', path: 'test-output/food.png' })

  await page.getByRole('button', { name: 'Log a meal' }).click()
  await page.getByLabel('Search foods').fill('sample yogurt')
  await page.getByRole('button', { name: 'Sample yogurt My Foods · 120 kcal' }).click()
  await page.getByLabel('Meal name').inputValue().then(value => assert.equal(value, 'Sample yogurt'))
  await page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).click()

  const sampleCode = '3017620422003'
  const image = await barcodePng(page, sampleCode)
  await page.route('**/api/barcode?code=' + sampleCode, route => route.fulfill({
    json: { name: 'Barcode sample', barcode: sampleCode, kcal: 540, protein: 6.3, carbs: 58, fat: 31 },
  }))
  await page.getByRole('button', { name: 'Barcode', exact: true }).click()
  await page.getByLabel('Upload barcode photo').setInputFiles({
    name: 'sample-barcode.png', mimeType: 'image/png', buffer: Buffer.from(image.split(',')[1], 'base64'),
  })
  await page.getByText('Barcode read from the photo.', { exact: false }).waitFor()
  assert.equal(await page.getByLabel('Barcode numbers').inputValue(), sampleCode)
  await page.getByRole('button', { name: 'Look up product' }).click()
  await page.getByText('Barcode sample', { exact: true }).waitFor()
  await page.getByLabel('Portion in grams').fill('20')
  await page.getByRole('button', { name: 'Save meal', exact: true }).click()
  assert.match(await totals.innerText(), /317/)
  await page.getByRole('button', { name: 'Save lunch as a meal' }).click()
  await page.getByLabel('Saved meal name').fill('Yogurt recipe')
  await page.getByLabel('Servings this meal makes').fill('2')
  await page.getByRole('button', { name: 'Save meal group' }).click()
  await page.getByRole('button', { name: 'Saved meals', exact: true }).click()
  await page.getByRole('button', { name: /Yogurt recipe.*60 kcal per serving/ }).click()
  assert.match(await totals.innerText(), /377/)

  await page.getByRole('button', { name: '7-day trend' }).click()
  await page.getByRole('heading', { name: 'Calories logged in the last 7 days' }).waitFor()
  await page.getByRole('button', { name: 'Diary', exact: true }).click()
  await page.getByRole('button', { name: 'Previous diary day' }).click()
  assert.match(await totals.innerText(), /0/)
  await page.getByRole('button', { name: 'Next diary day' }).click()
  assert.match(await totals.innerText(), /377/)
  await page.reload()
  await page.getByRole('navigation').getByRole('button', { name: 'Food', exact: true }).click()
  assert.match(await page.locator('.summary-grid').innerText(), /377/)

  await page.getByRole('navigation').getByRole('button', { name: 'Together', exact: true }).click()
  await page.getByRole('button', { name: 'Invite a friend', exact: true }).click()
  await page.getByRole('button', { name: 'Share my lane and invite' }).click()
  const link = await page.getByRole('textbox', { name: 'Share link' }).inputValue()
  const packet = Buffer.from(new URL(link).hash.slice(7), 'base64url').toString()
  for (const privateText of ['Sample yogurt', 'customFoods', 'targets', 'savedMeals', 'meals', sampleCode]) {
    assert(!packet.includes(privateText))
  }
  assert.deepEqual(errors, [])
  console.log('Passed USDA search, targets, macro scaling, saved meals, custom items, actual barcode-image decoding, mocked product lookup, diary persistence, and share privacy.')
} finally {
  await close()
}
