import { test, expect } from '@playwright/test'
import { Motion } from '../src/motion'

const speed = async (page) => parseInt(await page.locator('#readout').textContent())
const trail = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('fox-v1:paint') || '[]'))
const shot = (page, info, name) => page.screenshot({ path: info.outputPath(name + '.jpg'), quality: 93 })
const ride = (page, name) => page.locator('#modes').getByRole('button', { name, exact: true })
async function start(page) {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 140))
  })
  await page.route('https://**/*', (r) => r.abort())
  await page.goto('/')
  await expect(page.locator('#mapButton')).toBeEnabled()
  return errors
}

test('the quad grips sooner than a hovercraft and both can boost out of a drift', () => {
  const run = (mode) => {
    const m = new Motion()
    m.carry(mode, 12)
    expect(m.speed).toBe(12)
    for (let i = 0; i < 45; i++) m.step(mode, 1 / 60, 1, 1, false, false)
    const slip = m.slip
    for (let i = 0; i < 80; i++) m.step(mode, 1 / 60, 1, 1, false, true)
    expect(m.charge).toBe(1)
    m.step(mode, 1 / 60, 1, 0, false, false)
    expect(m.burst).toBeGreaterThan(0)
    return slip
  }
  expect(run('Hovercraft')).toBeGreaterThan(run('Quad bike'))
  const m = new Motion()
  m.carry('Submarine', 50)
  expect(m.speed).toBeLessThan(11)
})

test('keep speed between rides, skydive from a plane and get back on foot', async ({ page }, info) => {
  const errors = await start(page)
  const body = page.locator('body')
  await page.keyboard.press('9')
  await expect(page.locator('#flow')).toHaveText('Tyre prints on')
  await page.keyboard.down('w')
  await expect.poll(() => speed(page)).toBeGreaterThan(23)
  await expect.poll(async () => (await trail(page)).some((m) => m.pattern === 14)).toBe(true)
  await shot(page, info, 'quad')
  await page.keyboard.press('0')
  await expect(page.locator('#flow')).toHaveText('Fan wash on')
  expect(await speed(page)).toBeGreaterThan(10)
  await expect.poll(async () => (await trail(page)).some((m) => m.pattern === 15)).toBe(true)
  await page.keyboard.up('w')
  await page.waitForTimeout(850)
  await shot(page, info, 'hover')
  await ride(page, 'Plane').click()
  await expect(body).not.toHaveAttribute('data-transfer', 'swap')
  await ride(page, 'Walk').click()
  await expect(body).toHaveAttribute('data-transfer', 'skydive')
  await expect(page.locator('#lifeDock')).toBeHidden()
  await expect(page.locator('#readout')).toHaveText(/·[ ]+[3456] m$/)
  await shot(page, info, 'parachute')
  await expect(body).not.toHaveAttribute('data-transfer', 'skydive', { timeout: 12000 })
  await expect(page.locator('#lifeDock')).toBeVisible()
  await expect(page.locator('#readout')).toBeHidden()
  await ride(page, 'Plane').click()
  await ride(page, 'Quad bike').click()
  await expect(body).toHaveAttribute('data-transfer', 'skydive')
  await ride(page, 'Hovercraft').click()
  await expect(body).not.toHaveAttribute('data-transfer', 'skydive')
  await expect(page.locator('#drift')).toBeVisible()
  expect(errors).toEqual([])
})

test('launch, dive with fish, steer, surface, dive again and change rides', async ({ page }, info) => {
  const errors = await start(page)
  await page.keyboard.press('u')
  const depth = page.locator('#readout')
  await expect(page.locator('#name')).toContainText('Harbour', { timeout: 14000 })
  await expect(depth).toContainText('12 m deep', { timeout: 12000 })
  await expect(page.locator('#cruise')).toHaveText('Surface')
  await page.keyboard.down('w')
  await expect.poll(() => speed(page), { timeout: 10000 }).toBeGreaterThan(26)
  await page.keyboard.down('a')
  await page.waitForTimeout(375)
  await page.keyboard.up('a')
  await shot(page, info, 'reef')
  await page.keyboard.up('w')
  await page.keyboard.down('q')
  await expect(depth).toContainText('15 m deep')
  await page.keyboard.up('q')
  await page.keyboard.down('e')
  await expect(depth).not.toContainText('15 m deep')
  await page.keyboard.up('e')
  await page.keyboard.press('Space')
  await expect(page.locator('#flow')).toHaveText('Bubbles off')
  await page.keyboard.press('c')
  await expect(depth).toHaveText(/·[ ]+0 m deep$/, { timeout: 13000 })
  await shot(page, info, 'surfaced')
  expect(await trail(page)).toEqual([])
  await page.locator('#cruise').click()
  await expect(depth).toContainText('12 m deep', { timeout: 12000 })
  await ride(page, 'Hovercraft').click()
  await expect(page.locator('#cruise')).toBeHidden()
  await page.keyboard.down('w')
  await expect.poll(() => speed(page)).toBeGreaterThan(32)
  await page.keyboard.up('w')
  await expect(depth).not.toContainText('deep')
  expect(errors).toEqual([])
})

test('all rides have touch targets, including the sub and both new land rides', async ({
  browser,
  baseURL,
}, info) => {
  const page = await browser.newPage({ baseURL, hasTouch: true, viewport: { width: 375, height: 730 } })
  try {
    const errors = await start(page)
    for (const name of ['Quad bike', 'Hovercraft', 'Submarine']) {
      await page.locator('#toggleRide').tap()
      const buttons = page.locator('#modes button')
      await expect(buttons).toHaveCount(11)
      for (const b of await buttons.all()) await expect(b).toBeInViewport({ ratio: 1 })
      await ride(page, name).tap()
      await expect(page.locator('#toggleRide')).toHaveText(name, { timeout: 14000 })
    }
    await expect(page.locator('#readout')).toContainText('12 m deep', { timeout: 12000 })
    await shot(page, info, 'mobile-reef')
    await page.locator('#cruise').tap()
    await expect(page.locator('#cruise')).toHaveText('Dive')
    await page.setViewportSize({ width: 844, height: 390 })
    await page.locator('#toggleRide').tap()
    for (const b of await page.locator('#modes button').all()) await expect(b).toBeInViewport({ ratio: 1 })
    await ride(page, 'Boat').tap()
    await expect(page.locator('#toggleRide')).toHaveText('Boat')
    expect(errors).toEqual([])
  } finally {
    await page.close()
  }
})
