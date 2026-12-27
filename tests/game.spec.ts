import { test, expect, type Page } from '@playwright/test'

const freshSkills = { darkning: 0, potions: 0 }

function savedGame(page: Page) {
  return page.evaluate(() => JSON.parse(localStorage['gigi.riftwood.v1']))
}

async function tap(page: Page, x: number, y: number, touch = false) {
  const rect = (await page.locator('canvas').boundingBox())!
  const px = rect.x + x / 1672 * rect.width
  const py = rect.y + y / 941 * rect.height
  if (touch) await page.touchscreen.tap(px, py)
  else await page.mouse.click(px, py)
}

async function defeatRaptor(page: Page, x: number, y: number, startingGold: number) {
  await tap(page, x, y)
  await expect(page.locator('.gold')).toHaveText(String(startingGold + 10), { timeout: 15000 })
}

async function visitMum(page: Page, touch = false) {
  await tap(page, 470, 335, touch)
  await expect(page.locator('#area')).toHaveText('Gigi’s Home', { timeout: 9000 })
  await expect(page.locator('#conversation')).toBeHidden()
  await tap(page, 460, 252, touch)
  await expect(page.locator('#words')).toContainText('Welcome home', { timeout: 9000 })
  if (touch) await page.screenshot({ path: 'test-results/mobile-home.png' })
  for (let line = 0; line < 3; line++) {
    if (touch) await page.locator('#speech').tap()
    else await page.keyboard.press('e')
  }
  await expect(page.locator('#speech')).toBeHidden()
  await expect(page.locator('#shop')).toBeVisible({ timeout: 9000 })
}

test.beforeEach(async ({ page }) => {
  page.on('pageerror', error => { throw error })
  await page.goto('/')
  await expect(page.locator('#hearts svg')).toHaveCount(5)
  await page.evaluate(() => document.fonts.ready)
})

test('keyboard play keeps moving when switching spells and never starts a conversation on entry', async ({ page }) => {
  test.setTimeout(60000)
  await page.evaluate(() => {
    localStorage['gigi.riftwood.v1'] = JSON.stringify({
      area: 'glade', hearts: 5, gold: 10, potions: 1, passenger: { rescued: true, spell: 'summon' },
    })
  })
  await page.reload()
  await expect(page.locator('#choose-spell kbd')).toHaveText('1')
  await expect(page.locator('#cast')).toContainText('Summon')
  const keys = page.keyboard
  await keys.down('ArrowLeft')
  await keys.down('ArrowUp')
  await keys.press('1')
  await expect(page.locator('#cast')).toContainText('Darkning')
  await page.waitForFunction(() => !document.getElementById('hint')!.hidden, undefined, { timeout: 8000 })
  await keys.up('ArrowLeft')
  await keys.up('ArrowUp')
  await keys.press('e')
  await expect(page.locator('#area')).toHaveText('Gigi’s Home')
  await expect(page.locator('#speech')).toBeHidden()
  await keys.press('e')
  await expect(page.locator('#shop')).toBeHidden()
  await keys.down('a')
  await keys.down('w')
  await page.waitForFunction(() => !document.getElementById('hint')!.hidden, undefined, { timeout: 8000 })
  await keys.up('a')
  await keys.up('w')
  await expect(page.locator('#speech')).toBeHidden()
  await expect(page.locator('#visit')).toBeVisible()
  await expect(page.locator('#visit')).toContainText('Talk to Mum')
  await keys.press('e')
  await expect(page.locator('#speaker')).toHaveText('Gigi')
  const gigi = (await page.locator('#speech').boundingBox())!
  await page.screenshot({ path: 'test-results/gigi-reply.png' })
  await keys.press('Enter')
  await expect(page.locator('#speaker')).toHaveText('Mum')
  const mum = (await page.locator('#speech').boundingBox())!
  expect(mum.y + mum.height / 2).toBeLessThan(gigi.y + gigi.height / 2)
  await keys.press('Space')
  await expect(page.locator('#buy')).toBeFocused()
  await keys.press('ArrowDown')
  await expect(page.locator('#resume')).toBeFocused()
  await keys.press('ArrowUp')
  await keys.press('Enter')
  await expect(page.locator('#count')).toHaveText('×2')
  await keys.press('Escape')
  await keys.press('m')
  await expect(page.locator('#sound')).toHaveClass(/silent/)
  await keys.press('m')
  await keys.press('Escape')
  await keys.press('ArrowUp')
  await expect(page.locator('#replay')).toBeFocused()
  await keys.press('Escape')
  await keys.press('1')
  await expect(page.locator('#cast')).toContainText('Summon')
  await page.screenshot({ path: 'test-results/spell-key.png' })
})

test('visit the shop, spend gold, and reload', async ({ page }) => {
  await expect(page.locator('.gold')).toHaveText('20', { timeout: 13000 })
  await page.screenshot({ path: 'test-results/field.png' })
  await visitMum(page)
  await page.locator('#buy').click()
  await page.screenshot({ path: 'test-results/shop.png' })
  await expect(page.locator('#count')).toHaveText('×2')
  await expect(page.locator('.gold')).toHaveText('10')
  await page.locator('#buy').click()
  await expect(page.locator('#buy')).toBeDisabled()
  await page.keyboard.press('Escape')
  await expect(page.locator('#overlay')).toBeHidden()
  await page.reload()
  await expect(page.locator('#area')).toHaveText('Gigi’s Home')
  await expect(page.locator('#speech')).toBeHidden()
  await expect(page.locator('#count')).toHaveText('×3')
  await expect(page.locator('.gold')).toHaveText('0')
})

test('home stays safe on reload and Moth can scout the bedroom', async ({ page }) => {
  await page.evaluate(() => {
    localStorage['gigi.riftwood.v1'] = JSON.stringify({
      area: 'home', hearts: 1, gold: 0, potions: 0,
      passenger: { rescued: true, visit: 'returned', spell: 'summon' },
    })
  })
  await page.reload()
  await expect(page.locator('#area')).toHaveText('Gigi’s Home')
  await expect(page.locator('#speech')).toBeHidden()
  await tap(page, 1370, 310)
  await page.waitForTimeout(4500)
  await page.screenshot({ path: 'test-results/bedroom.png' })
  await page.keyboard.press('Space')
  await expect(page.locator('#words')).toContainText('shadow’s asleep', { timeout: 12000 })
  await page.keyboard.press('Enter')
  await page.locator('#exit').click()
  await expect(page.locator('#area')).toHaveText('Riftwood Glade', { timeout: 9000 })
  expect((await savedGame(page)).hearts).toBe(1)
})

test('walking up to the rift explains Rift Walking and E repeats the message', async ({ page }) => {
  await expect(page.locator('.gold')).toHaveText('20', { timeout: 13000 })
  await page.keyboard.down('ArrowUp')
  await page.keyboard.down('ArrowRight')
  // Stop on the first frame with a message so Gigi doesn't walk past the rift.
  await page.waitForFunction(() => !document.getElementById('rift-message')!.hidden, undefined, { timeout: 12000 })
  await page.keyboard.up('ArrowRight')
  await page.keyboard.up('ArrowUp')
  const note = page.locator('#rift-message')
  await expect(note).toContainText('Rift Walking')
  const box = (await note.boundingBox())!
  expect(box.y + box.height).toBeLessThan(384)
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
  // Walking into the first bite still hurts. Darkning attacks without any cast input.
  await page.keyboard.down('ArrowRight')
  await expect(page.locator('#hearts .empty')).toHaveCount(1, { timeout: 9000 })
  await page.keyboard.up('ArrowRight')
  await page.keyboard.press('KeyQ')
  await expect(page.locator('#count')).toHaveText('×0')
  await expect(page.locator('#hearts .empty')).toHaveCount(0)
  await page.screenshot({ path: 'test-results/combat.png' })
  await expect(page.locator('.gold')).toHaveText('20', { timeout: 9500 })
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
  await page.evaluate(() => {
    localStorage['gigi.riftwood.v1'] = JSON.stringify({
      hearts: 2, gold: 10, potions: 1, passenger: { rescued: true, spell: 'summon' },
    })
  })
  await page.reload()
  await expect(page.locator('#cast')).toContainText('Summon')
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
    await expect(page.locator('#action')).toBeHidden()
    await page.keyboard.press('KeyE')
    await expect(page.locator('#shop')).toBeHidden()

    await expect(page.locator('.gold')).toHaveText(String(gold + 10), { timeout: 13000 })
    await expect(page.locator('#speech')).toBeHidden()
    expect((await savedGame(page)).passenger?.met).toBeFalsy()
    await defeatRaptor(page, 1262, 508, gold + 10)
    await page.locator('#exit').click()
    await expect(area).toHaveText('Riftwood Glade')
    expect(await savedGame(page)).toMatchObject({ area: 'glade', gold: gold + 20 })
  }
  await visitMum(page)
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
  await expect(page.locator('.gold')).toHaveText('35', { timeout: 15000 })
  await page.reload()
  await expect(page.locator('#area')).toHaveText('Riftwood Fork')
  await expect(page.locator('.gold')).toHaveText('45', { timeout: 15000 })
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
  await visitMum(page, true)
  await page.locator('#buy').tap()
  await page.locator('#resume').tap()
  await page.locator('#exit').tap()
  await expect(page.locator('#area')).toHaveText('Riftwood Glade', { timeout: 12000 })
  await page.locator('#exit').tap()
  await expect(page.locator('#area')).toHaveText('Riftwood Fork', { timeout: 12000 })
  await page.waitForTimeout(400)
  await page.screenshot({ path: 'test-results/fork-portrait.png' })
  await page.setViewportSize({ width: 844, height: 390 })
  await page.screenshot({ path: 'test-results/landscape.png' })
  await page.locator('#open-skills').tap()
  await expect(page.locator('#skills')).toBeVisible()
  await page.screenshot({ path: 'test-results/skills-landscape.png' })
  await page.locator('#resume').tap()
  await page.locator('#exit').tap()
  await expect(page.locator('#area')).toHaveText('Riftwood Glade', { timeout: 12000 })
  const glade = (await page.locator('canvas').boundingBox())!
  await page.touchscreen.tap(glade.x + glade.width * .78, glade.y + glade.height * .23)
  await expect(page.locator('#rift-message')).toBeVisible({ timeout: 12000 })
  await expect(page.locator('#rift-message')).toContainText('Rift Walking')
  await expect(page.locator('#area')).toHaveText('Riftwood Glade', { timeout: 12000 })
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
  await page.waitForFunction(() => !document.getElementById('level-up')!.hidden)
  await page.keyboard.press('k')
  await expect(page.locator('#level-up')).toHaveText('Darkning reached level 2!')
  await page.screenshot({ path: 'test-results/level-up.png' })
  await expect(page.locator('#darkning b')).toHaveText('Level 2')
  await expect(page.locator('#darkning span')).toHaveText('0 / 80 hits')
  await expect(page.locator('#darkning p')).toHaveText('4 damage per hit')
  await page.keyboard.press('q')
  expect((await savedGame(page)).skills).toEqual({ darkning: 40, potions: 7 })
  await page.reload()
  await expect(page.locator('#hearts svg')).toHaveCount(5)
  await expect(page.locator('.gold')).toHaveText('20', { timeout: 12000 })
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
  await visitMum(page)
  await expect(page.locator('#healing')).toHaveText('Restores 4 hearts')
})
