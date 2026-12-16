import { test, expect } from '@playwright/test'

test('a private site can serve its own terrain and elevation files', async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: 'local-test', value: 'signed-in', url: baseURL, httpOnly: true }])
  const files = new Set()
  await page.route('https://**/*', (route) => route.abort())
  await page.route('**/data/**', async (route) => {
    const request = route.request()
    if (!(await request.headerValue('cookie'))?.includes('local-test=signed-in')) {
      return route.fulfill({ status: 401 })
    }
    files.add(new URL(request.url()).pathname)
    await route.continue()
  })
  await page.goto('/')
  await expect(page.locator('#adopt')).toBeVisible({ timeout: 12000 })
  expect(files).toContain('/data/devonport.pbf')
  expect(files).toContain('/data/devonport.png')
})
