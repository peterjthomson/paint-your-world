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

test('Creator Stories is a separate square playlist and switches back to game clips', async ({ page }) => {
  await page.route('https://**/*', (route) => route.abort())
  const media = []
  page.on('request', (request) => {
    if (request.url().includes('/stories/')) media.push(request.url())
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Settings' }).click()
  expect(media).toEqual([])
  await page.getByRole('button', { name: 'Creator Stories' }).click()
  await expect(page.getByRole('heading', { name: 'Creator Stories' })).toBeVisible()
  await expect(page.locator('#playlist button')).toHaveCount(5)
  for (const id of ['voice', 'helpers', 'puppy', 'wings', 'tour']) {
    await page
      .locator('#playlist button')
      .filter({ has: page.locator('img[src="/stories/' + id + '.jpg"]') })
      .click()
    await expect(page).toHaveURL(new RegExp('clip=' + id + '$'))
    await expect(page.locator('#downloadClip')).toHaveAttribute('href', '/stories/' + id + '.mp4')
    const video = page.locator('#screen video')
    await expect(video).toHaveJSProperty('videoWidth', 1080)
    await expect(video).toHaveJSProperty('videoHeight', 1080)
    await expect.poll(() => video.evaluate((v) => v.currentTime)).toBeGreaterThan(0)
  }
  await page.getByRole('button', { name: 'Close clips' }).click()
  await page.locator('#openClips').click()
  await expect(page.locator('#playlist button')).toHaveCount(7)
  await expect(page.locator('#screen video')).toHaveAttribute('src', '/clips/trailer.mp4')
  await expect(page.locator('#storyByline')).toBeHidden()
})

test('a story link opens the selected film with square framing on a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/?clip=puppy')
  await expect(page.locator('#playlist [aria-pressed="true"]')).toHaveAccessibleName('How to adopt a puppy')
  await expect(page.locator('#clipActions')).toBeInViewport({ ratio: 1 })
  const screen = await page.locator('#screen').boundingBox()
  expect(screen.width).toBeCloseTo(screen.height)
  await expect(page.locator('#screen video')).toHaveAttribute('src', '/stories/puppy.mp4')
  const download = page.waitForEvent('download')
  await page.locator('#downloadClip').click()
  const f = await download
  expect(statSync(await f.path()).size).toBe(statSync('public/stories/puppy.mp4').size)
})
