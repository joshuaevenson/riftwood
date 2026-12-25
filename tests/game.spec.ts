import { test, expect, type Page } from '@playwright/test'

const freshSkills = { darkning: 0, potions: 0 }

function savedGame(page: Page) {
  return page.evaluate(() => JSON.parse(localStorage['gigi.riftwood.v1']))
}

async function tap(page: Page, x: number, y: number) {
  const rect = (await page.locator('canvas').boundingBox())!
  await page.mouse.click(rect.x + x / 1672 * rect.width, rect.y + y / 941 * rect.height)
}

async function defeatRaptor(page: Page, x: number, y: number, startingGold: number) {
  // Check every frame so a short cooldown can't fall between assertion retries.
  const waitForCooldown = (active: boolean) => page.waitForFunction(
    active => document.getElementById('cast')!.classList.contains('cooling') === active,
    active, { timeout: 7000 },
  )
  await tap(page, x, y)
  // The tap approaches and lands the first bolt. Three more should finish the fight.
  for (let hit = 1; hit <= 4; hit++) {
    if (hit > 1) await page.keyboard.press('Space')
    await waitForCooldown(true)
    await expect(page.locator('.gold')).toHaveText(String(hit === 4 ? startingGold + 10 : startingGold))
    await waitForCooldown(false)
  }
}

test.beforeEach(async ({ page }) => {
  page.on('pageerror', error => { throw error })
  await page.goto('/')
  await expect(page.locator('#hearts svg')).toHaveCount(5)
  await page.evaluate(() => document.fonts.ready)
})

test('visit the shop, spend gold, and reload', async ({ page }) => {
  await page.waitForTimeout(350)
  await page.screenshot({ path: 'test-results/field.png' })
  await tap(page, 470, 335)
  await expect(page.locator('#shop')).toBeVisible()
  await page.locator('#buy').click()
  await page.screenshot({ path: 'test-results/shop.png' })
  await expect(page.locator('#count')).toHaveText('×2')
  await page.locator('#buy').click()
  await expect(page.locator('#buy')).toBeDisabled()
  await page.keyboard.press('Escape')
  await expect(page.locator('#overlay')).toBeHidden()
  await page.reload()
  await expect(page.locator('#count')).toHaveText('×3')
  await expect(page.locator('.gold')).toHaveText('0')
})

test('walking up to the rift explains Rift Walking and E repeats the message', async ({ page }) => {
  await page.keyboard.down('ArrowUp')
  await page.keyboard.down('ArrowRight')
  // Stop on the first frame with a message so Gigi doesn't walk past the rift.
  await page.waitForFunction(() => !document.getElementById('note')!.hidden, undefined, { timeout: 12000 })
  await page.keyboard.up('ArrowRight')
  await page.keyboard.up('ArrowUp')
  const note = page.locator('#note')
  await expect(note).toHaveText('You need to learn Rift Walking to travel through the rift.')
  await page.screenshot({ path: 'test-results/rift.png' })
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await expect(note).toBeHidden()
  await page.keyboard.press('KeyE')
  await expect(note).toBeVisible()
  await expect(note).toContainText('Rift Walking')
  await expect(page.locator('#area')).toHaveText('Riftwood Glade')
})

test('short range, damage, healing, victory and reset', async ({ page }) => {
  await page.keyboard.press('Space')
  await expect(page.locator('#note')).toContainText('closer')
  await page.keyboard.press('q')
  await page.keyboard.press('k')
  await expect(page.locator('#darkning span')).toHaveText('0 / 40 hits')
  await expect(page.locator('#potions span')).toHaveText('0 / 12 drinks')
  await page.keyboard.press('k')
  await page.keyboard.down('ArrowRight')
  await expect(page.locator('#hearts .empty')).toHaveCount(1, { timeout: 9000 })
  await page.keyboard.up('ArrowRight')
  await page.keyboard.press('KeyQ')
  await expect(page.locator('#count')).toHaveText('×0')
  await expect(page.locator('#hearts .empty')).toHaveCount(0)
  await page.keyboard.down('Space')
  await page.screenshot({ path: 'test-results/combat.png' })
  await expect(page.locator('.gold')).toHaveText('20', { timeout: 9500 })
  await page.keyboard.up('Space')
  await expect(page.locator('#note')).toContainText('defeated')
  expect((await savedGame(page)).skills).toEqual({ darkning: 4, potions: 1 })
  await page.reload()
  await expect(page.locator('.gold')).toHaveText('20')
  await page.keyboard.press('Escape')
  await page.locator('#restart').click()
  await page.locator('#restart').click()
  await expect(page.locator('.gold')).toHaveText('10')
  expect((await savedGame(page)).skills).toEqual(freshSkills)
})

test('the raptor can defeat Gigi and retry restores her health', async ({ page }) => {
  await tap(page, 1170, 495)
  await expect(page.locator('#title')).toHaveText('Gigi fell', { timeout: 24000 })
  await page.locator('#restart').click()
  await expect(page.locator('#hearts .empty')).toHaveCount(0)
  await expect(page.locator('#overlay')).toBeHidden()
})

test('walk south, defeat both Fork raptors and fight them again on return', async ({ page }) => {
  test.slow()
  const area = page.locator('#area')
  for (const gold of [10, 30]) {
    await page.keyboard.down('ArrowDown')
    await expect(area).toHaveText('Riftwood Fork')
    await page.keyboard.up('ArrowDown')
    await page.waitForTimeout(400)
    await page.screenshot({ path: `test-results/fork-${gold}.png` })
    await expect(page.locator('#interact')).toBeHidden()
    await page.keyboard.press('KeyE')
    await expect(page.locator('#shop')).toBeHidden()

    await defeatRaptor(page, 410, 463, gold)
    await defeatRaptor(page, 1262, 508, gold + 10)
    await page.locator('#exit').click()
    await expect(area).toHaveText('Riftwood Glade')
    expect(await savedGame(page)).toMatchObject({ area: 'glade', gold: gold + 20 })
  }
  await tap(page, 470, 335)
  await expect(page.locator('#shop')).toBeVisible()
})

test('the Glade raptor returns at full health after travel', async ({ page }) => {
  await defeatRaptor(page, 1170, 483, 10)
  await page.locator('#exit').click()
  await expect(page.locator('#area')).toHaveText('Riftwood Fork')
  await page.locator('#exit').click()
  await expect(page.locator('#area')).toHaveText('Riftwood Glade')
  await defeatRaptor(page, 1170, 483, 20)
})

test('reloading the Fork keeps player progress and discards old monster health', async ({ page }) => {
  const player = { area: 'fork', hearts: 4, gold: 25, potions: 2 }
  await page.evaluate(player => {
    localStorage['gigi.riftwood.v1'] = JSON.stringify({ ...player, raptor: 0, west: 0, east: 1 })
  }, player)
  await page.reload()
  await expect(page.locator('#area')).toHaveText('Riftwood Fork')
  expect(await savedGame(page)).toEqual({ ...player, skills: freshSkills })
  await defeatRaptor(page, 1262, 508, 25)
  await page.reload()
  await expect(page.locator('#area')).toHaveText('Riftwood Fork')
  await defeatRaptor(page, 1262, 508, 35)
})

test('an original save opens in the Glade and starting over resets player progress', async ({ page }) => {
  await page.evaluate(() => {
    localStorage['gigi.riftwood.v1'] = JSON.stringify({ hearts: 3, potions: 2, gold: 15, raptor: 0 })
  })
  await page.reload()
  await expect(page.locator('.gold')).toHaveText('15')
  expect(await savedGame(page)).toEqual({ area: 'glade', hearts: 3, gold: 15, potions: 2, skills: freshSkills })
  await tap(page, 836, 836)
  await expect(page.locator('#area')).toHaveText('Riftwood Fork')
  await expect(page.locator('#hearts .empty')).toHaveCount(2)
  await expect(page.locator('#count')).toHaveText('×2')
  await page.keyboard.down('w')
  await expect(page.locator('#area')).toHaveText('Riftwood Glade')
  await page.keyboard.up('w')
  await page.locator('#exit').click()
  await expect(page.locator('#area')).toHaveText('Riftwood Fork')
  await page.keyboard.press('Escape')
  await page.locator('#restart').click()
  await page.locator('#restart').click()
  await expect(page.locator('#area')).toHaveText('Riftwood Glade')
  expect(await savedGame(page)).toEqual({ area: 'glade', hearts: 5, gold: 10, potions: 1, skills: freshSkills })
})

test('touch controls in portrait and landscape', async ({ browser }) => {
  test.slow()
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true })
  await page.goto('/')
  await expect(page.locator('#hearts svg')).toHaveCount(5)
  await page.screenshot({ path: 'test-results/portrait.png' })
  await page.locator('#open-skills').tap()
  await expect(page.locator('#skills')).toBeVisible()
  await page.screenshot({ path: 'test-results/skills-portrait.png' })
  await page.locator('#resume').tap()
  const rect = (await page.locator('canvas').boundingBox())!
  await page.touchscreen.tap(rect.x + rect.width * .28, rect.y + rect.height * .34)
  await expect(page.locator('#shop')).toBeVisible({ timeout: 9000 })
  await page.locator('#buy').tap()
  await page.locator('#resume').tap()
  await page.locator('#exit').tap()
  await expect(page.locator('#area')).toHaveText('Riftwood Fork')
  await page.waitForTimeout(400)
  await page.screenshot({ path: 'test-results/fork-portrait.png' })
  await page.setViewportSize({ width: 844, height: 390 })
  await page.screenshot({ path: 'test-results/landscape.png' })
  await page.locator('#open-skills').tap()
  await expect(page.locator('#skills')).toBeVisible()
  await page.screenshot({ path: 'test-results/skills-landscape.png' })
  await page.locator('#resume').tap()
  await page.locator('#exit').tap()
  await expect(page.locator('#area')).toHaveText('Riftwood Glade')
  const glade = (await page.locator('canvas').boundingBox())!
  await page.touchscreen.tap(glade.x + glade.width * .78, glade.y + glade.height * .23)
  await expect(page.locator('#note')).toContainText('Rift Walking', { timeout: 12000 })
  await expect(page.locator('#area')).toHaveText('Riftwood Glade')
  await page.screenshot({ path: 'test-results/rift-touch.png' })
  await page.locator('#pause').tap()
  await expect(page.locator('#help')).toBeVisible()
  await page.close()
})

test('Darkning levels on a hit, saves mid-fight and defeats the next raptor in three hits', async ({ page }) => {
  await page.evaluate(() => {
    localStorage['gigi.riftwood.v1'] = JSON.stringify({
      hearts: 5, potions: 2, gold: 10, skills: { darkning: 39, potions: 7 },
    })
  })
  await page.reload()
  await expect(page.locator('#hearts svg')).toHaveCount(5)
  await page.locator('#open-skills').click()
  await expect(page.locator('#darkning span')).toHaveText('39 / 40 hits')
  await expect(page.locator('#darkning p')).toHaveText('3 damage per hit')
  await page.screenshot({ path: 'test-results/skills.png' })
  await page.keyboard.press('Escape')
  await tap(page, 1170, 483)
  await expect(page.locator('#level-up')).toHaveText('Darkning reached level 2!')
  await page.screenshot({ path: 'test-results/level-up.png' })
  await page.keyboard.press('k')
  await expect(page.locator('#darkning b')).toHaveText('Level 2')
  await expect(page.locator('#darkning span')).toHaveText('0 / 80 hits')
  await expect(page.locator('#darkning p')).toHaveText('4 damage per hit')
  await page.keyboard.press('q')
  expect((await savedGame(page)).skills).toEqual({ darkning: 40, potions: 7 })
  await page.reload()
  await expect(page.locator('#hearts svg')).toHaveCount(5)
  await tap(page, 1170, 483)
  await expect.poll(async () => (await savedGame(page)).skills.darkning).toBe(41)
  await page.keyboard.down('Space')
  await expect(page.locator('.gold')).toHaveText('20')
  await page.keyboard.up('Space')
  expect((await savedGame(page)).skills).toEqual({ darkning: 43, potions: 7 })
})

test('potions grant bonus hearts, persist through travel and update the shop', async ({ page }) => {
  await page.evaluate(() => {
    localStorage['gigi.riftwood.v1'] = JSON.stringify({
      hearts: 2, potions: 2, gold: 10, skills: { darkning: -9, potions: 11 },
    })
  })
  await page.reload()
  await expect(page.locator('#hearts svg')).toHaveCount(5)
  await page.locator('#drink').click()
  await expect(page.locator('#level-up')).toHaveText('Potions reached level 2!')
  await expect(page.locator('#bonus')).toHaveText('+1')
  await page.keyboard.press('q')
  expect(await savedGame(page)).toMatchObject({ hearts: 6, potions: 1, skills: { darkning: 0, potions: 12 } })
  await page.locator('#exit').click()
  await expect(page.locator('#area')).toHaveText('Riftwood Fork')
  await page.reload()
  await expect(page.locator('#bonus')).toBeVisible()
  await page.keyboard.press('k')
  await expect(page.locator('#potions span')).toHaveText('0 / 24 drinks')
  await expect(page.locator('#potions p')).toHaveText('4 hearts per potion')
  await page.locator('#resume').click()
  await page.locator('#exit').click()
  await expect(page.locator('#area')).toHaveText('Riftwood Glade')
  await tap(page, 470, 335)
  await expect(page.locator('#shop')).toBeVisible({ timeout: 10000 })
  await expect(page.locator('#healing')).toHaveText('Restores 4 hearts')
})
