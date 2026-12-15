import { test, expect } from '@playwright/test'
import { PNG } from 'pngjs'

const marks = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('fox-v1:paint') || '[]'))
const location = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('fox-v1:location')).place)

// Check the WebGL result, not only the saved data. Is the painted star
// actually visible on the cottage after reloading the neighbourhood?
async function painted(page) {
  const { data } = PNG.sync.read(await page.screenshot({ clip: { x: 340, y: 180, width: 186, height: 140 } }))
  let grape = 0,
    coral = 0
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b] = data.subarray(i, i + 3)
    if (b > 220 && r > 135 && r < 180 && g < 128) grape++
    if (r > 238 && g < 105 && b > 72 && b < 105) coral++
  }
  return grape > 300 && coral > 140
}

test.beforeEach(async ({ page }) => {
  // Avoid automated requests to community-run services. Both stops are
  // real locations in the bundled vector/elevation tile.
  await page.route('https://tile.openstreetmap.org/**', (route) => route.fulfill({ status: 204 }))
  await page.route('https://photon.komoot.io/**', (route) =>
    route.fulfill({
      json: {
        features: [
          {
            geometry: { coordinates: [174.8051, -36.8299] },
            properties: { name: 'Duders Avenue', city: 'Devonport', country: 'New Zealand' },
          },
        ],
      },
    }),
  )
  await page.goto('/')
  await expect(page.locator('#mapButton')).toBeEnabled()
  await expect(page.locator('#notice')).toBeEmpty()
  await expect(page.locator('#undo')).toBeDisabled()
})

test('layer patterns, erase, undo, travel, reload and restore a cottage', async ({ page }) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.mouse.click(468, 220)
  await page.getByTitle('Grape').click()
  await page.locator('#pattern').click()
  await page.getByRole('button', { name: 'Star', exact: true }).click()
  await page.mouse.click(396, 260)
  const [a, b] = await marks(page)
  expect(a.owner).toBe(b.owner)
  expect([a.pattern, b.pattern]).toEqual([0, 1])
  expect(a.color).not.toBe(b.color)
  await expect.poll(() => painted(page)).toBe(true)

  await page.locator('#erase').click()
  await page.mouse.click(396, 260)
  expect(await marks(page)).toEqual([a])
  await page.keyboard.press('z')
  expect(await marks(page)).toEqual([a, b])
  await page.locator('#brush').click()
  await page.mouse.click(908, 485)
  expect((await marks(page))[2].owner).toMatch(/^roads\//)
  await page.locator('#undo').click()
  expect(await marks(page)).toEqual([a, b])

  await page.locator('#mapButton').click()
  await page.getByRole('searchbox').fill('Duders Avenue')
  await page.keyboard.press('Enter')
  await page.locator('#results button').first().click()
  await page.locator('#go').click()
  await expect(page.locator('#name')).toHaveText('Duders Avenue')
  await expect(page.locator('#undo')).toBeDisabled()
  expect(await painted(page)).toBe(false)
  await page.locator('#mapButton').click()
  await page.locator('#home').click()
  await page.locator('#go').click()
  await expect(page.locator('#name')).toHaveText('Devonport')
  await expect.poll(() => painted(page)).toBe(true)
  await page.reload()
  await expect.poll(() => painted(page)).toBe(true)
  expect(await marks(page)).toEqual([a, b])
  await page.locator('#pattern').click()
  await page.locator('#restore').click()
  await page.mouse.click(468, 220)
  expect(await marks(page)).toEqual([])
  expect(await painted(page)).toBe(false)
  await page.locator('#undo').click()
  await expect.poll(() => painted(page)).toBe(true)
  expect(errors).toEqual([])
})

test('move the fox, orbit and resume at the same spot', async ({ page }) => {
  const before = await location(page)
  await page.mouse.move(600, 300)
  await page.mouse.down()
  await page.mouse.move(540, 290, { steps: 4 })
  await page.mouse.up()
  await page.keyboard.down('w')
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        let frames = 0
        function tick() {
          if (++frames > 10) resolve()
          else requestAnimationFrame(tick)
        }
        tick()
      }),
  )
  await page.keyboard.up('w')
  await page.reload()
  await expect(page.locator('#undo')).toBeDisabled()
  const after = await location(page)
  expect(after.lat).toBeGreaterThan(before.lat)
  expect(await marks(page)).toEqual([])
  await page.reload()
  await expect(page.locator('#undo')).toBeDisabled()
  expect((await location(page)).lat).toBeCloseTo(after.lat, 7)
})

test.describe('mobile', () => {
  test.use({ hasTouch: true })
  test('small touch screen keeps all painting controls visible', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 730 })
    for (const id of ['brush', 'erase', 'undo', 'mapButton', 'help']) {
      await expect(page.locator('#' + id)).toBeInViewport({ ratio: 1 })
    }
    await page.locator('#pattern').click()
    await expect(page.locator('#sizes')).toBeInViewport({ ratio: 1 })
    await page.getByRole('button', { name: 'Large' }).click()
    await expect(page.locator('#touch')).toBeVisible()
    await page.touchscreen.tap(320, 552)
    expect((await marks(page))[0].size).toBe(5.5)
    await page.locator('#toggleRide').tap()
    await page.locator('#modes button[title=Car]').tap()
    await expect(page.locator('#flow')).toBeInViewport({ ratio: 1 })
  })
})

test('vehicle trails, spray, paint switch and undo', async ({ page }) => {
  const frames = (count) =>
    page.evaluate(
      (count) =>
        new Promise((resolve) => {
          function tick() {
            if (--count <= 0) resolve()
            else requestAnimationFrame(tick)
          }
          tick()
        }),
      count,
    )
  const ride = async (mode) => {
    await page.locator('#modes').getByRole('button', { name: mode, exact: true }).click()
    await page.keyboard.down('w')
    await frames(13)
    await page.keyboard.up('w')
    await frames(2)
  }
  await ride('Car')
  const trail = await marks(page)
  expect(trail.length).toBeGreaterThan(0)
  expect(trail.every((mark) => mark.pattern === 8)).toBe(true)
  await page.keyboard.press('Space')
  await expect(page.locator('#flow')).toHaveAttribute('aria-pressed', 'false')
  await page.keyboard.down('w')
  await frames(8)
  await page.keyboard.up('w')
  expect(await marks(page)).toEqual(trail)
  await page.locator('#undo').click()
  expect(await marks(page)).toEqual([])
  await page.locator('#flow').click()
  await ride('Train')
  const rails = await marks(page)
  expect(rails.length).toBeGreaterThan(0)
  expect(rails.every((mark) => mark.pattern === 9)).toBe(true)
  await page.getByTitle('Ocean').click()
  await ride('Plane')
  const spray = (await marks(page)).slice(rails.length)
  expect(spray.length).toBeGreaterThan(0)
  expect(spray.every((mark) => mark.pattern === 0 && mark.color === '#30adfa')).toBe(true)
  await page.locator('#undo').click()
  expect(await marks(page)).toEqual(rails)
  await page.reload()
  await expect(page.locator('#undo')).toBeEnabled()
  expect(await marks(page)).toEqual(rails)
})
