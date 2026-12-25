import { test, expect } from '@playwright/test'

const marks = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('fox-v1:paint') || '[]'))
const location = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('fox-v1:location')).place)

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
  await expect(page.locator('#minimap')).toBeEnabled()
  await expect(page.locator('#notice')).toBeEmpty()
  await expect(page.locator('#undo')).toBeDisabled()
})

test('neighbours are read only and home colours survive a map trip', async ({ page }) => {
  const profile = () => page.evaluate(() => JSON.parse(localStorage.getItem('fox-v1:life')))
  const before = await profile()
  await page.mouse.click(468, 220)
  await expect(page.locator('#roomTitle')).toContainText('Neighbour')
  await expect(page.getByRole('button', { name: 'Decorate' })).toHaveCount(0)
  await page.mouse.click(842, 325)
  await page.keyboard.press('4')
  await page.keyboard.press('m')
  await expect(page.locator('#atlas')).toBeHidden()
  expect(await profile()).toEqual(before)
  await page.getByText('Back outside').click()
  await page.locator('#myHome').click()
  await page.getByLabel('Roof Ocean').click()
  await page.getByLabel('Door Petal').click()
  await page.getByText('Save', { exact: true }).click()
  const changed = await profile()
  expect(changed.colours).toMatchObject({ Roof: '#395a86', Door: '#ee91a9' })
  expect(await marks(page)).toEqual([])
  await page.locator('#minimap').click()
  await page.getByRole('searchbox').fill('Duders Avenue')
  await page.keyboard.press('Enter')
  await page.locator('#results button').first().click()
  await page.locator('#go').click()
  await expect(page.locator('#name')).toHaveText('Duders Avenue')
  await expect(page.locator('#rideName')).toHaveText('Plane')
  await expect(page.locator('#cruise')).toHaveText('Paint run')
  await page.keyboard.press('Digit1')
  await expect(page.locator('body')).not.toHaveAttribute('data-transfer', 'skydive', { timeout: 12000 })
  await expect(page.locator('#undo')).toBeDisabled()
  await page.locator('#myHome').click()
  await expect(page.locator('#name')).toHaveText('Devonport')
  await expect(page.getByLabel('Roof Ocean')).toHaveAttribute('aria-pressed', 'true')
  await page.getByLabel('Roof Honey').click()
  await page.getByLabel('Party flags for 15 Starbucks').click()
  await page.keyboard.press('Escape')
  expect(await profile()).toEqual(changed)
  await page.reload()
  await expect(page.locator('#minimap')).toBeEnabled()
  expect(await profile()).toEqual(changed)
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
  test('small screen supports a wardrobe, entering the cottage and the vehicle palette', async ({
    page,
  }, info) => {
    await page.setViewportSize({ width: 375, height: 730 })
    for (const id of ['me', 'myHome', 'shop', 'wallet', 'minimap', 'settingsButton', 'touch']) {
      await expect(page.locator('#' + id)).toBeInViewport({ ratio: 1 })
    }
    await expect(page.locator('#brush')).toHaveCount(0)
    await page.locator('#me').tap()
    await page.getByRole('button', { name: 'Zoom', exact: true }).tap()
    await page.getByText('Penguin', { exact: true }).tap()
    await expect(page.getByRole('button', { name: 'Full', exact: true })).toBeInViewport({ ratio: 1 })
    await page.screenshot({ path: info.outputPath('mobile-look.jpg') })
    await page.getByText('Wear it').tap()
    await page.locator('#myHome').tap()
    await page.screenshot({ path: info.outputPath('mobile-home.jpg') })
    await page.getByRole('button', { name: 'Go inside' }).tap()
    await expect(page.locator('#touch')).toBeVisible()
    await page.screenshot({ path: info.outputPath('mobile-room.jpg') })
    await page.getByRole('button', { name: 'Decorate' }).tap()
    await page.locator('.inventory button').first().tap()
    await page.screenshot({ path: info.outputPath('mobile-place.jpg') })
    await page.getByText('Cancel').tap()
    await page.getByText('Done').tap()
    await page.getByText('Outside', { exact: true }).tap()
    await page.locator('#toggleRide').tap()
    await page.locator('#modes button[title=Car]').tap()
    await expect(page.locator('#flow')).toBeInViewport({ ratio: 1 })
    await page.locator('#pattern').tap()
    await expect(page.locator('#sizes')).toBeInViewport({ ratio: 1 })
    await page.getByRole('button', { name: 'Large' }).tap()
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
    await page.locator('#toggleRide').click()
    await page.locator('#modes').getByRole('button', { name: mode, exact: true }).click()
    await page.keyboard.down('w')
    await frames(13)
    await page.keyboard.up('w')
    await frames(2)
  }
  await ride('Car')
  await expect(page.locator('#flow')).toHaveAttribute('aria-pressed', 'false')
  expect(await marks(page)).toEqual([])
  await page.locator('#flow').click()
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
  await page.keyboard.press('4')
  await expect(page.locator('#flow')).toHaveAttribute('aria-pressed', 'false')
  expect(await marks(page)).toEqual(rails)
})
