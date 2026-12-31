/** Choose the plan in setup. Equipment is exactly "Open space" plus the labels given. */
export async function preparePlan(page, options = {}) {
  const { name = 'Gym buddy', goal, equipment = [], minutes = 45, days = 3, regular = false } = options
  await page.getByRole('button', { name: /^(Get started|Set up my workout)$/ }).click()
  await page.getByLabel('Gym nickname').fill(name)
  if (goal) await page.getByText(goal, { exact: true }).click()
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await page.getByText(minutes + ' min', { exact: true }).click()
  await page.getByText(regular ? 'Lift regularly' : 'New to lifting', { exact: true }).click()

  // Only the days already chosen can be removed, so add first and then trim to the wanted number.
  const chosen = async () => page.locator('.day-select [aria-pressed=true]').count()
  for (const [pressed, enough] of [['false', async () => await chosen() >= days], ['true', async () => await chosen() <= days]]) {
    while (!await enough()) await page.locator('.day-select [aria-pressed=' + pressed + ']').last().click()
  }
  await page.getByText('Fine-tune equipment', { exact: false }).click()
  for (const box of await page.getByRole('group', { name: /^Equipment at/ }).getByRole('checkbox').all()) {
    if (await box.isDisabled()) continue
    const label = await box.evaluate(input => input.parentElement.textContent)
    if (await box.isChecked() !== equipment.includes(label)) await box.click()
  }
}

export async function enterApp(page, options) {
  await preparePlan(page, options)
  await page.getByRole('button', { name: 'Show my workout' }).click()
}

export const mainAction = page => page.locator('.workout-actions .primary')

/** Do one set, then use "Finish early". */
export async function finishVisit(page) {
  await mainAction(page).click()
  await page.getByRole('button', { name: /^Move \d+ of \d+$/ }).click()
  await page.getByRole('button', { name: 'Finish early' }).click()
}
