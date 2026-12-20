import { test, expect, type Page } from '@playwright/test'

async function tap(page: Page, x: number, y: number) {
  const rect = (await page.locator('canvas').boundingBox())!
  await page.mouse.click(rect.x + x / 1672 * rect.width, rect.y + y / 941 * rect.height)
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

test('short range, damage, healing, victory and reset', async ({ page }) => {
  await page.keyboard.press('Space')
  await expect(page.locator('#note')).toContainText('closer')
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
  await page.reload()
  await expect(page.locator('.gold')).toHaveText('20')
  await page.keyboard.press('Escape')
  await page.locator('#restart').click()
  await page.locator('#restart').click()
  await expect(page.locator('.gold')).toHaveText('10')
})

test('the raptor can defeat Gigi and retry restores her health', async ({ page }) => {
  await tap(page, 1170, 495)
  await expect(page.locator('#title')).toHaveText('Gigi fell', { timeout: 24000 })
  await page.locator('#restart').click()
  await expect(page.locator('#hearts .empty')).toHaveCount(0)
  await expect(page.locator('#overlay')).toBeHidden()
})

test('touch controls in portrait and landscape', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true })
  await page.goto('http://127.0.0.1:5173/')
  await expect(page.locator('#hearts svg')).toHaveCount(5)
  await page.screenshot({ path: 'test-results/portrait.png' })
  const rect = (await page.locator('canvas').boundingBox())!
  await page.touchscreen.tap(rect.x + rect.width * .28, rect.y + rect.height * .34)
  await expect(page.locator('#shop')).toBeVisible({ timeout: 9000 })
  await page.locator('#buy').tap()
  await page.locator('#resume').tap()
  await page.setViewportSize({ width: 844, height: 390 })
  await page.screenshot({ path: 'test-results/landscape.png' })
  await page.locator('#pause').tap()
  await expect(page.locator('#help')).toBeVisible()
  await page.close()
})
