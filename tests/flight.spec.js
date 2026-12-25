import { test, expect } from '@playwright/test'
const marks = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('fox-v1:paint') || '[]'))
test('climb above Devonport, bank, return to paint height and land', async ({ page }, testInfo) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' || m.text().includes('Distant scenery unavailable')) errors.push(m.text())
  })
  await page.route('https://**/*', (route) => route.abort())
  await page.goto('/')
  await expect(page.locator('#minimap')).toBeEnabled()
  await expect(page.locator('#notice')).toBeEmpty()
  async function snapshot(name) {
    await page.screenshot({ path: testInfo.outputPath(name + '.jpg'), quality: 89 })
  }
  await page.waitForTimeout(1500)
  await snapshot('street')
  await page.locator('#toggleRide').click()
  await page.getByTitle('Plane', { exact: true }).click()
  await page.locator('#flow').click()
  await expect(page.locator('#cruise')).toHaveText('Fly high')
  await page.waitForTimeout(800)
  await snapshot('low')
  await page.keyboard.press('c')
  await expect(page.locator('#cruise')).toHaveText('Paint run')
  await expect(page.locator('#readout')).toContainText('155 m', { timeout: 12000 })
  const height = async () => Number((await page.locator('#readout').innerText()).match(/(\d+) m$/)?.[1])
  await page.keyboard.down('e')
  await expect.poll(height).toBeGreaterThanOrEqual(164)
  await page.keyboard.up('e')
  await expect(page.locator('#erase')).toHaveAttribute('aria-pressed', 'false')
  await page.keyboard.down('q')
  await expect.poll(height).toBeLessThanOrEqual(150)
  await page.keyboard.up('q')
  await snapshot('sky')
  await page.keyboard.down('a')
  await page.keyboard.down('w')
  await expect(page.locator('#readout')).toContainText('km/h')
  await page.waitForTimeout(2070)
  await snapshot('bank')
  await page.keyboard.up('a')
  await page.keyboard.up('w')
  await page.waitForTimeout(1500)
  await snapshot('harbour')
  expect(await marks(page)).toHaveLength(0)
  await page.locator('#cruise').click()
  await expect(page.locator('#flow')).toHaveAttribute('aria-pressed', 'true', { timeout: 12000 })
  await page.keyboard.down('w')
  await expect.poll(async () => (await marks(page)).length).toBeGreaterThan(0)
  await page.keyboard.down('d')
  await page.keyboard.press('r')
  await expect(page.locator('#roll')).toHaveClass(/engaged/)
  const beforeRoll = (await marks(page)).length
  await expect.poll(async () => (await marks(page)).length).toBeGreaterThan(beforeRoll + 2)
  await snapshot('paint-roll')
  await page.keyboard.up('d')
  await page.keyboard.up('w')
  await page.keyboard.press('Digit1')
  await expect(page.locator('#cruise')).toBeHidden()
  expect(errors).toEqual([])
})
test('spin the globe, pick a place, save a street and return after reload', async ({ page }, testInfo) => {
  await page.route('https://**/*', (r) => r.fulfill({ status: 204 }))
  await page.goto('/')
  await expect(page.locator('#minimap')).toBeEnabled()
  await page.locator('#minimap').click()
  const globe = page.locator('#globe')
  await expect(globe).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('globe.jpg'), quality: 90 })
  const bounds = await globe.boundingBox()
  const x = bounds.x + bounds.width / 2,
    y = bounds.y + bounds.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 100, y + 24, { steps: 6 })
  await page.mouse.up()
  await expect(globe).toBeVisible()
  await page.mouse.click(x + 34, y)
  await expect(page.locator('#map')).toBeVisible()
  await expect(page.locator('#destination')).toContainText('Globe pin')
  await page.getByRole('searchbox').fill('-36.8299, 174.8051')
  await page.keyboard.press('Enter')
  await expect(page.locator('#destination')).toContainText('Map pin')
  await page.locator('#bookmark').click()
  await page.reload()
  await expect(page.locator('#minimap')).toBeEnabled()
  await page.keyboard.press('m')
  await page.locator('#favourites button').click()
  await expect(page.locator('#destination')).toContainText('174.8051')
  await page.locator('#go').click()
  await expect(page.locator('#name')).toHaveText('Map pin')
  await expect(page.locator('#readout')).toContainText('155 m')
  const place = await page.evaluate(() => JSON.parse(localStorage.getItem('fox-v1:location')).place)
  expect(place.lon).toBeCloseTo(174.8051, 4)
})
test('all flight controls fit on a phone', async ({ browser, baseURL }, testInfo) => {
  const context = await browser.newContext({ baseURL, viewport: { width: 375, height: 730 }, hasTouch: true })
  const page = await context.newPage()
  await page.route('https://**/*', (r) => r.abort())
  await page.goto('/')
  await expect(page.locator('#minimap')).toBeEnabled()
  await page.locator('#toggleRide').tap()
  await page.locator('button[title=Plane]').tap()
  const controls = [
    'cruise',
    'flow',
    'toggleRide',
    'readout',
    'minimap',
    'touch',
    'tools',
    'boost',
    'roll',
    'pilot',
  ]
  await expect(page.locator('#readout')).toBeVisible()
  for (const id of controls) {
    await expect(page.locator('#' + id)).toBeInViewport({ ratio: 1 })
  }
  const clashes = await page.evaluate((ids) => {
    const bounds = ids.map((id) => document.getElementById(id).getBoundingClientRect())
    return ids.filter((_, i) =>
      bounds.some((other, j) => {
        const box = bounds[i]
        return (
          j !== i &&
          other.left < box.right &&
          other.right > box.left &&
          other.top < box.bottom &&
          other.bottom > box.top
        )
      }),
    )
  }, controls)
  expect(clashes).toEqual([])
  await page.locator('#cruise').tap()
  await expect(page.locator('#cruise')).toHaveText('Paint run')
  await expect(page.locator('#readout')).toContainText('155 m', { timeout: 12000 })
  await page.screenshot({ path: testInfo.outputPath('phone.jpg'), quality: 85 })
  await page.locator('#toggleRide').tap()
  await page.locator('button[title=Walk]').tap()
  await expect(page.locator('#cruise')).toBeHidden()
  await context.close()
})

test('street views and different trail patterns', async ({ page }, testInfo) => {
  await page.route('https://**/*', (r) => r.fulfill({ status: 204 }))
  await page.goto('/')
  await expect(page.locator('#minimap')).toBeEnabled()
  await page.keyboard.press('m')
  await page.locator('#village').click()
  await page.locator('#go').click()
  await expect(page.locator('#name')).toHaveText('Village shops')
  await page.waitForTimeout(1200)
  await page.screenshot({ path: testInfo.outputPath('shops.jpg'), quality: 87 })
  await page.keyboard.press('m')
  await page.locator('#home').click()
  await page.locator('#go').click()
  await expect(page.locator('#name')).toHaveText('Devonport')
  await expect(page.locator('#readout')).toContainText('155 m')
  await page.keyboard.press('Digit1')
  await expect(page.locator('body')).not.toHaveAttribute('data-transfer', 'skydive', { timeout: 12000 })
  for (const [ride, id] of Object.entries({ Car: 8, Bike: 10, Scooter: 11, Boat: 12 })) {
    await page.locator('#toggleRide').click()
    await page.getByTitle(ride, { exact: true }).click()
    if (ride === 'Car') await page.locator('#flow').click()
    await page.keyboard.down('w')
    await expect.poll(async () => (await marks(page)).length).toBeGreaterThan(1)
    await page.keyboard.up('w')
    await page.screenshot({ path: testInfo.outputPath(ride + '.jpg'), quality: 84 })
    const trail = await marks(page)
    expect(trail.every((m) => m.pattern === id)).toBe(true)
    await page.locator('#undo').click()
    expect(await marks(page)).toEqual([])
  }
})

test('fly across a terrain boundary from Takarunga and resume there', async ({ page }) => {
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.route('https://**/*', (route) => route.fulfill({ status: 204 }))
  await page.goto('/')
  await expect(page.locator('#minimap')).toBeEnabled()
  await page.keyboard.press('m')
  await page.locator('#summit').click()
  await page.locator('#go').click()
  await expect(page.locator('#name')).toContainText('Takarunga')
  const position = () => page.evaluate(() => JSON.parse(localStorage.getItem('fox-v1:location')).place)
  const before = await position()
  await expect(page.locator('#cruise')).toHaveText('Paint run')
  await expect(page.locator('body')).not.toHaveAttribute('data-transfer', /.+/)
  await expect(page.locator('#readout')).toContainText('155 m', { timeout: 12000 })
  // The summit is just north of the bundled z14 boundary. Fly south
  // across it and past the 38 m neighbourhood streaming threshold.
  await page.keyboard.down('s')
  await expect(page.locator('#readout')).toContainText('68 km/h')
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        let frames = 0,
          elapsed = 0,
          prev = performance.now()
        function tick(now) {
          elapsed += Math.min(60, now - prev)
          prev = now
          if (elapsed >= 5000 && ++frames > 5) resolve()
          else requestAnimationFrame(tick)
        }
        requestAnimationFrame(tick)
      }),
  )
  await page.keyboard.up('s')
  await page.reload()
  await expect(page.locator('#name')).toContainText('Takarunga')
  const after = await position()
  expect(before.lat - after.lat).toBeGreaterThan(0.00054)
  expect(await marks(page)).toEqual([])
  expect(errors).toEqual([])
})
