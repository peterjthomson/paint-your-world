import { Vector2 } from 'three'
import { test, expect } from '@playwright/test'
import {
  cell,
  place,
  roofs,
  stroke,
  maxHeight,
  original,
  extend,
  raise,
  remodel,
  Grid,
  District,
  storey,
} from '../src/plot'

test('connected volumes merge, rising and colouring split them, paths cut gates either way', () => {
  const plot = new Map()
  for (const p of stroke({ x: -2, z: -1 }, { x: 1, z: 0 }, true)) place(plot, p, 'House', 1)
  expect(roofs(plot)).toMatchObject([{ x: -2, z: -1, w: 4, d: 2 }])
  place(plot, { x: -2, z: 0 }, 'Height', 0, 11)
  expect(cell(plot, -2, 0).height).toBe(maxHeight)
  expect(roofs(plot).length).toBeGreaterThan(1)
  place(plot, { x: -2, z: 0 }, 'Height', 0, -10)
  expect(roofs(plot)).toHaveLength(1)
  place(plot, { x: -2, z: 0 }, 'House', 3)
  expect(roofs(plot)).toHaveLength(3)
  for (const [x, a, b] of [
    [-5, 'Path', 'Wall'],
    [5, 'Wall', 'Path'],
  ]) {
    place(plot, { x, z: 0 }, a, 0)
    place(plot, { x, z: 0 }, b, 0)
    expect(cell(plot, x, 0).kind).toBe('Gate')
  }
  expect(cell(plot, 6, 0)).toBeNull()
  expect(stroke({ x: 2, z: 2 }, { x: -3, z: -3 }, false)).toHaveLength(11)
  place(plot, { x: 197, z: -55 }, 'Tower', 3)
  expect(cell(plot, 197, -55).kind).toBe('Tower')
})

test('a pulled wall follows the actual building axes and preserves the opposite wall', () => {
  for (const angle of [0, 0.52, Math.PI / 2, 3.5]) {
    const h = { angle, center: new Vector2(7, 5), width: 12, depth: 9, height: 6 }
    const right = new Vector2(1, 0).rotateAround(new Vector2(), -angle)
    const change = extend(h, original, right.clone().multiplyScalar(6.4))
    const n = remodel(h, raise(change, 2))
    expect(n.width).toBeCloseTo(18.4)
    expect(n.height).toBeCloseTo(6 + 2 * storey)
    expect(
      n.center
        .clone()
        .addScaledVector(right, -n.width / 2)
        .distanceTo(h.center.clone().addScaledVector(right, -6)),
    ).toBeCloseTo(0)
    expect(raise(original, -1).floors).toBe(0)
    const grid = new Grid(new District({ lat: 12, lon: 13 }, angle), h.center)
    const p = { x: -85, z: 34 }
    expect(grid.local(grid.world(p))).toEqual(p)
    expect(h.width).toBe(12)
  }
})

const press = (page, name) => page.getByRole('button', { name, exact: true }).click({ timeout: 5000 })
async function start(page) {
  await page.route('https://**/*', (r) => r.abort())
  await page.goto('/')
  await page.locator('#adopt').waitFor({ timeout: 12000 })
  await press(page, 'Build')
  await expect(page.locator('#creative')).toBeVisible()
}
test('build on the actual Devonport cottages, shops and lawns, then return to the street', async ({
  page,
}, info) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 144))
  })
  const click = (name) => press(page, name)
  const hint = page.locator('.buildHint')
  const undo = page.getByRole('button', { name: 'Undo', exact: true })
  const shot = async (name) => {
    await page.mouse.move(43, 37)
    await page.waitForTimeout(450)
    await page.screenshot({ path: info.outputPath(name + '.jpg'), quality: 95 })
  }
  const draw = async (x, y, dx = 0, dy = 0) => {
    await page.mouse.move(x, y)
    await page.mouse.down()
    if (dx || dy) await page.mouse.move(x + dx, y + dy, { steps: 3 })
    await page.mouse.up()
  }
  await start(page)
  await expect(page.locator('.buildTitle')).toHaveText('Devonport')
  await expect(undo).toBeDisabled()
  await shot('before')
  await draw(475, 315)
  await expect(hint).toHaveText('Cottage · +1 floor')
  await draw(475, 295, -39, 66)
  await expect(hint).toContainText('Extension · 6.4 m')
  await draw(1000, 355, 0, -130)
  await expect(hint).toHaveText('Building · +3 floors')
  await click('Tower')
  await click('Blueberry roof')
  await draw(471, 273)
  await expect(hint).toHaveText('Corner turret')
  await draw(816, 460)
  await draw(315, 545)
  await click('Extend')
  await draw(1044, 146, 107, 65)
  await shot('creative')
  await click('Reset area')
  await draw(475, 315)
  await expect(hint).toHaveText('Cottage · +1 floor')
  await page.keyboard.press('Control+z')
  await click('Undo')
  await click('Surprise me')
  await click('Undo')
  await click('Redo')
  await click('Undo')
  await click('Explore')
  await expect(page.locator('#creative')).toBeHidden()
  await expect(page.locator('#adopt')).toBeVisible()
  await shot('street')
  await click('Build')
  await draw(475, 290)
  await expect(hint).toHaveText('Cottage · +2 floors')
  await click('Erase')
  await draw(475, 290)
  await expect(hint).toHaveText('Original building')
  await click('Extend')
  await click('Heather roof')
  await draw(475, 315)
  await expect(hint).toHaveText('Heather roof')
  await page.keyboard.press('Escape')
  await click('Home')
  await expect(page.getByText('My cottage')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.reload()
  await expect(page.locator('#minimap')).toBeEnabled()
  await click('Build')
  await expect(undo).toBeDisabled()
  expect(errors).toEqual([])
})

test('the same neighbourhood keeps edits for a return trip within the session', async ({ page }) => {
  await start(page)
  await page.mouse.click(475, 315)
  await press(page, 'Explore')
  await page.route('https://tile.openstreetmap.org/**', (r) => r.fulfill({ status: 204 }))
  await page.route('https://photon.komoot.io/**', (r) =>
    r.fulfill({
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
  await press(page, 'Build')
  await expect(page.getByRole('button', { name: 'Undo', exact: true })).toBeDisabled()
  await press(page, 'Explore')
  await page.locator('#myHome').click()
  await expect(page.locator('#name')).toHaveText('Devonport')
  await expect(page.getByText('My cottage')).toBeVisible()
  await page.keyboard.press('Escape')
  await press(page, 'Build')
  await expect(page.getByRole('button', { name: 'Undo', exact: true })).toBeEnabled()
  await press(page, 'Undo')
  await expect(page.getByRole('button', { name: 'Undo', exact: true })).toBeDisabled()
})

test('touch tools and two-finger camera gestures leave the street intact', async ({
  browser,
  baseURL,
}, info) => {
  const page = await browser.newPage({ baseURL, hasTouch: true, viewport: { width: 375, height: 730 } })
  try {
    await start(page)
    await page.screenshot({ path: info.outputPath('town-phone.jpg') })
    for (const size of [
      { width: 844, height: 390 },
      { width: 375, height: 730 },
    ]) {
      await page.setViewportSize(size)
      for (const el of await page.locator('#creative button:visible').all())
        await expect(el).toBeInViewport({ ratio: 1 })
    }
    const device = await page.context().newCDPSession(page)
    const event = (type, touchPoints) => device.send('Input.dispatchTouchEvent', { type, touchPoints })
    const finger = { x: 92, y: 298, id: 0 }
    await event('touchStart', [finger])
    await event('touchStart', [finger, { x: 219, y: 312, id: 1 }])
    await event('touchMove', [finger, { x: 256, y: 307, id: 1 }])
    await event('touchEnd', [])
    await expect(page.getByRole('button', { name: 'Undo', exact: true })).toBeDisabled()
    await press(page, 'Find me')
    await page.touchscreen.tap(92, 298)
    await expect(page.locator('.buildHint')).toHaveText('Cottage · +1 floor')
    await press(page, 'Explore')
    await expect(page.locator('#creative')).toBeHidden()
    await expect(page.locator('#touch')).toBeVisible()
  } finally {
    await page.close()
  }
})
