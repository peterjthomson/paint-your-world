import { test, expect } from '@playwright/test'
import { Vector2, Vector3 } from 'three'
import { Foot } from '../src/foot'

function course() {
  const foot = new Foot()
  const p = new Vector3()
  const world = {
    floor: () => 0,
    parkAt: () => undefined,
    roofAt: ({ x }) => (x >= 6 && x < 21 ? 7.6 - Math.abs(14 - x) * 0.21 : undefined),
    openWater: ({ x }) => x >= 24,
  }
  const go = (frames, speed = 0) => {
    for (let i = 0; i < frames; i++) foot.step(world, p, new Vector2(speed, 0), Math.PI / 2, 1 / 60)
  }
  return { foot, p, go, world }
}

test('a second leap clears a wall, follows a sloping roof and drops into water', () => {
  const { foot, p, go, world } = course()
  go(160, 3)
  expect(p.x).toBeLessThan(6)
  foot.jump()
  go(31, 3)
  expect(p.x).toBeLessThan(6)
  expect(p.y).toBeGreaterThan(4)
  foot.jump()
  go(22, 3)
  expect(foot.action).toBe('flip')
  expect(p.y).toBeGreaterThan(9)
  const before = p.y
  foot.jump()
  go(22, 3)
  expect(p.y - before).toBeLessThan(2)
  go(60)
  expect(foot.action).toBe('roof')
  expect(p.y).toBeCloseTo(world.roofAt(p))
  go(30, 3.15)
  expect(p.y).toBeCloseTo(world.roofAt(p))
  go(180, 6)
  expect(foot.action).toBe('swim')
  expect(p.y).toBe(0)
  foot.jump()
  go(16)
  expect(foot.airborne).toBe(true)
  expect(foot.flip).toBeGreaterThan(0)
  go(60)
  expect(foot.swimming).toBe(true)
  go(350, -6)
  expect(foot.action).toBe('walk')
  expect(p.x).toBeGreaterThanOrEqual(21)
})

test('walk off a ledge and still get a takeoff, then steer back', () => {
  const { foot, go, p } = course()
  p.set(20.95, 6.14, 0)
  go(6, 6)
  expect(foot.airborne).toBe(true)
  foot.jump()
  go(10, -4)
  expect(foot.action).toBe('jump')
  expect(p.x).toBeLessThan(21)
  foot.jump()
  go(12)
  expect(foot.action).toBe('flip')
  foot.reset()
  expect(foot.action).toBe('walk')
  expect(foot.flip).toBe(0)
})

async function start(page) {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.route('https://**/*', (r) => r.abort())
  await page.goto('/')
  await expect(page.locator('#mapButton')).toBeEnabled({ timeout: 16000 })
  await page.evaluate(() => {
    window.phases = []
    new MutationObserver(() => {
      const stage = document.body.dataset.transition
      if (stage) window.phases.push(stage)
    }).observe(document.body, { attributeFilter: ['data-transition'] })
  })
  return errors
}

test('skydive into the harbour, break the surface, dive to the reef and swim', async ({ page }) => {
  const errors = await start(page)
  const body = page.locator('body')
  const press = (k) => page.keyboard.press(k)
  await press('8')
  await expect(body).toHaveAttribute('data-ride', 'Jet Ski', { timeout: 16000 })
  await press('7')
  await expect(page.locator('#readout')).toContainText('12 m')
  await press('u')
  await expect(body).toHaveAttribute('data-transition', 'plunge')
  await expect(page.locator('#cruise')).toBeHidden()
  await expect(page.locator('#readout')).toHaveText(/^[1-9]\d* km\/h\s+·\s+\d+ m$/)
  await expect(page.locator('#readout')).toContainText('12 m deep', { timeout: 17000 })
  expect(await page.evaluate(() => window.phases)).toEqual([
    'carve',
    'takeoff',
    'plunge',
    'splash',
    'reef-dive',
  ])
  await press('1')
  await expect(body).toHaveAttribute('data-foot', 'swim')
  await expect(body).toHaveAttribute('data-transition', 'breach')
  await expect(page.locator('#jump')).toContainText('Dolphin leap')
  await expect(page.locator('#flow')).toBeHidden()
  await press('Space')
  await expect(body).toHaveAttribute('data-foot', 'jump')
  await expect(body).toHaveAttribute('data-foot', 'swim')
  await press('7')
  await expect(page.locator('#readout')).toContainText('12 m')
  await press('1')
  await expect(body).toHaveAttribute('data-transition', 'plunge')
  await expect(body).toHaveAttribute('data-foot', 'swim', { timeout: 11000 })
  await expect(page.locator('#readout')).toBeHidden()
  expect(errors).toEqual([])
})

test('interrupt tricks, recover the seat and skip cinematics with reduced motion', async ({ page }) => {
  const errors = await start(page)
  const body = page.locator('body')
  for (const [key, move] of [
    ['2', 'wheelie'],
    ['3', 'tailwhip'],
    ['4', 'powerslide'],
    ['5', 'coupling'],
    ['6', 'bow-wave'],
    ['9', 'kicker'],
    ['0', 'pirouette'],
    ['1', 'vault'],
  ]) {
    await page.keyboard.press(key)
    await expect(body).toHaveAttribute('data-transition', move)
  }
  await expect(body).not.toHaveAttribute('data-transfer', 'swap')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.keyboard.press('7')
  await page.keyboard.press('1')
  await expect(body).toHaveAttribute('data-foot', 'walk')
  await expect(body).not.toHaveAttribute('data-transfer', /.+/)
  await page.keyboard.press('Space')
  await expect(body).toHaveAttribute('data-foot', 'jump')
  await page.keyboard.press('9')
  await expect(page.locator('#jump')).toBeHidden()
  await expect(page.locator('#flow')).toHaveText('Tyre prints on')
  await page.keyboard.press('Space')
  await expect(page.locator('#flow')).toHaveText('Tyre prints off')
  expect(errors).toEqual([])
})

test('Jump and Leap stay reachable alongside the touch stick and adoption prompt', async ({
  browser,
  baseURL,
}) => {
  const page = await browser.newPage({ baseURL, hasTouch: true, viewport: { width: 375, height: 730 } })
  try {
    const errors = await start(page)
    await expect(page.locator('#adopt')).toBeVisible({ timeout: 13000 })
    for (const [width, height] of [
      [320, 568],
      [375, 730],
      [844, 390],
    ]) {
      await page.setViewportSize({ width, height })
      const jump = page.locator('#jump')
      await expect(jump).toBeInViewport({ ratio: 1 })
      await expect(page.locator('#touch')).toBeVisible()
      const overlap = await jump.evaluate((button) => {
        const a = button.getBoundingClientRect()
        return Array.from(document.querySelectorAll('#wallet, #invitation, #touch')).some((other) => {
          const b = other.getBoundingClientRect()
          return b.width && a.x < b.right && a.right > b.x && a.y < b.bottom && a.bottom > b.y
        })
      })
      expect(overlap).toBe(false)
      await jump.tap({ timeout: 3300 })
      await expect(jump).toContainText('Leap')
      await jump.tap({ timeout: 3300 })
      await expect(page.locator('body')).toHaveAttribute('data-foot', 'flip')
      await expect(jump).toContainText('Jump', { timeout: 9000 })
    }
    expect(errors).toEqual([])
  } finally {
    await page.close()
  }
})
