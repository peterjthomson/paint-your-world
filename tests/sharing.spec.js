import { expect, test } from '@playwright/test'
import { statSync } from 'node:fs'

test('the game loads no clip media until requested and closes back to Settings', async ({ page }) => {
  const media = []
  page.on('request', (r) => {
    if (r.url().includes('/clips/')) media.push(r.url())
  })
  await page.route('https://**/*', (route) => route.abort())
  await page.goto('/')
  await page.getByRole('button', { name: 'Settings' }).click()
  expect(media).toEqual([])
  await page.getByRole('button', { name: 'Share clips' }).click()
  await expect(page.locator('#cinema')).toBeVisible()
  await expect(page.locator('#playlist button')).toHaveCount(7)
  const video = page.locator('#screen video')
  await expect(video).toHaveAttribute('src', '/clips/trailer.mp4')
  await expect(video).toHaveJSProperty('loop', true)
  await page.locator('#startClip').click()
  await expect(video).toHaveJSProperty('duration', 57.6)
  await expect.poll(() => video.evaluate((el) => el.currentTime)).toBeGreaterThan(0)
  await page.keyboard.press('Escape')
  await expect(page.locator('#settings')).toBeVisible()
  await expect(video).toHaveJSProperty('paused', true)
  await expect(page).not.toHaveURL(/clip=/)
})

test('a shared link plays before the game loads and switches clips on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 730 })
  const requests = []
  page.on('request', (r) => requests.push(r.url()))
  await page.route('https://**/*', (route) => route.abort())
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (url) => {
          window.copied = url
        },
      },
    })
    navigator.canShare = () => true
    navigator.share = async ({ files }) => {
      window.sent = [files[0].name, files[0].size, files[0].type]
    }
  })
  await page.goto('/?clip=world&private=here')
  const video = page.locator('#screen video')
  await expect(page.locator('#clipActions')).toBeInViewport({ ratio: 1 })
  await expect(page.locator('#playlist [aria-pressed="true"]')).toHaveAccessibleName('Explore the world')
  await expect(video).toHaveAttribute('src', '/clips/world.mp4')
  await page.getByRole('button', { name: 'Grow a garden' }).click()
  await expect(page).toHaveURL(/clip=garden/)
  await expect(video).toHaveJSProperty('duration', 9.6)
  await expect.poll(() => video.evaluate((el) => el.currentTime)).toBeGreaterThan(0)
  await page.locator('#copyClip').click()
  expect(await page.evaluate(() => window.copied)).toBe(new URL('/?clip=garden', page.url()).href)
  const size = statSync('public/clips/garden.mp4').size
  await page.locator('#sendClip').click()
  await expect
    .poll(() => page.evaluate(() => window.sent))
    .toEqual(['create-and-explore-garden.mp4', size, 'video/mp4'])
  const download = page.waitForEvent('download')
  await page.locator('#downloadClip').click()
  const file = await download
  expect(file.suggestedFilename()).toBe('create-and-explore-garden.mp4')
  expect(statSync(await file.path()).size).toBe(size)
  expect(requests.some((url) => url.includes('/data/') || url.includes('three-core'))).toBe(false)
  await page.getByRole('button', { name: 'Play game' }).click()
  await expect(page.locator('#cinema')).toBeHidden()
  await expect(page).toHaveURL(/\/?\?private=here$/)
  await page.locator('#settingsButton').click()
  await expect(page.locator('#openClips')).toBeVisible()
})
