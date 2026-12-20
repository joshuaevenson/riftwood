import { test, expect } from '@playwright/test'
import { preview } from 'vite'

test('production game loads under a static site subdirectory', async ({ page }) => {
  const server = await preview({
    base: '/gigi/',
    preview: { host: '127.0.0.1', port: 4182, strictPort: true },
  })
  try {
    const errors: string[] = []
    page.on('response', response => {
      if (!response.ok()) errors.push(response.url())
    })
    await page.goto('http://127.0.0.1:4182/gigi/')
    await expect(page.locator('#hearts svg')).toHaveCount(5)
    await page.locator('#exit').click()
    await expect(page.locator('#area')).toHaveText('Riftwood Fork')
    await page.locator('#pause').click()
    await expect(page.locator('#help')).toBeVisible()
    expect(errors).toEqual([])
  } finally {
    server.httpServer.close()
  }
})
