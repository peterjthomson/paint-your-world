import { test, expect } from '@playwright/test'

async function expectCentredPin(page) {
  const map = await page.locator('#map').boundingBox()
  const pin = page.locator('#map .leaflet-overlay-pane path')
  await expect(pin).toBeInViewport()
  const dot = await pin.boundingBox()
  // A 20 px disc, plus the 4 px outline when included in SVG bounds.
  expect(dot.width).toBeGreaterThanOrEqual(19)
  expect(dot.width).toBeLessThanOrEqual(25)
  expect(Math.abs(dot.x + dot.width / 2 - map.x - map.width / 2)).toBeLessThan(2)
  expect(Math.abs(dot.y + dot.height / 2 - map.y - map.height / 2)).toBeLessThan(2)
}

test('type to find cities offline, change a pin and fly straight into cruise from a local result', async ({
  page,
}) => {
  let searches = 0
  await page.route('https://**/*', (r) => {
    if (r.request().url().includes('photon')) searches++
    return r.fulfill({ status: 503 })
  })
  await page.goto('/')
  await page.locator('#minimap').click()
  const input = page.getByRole('searchbox')
  await input.fill('paris')
  await expect(page.locator('#results button').first()).toHaveText('ParisFrance')
  expect(searches).toBe(0)
  await input.press('Enter')
  await expect(page.locator('#results')).not.toContainText('Searching')
  await page.locator('#results button').first().click()
  await expect(page.locator('#destination')).toContainText('Paris')
  await expectCentredPin(page)
  await input.fill('no-result-town')
  await expect(page.locator('#go')).toBeDisabled()
  await page.getByRole('button', { name: 'Search', exact: true }).click()
  await expect(page.locator('#results')).toContainText('unavailable')
  await input.fill('91, 181')
  await input.press('Enter')
  await expect(page.locator('#results')).toContainText('latitude')
  await input.fill('waitemata')
  await page.locator('#results button').first().click()
  await page.locator('#go').click()
  await expect(page.locator('#name')).toHaveText('Waitematā Harbour')
  await expect(page.locator('#rideName')).toHaveText('Plane')
  await expect(page.locator('#readout')).toContainText('155 m')
  await expect(page.locator('#flow')).toBeHidden()
  await page.keyboard.press('v')
  await page.keyboard.press('m')
  await page.locator('#home').click()
  await page.locator('#go').click()
  await expect(page.locator('#name')).toHaveText('Devonport')
  await expect(page.locator('#pilot')).toHaveAttribute('aria-pressed', 'false')
  await expect(page.locator('#cruise')).toHaveText('Paint run')
  await page.reload()
  await expect(page.locator('#minimap')).toBeEnabled()
  await expect(page.locator('#rideName')).toHaveText('Walk')
})

test('a fresh online query wins over a late response and skips malformed features', async ({ page }) => {
  const point = { geometry: { coordinates: [174.8051, -36.8299] } }
  let release
  const waiting = new Promise((resolve) => {
    release = resolve
  })
  await page.route('https://photon.komoot.io/**', async (route) => {
    const q = new URL(route.request().url()).searchParams.get('q')
    if (q === 'slow') await waiting
    await route.fulfill({
      json: {
        features: [
          null,
          {},
          { geometry: { coordinates: [1, 91] }, properties: {} },
          {
            ...point,
            properties:
              q === 'slow'
                ? { name: 'Old place' }
                : { housenumber: '23', street: 'Duders Avenue', city: 'Devonport' },
          },
        ],
      },
    })
  })
  await page.goto('/')
  await page.locator('#minimap').click()
  const input = page.getByRole('searchbox')
  await input.fill('slow')
  const started = page.waitForRequest('https://photon.komoot.io/**')
  await input.press('Enter')
  await started
  await input.fill('23 Duders Ave')
  await input.press('Enter')
  await expect(page.locator('#results button')).toHaveText('23 Duders AvenueDevonport')
  release()
  await expect(page.locator('#results button')).toHaveCount(1)
  await expect(page.locator('#results')).not.toContainText('Old place')
})

test('type and choose places with the keyboard on both tabs without mixing searches or triggering game keys', async ({
  page,
}) => {
  await page.route('https://**/*', (r) => r.fulfill({ status: 204 }))
  await page.goto('/')
  await page.locator('#minimap').click()
  const input = page.getByRole('searchbox')
  const keys = page.keyboard
  for (const [tab, query, name] of [
    ['globeTab', 'New York', 'New York'],
    ['mapTab', 'sao paulo', 'São Paulo'],
    ['globeTab', 'Mount Everest', 'Mount Everest'],
  ]) {
    await page.locator('#' + tab).click()
    await expect(input).toBeFocused()
    const field = await input.boundingBox()
    await keys.type(query)
    await expect(input).toHaveValue(query)
    expect(await input.boundingBox()).toEqual(field)
    await expect(page.locator('#go')).toBeDisabled()
    await keys.press('ArrowDown')
    await expect(page.locator('#results button').first()).toBeFocused()
    await keys.press('Enter')
    await expect(page.locator('#destination')).toContainText(name)
    await expect(input).toHaveValue('')
    await expect(page.locator('#go')).toBeEnabled()
    await expectCentredPin(page)
  }
  await page.locator('#atlas .close').click()
  await expect(page.locator('#rideName')).toHaveText('Walk')
})

test('touch search places a full-size pin on the street map after a second selection', async ({
  browser,
  baseURL,
}) => {
  const page = await browser.newPage({
    baseURL,
    viewport: { width: 375, height: 730 },
    isMobile: true,
    hasTouch: true,
  })
  try {
    await page.route('https://**/*', (r) => r.fulfill({ status: 204 }))
    await page.goto('/')
    await page.locator('#minimap').tap()
    for (const place of ['New York', 'Paris', 'Sky Tower']) {
      const input = page.getByRole('searchbox')
      await input.tap()
      await page.keyboard.type(place)
      await expect(input).toHaveValue(place)
      await page.locator('#results button').first().tap()
      await expectCentredPin(page)
      await expect(page.locator('#destination')).toContainText(place)
      const label = page.locator('#destination span')
      expect(await label.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
      await expect(page.locator('#go')).toBeInViewport({ ratio: 1 })
    }
  } finally {
    await page.close()
  }
})
