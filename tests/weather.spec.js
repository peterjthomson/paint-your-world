import { test, expect } from '@playwright/test'
import { Vector2, Vector3 } from 'three'
import { Weather, skies } from '../src/weather'
import { Motion } from '../src/motion'
import { Foot } from '../src/foot'

test('a cloud moves with the wind and can be crossed or flown over at different frame rates', () => {
  for (const fps of [20, 60, 120]) {
    const p = new Vector3(0, 455, 0)
    const w = new Weather()
    w.reset(p, 300, 0)
    const initial = w.banks[12].center.clone()
    let thickest = 0,
      buffeting = 0
    for (let i = 1; i <= fps * 8; i++) {
      p.z = (-32 * i) / fps
      w.step(1 / fps, 'Clouds', p, 300, 0, false)
      thickest = Math.max(w.cloud, thickest)
      if (w.cloud > 0.34) buffeting = Math.max(buffeting, Math.abs(w.roll))
    }
    expect(w.banks[12].center.x).toBeGreaterThan(initial.x)
    expect(thickest).toBeGreaterThan(0.45)
    expect(buffeting).toBeGreaterThan(0.04)
    expect(w.cloud).toBe(0)
    p.set(initial.x, 620, initial.z)
    w.step(1 / fps, 'Clouds', p, 300, 0, false)
    expect(w.cloud).toBe(0)
    expect(Math.abs(w.roll)).toBeLessThan(0.005)
  }
})

test('both wings wobble through a cloud at full boost without steering or lifting the plane', () => {
  for (const fps of [20, 60, 120]) {
    const p = new Vector3(0, 155, 0)
    const w = new Weather()
    w.reset(p, 0, 0)
    const left = [],
      right = []
    let drift = 0
    for (let i = 1; i <= fps * 2.5; i++) {
      p.z = (-102.4 * i) / fps
      w.step(1 / fps, 'Clouds', p, 0, 0, false)
      drift += Math.hypot(w.windX, w.windZ, w.lift)
      left.push(w.wingRock - w.wingFlex)
      right.push(w.wingRock + w.wingFlex)
    }
    for (const wing of [left, right]) {
      expect(Math.max(...wing)).toBeGreaterThan(0.02)
      expect(Math.min(...wing)).toBeLessThan(-0.02)
      expect(Math.abs(wing.at(-1))).toBe(0)
    }
    expect(drift).toBe(0)
    p.copy(w.banks[12].center)
    w.step(0, 'Clouds', p, 0, 0, false)
    const rock = w.wingRock,
      flex = w.wingFlex
    w.step(0, 'Clouds', p, 0, 0, true)
    expect(w.wingRock).toBeCloseTo(rock * 0.25)
    expect(w.wingFlex).toBeCloseTo(flex * 0.25)
  }
})

test('automatic fronts cycle, tornado forces are local, reduced motion softens them and clear weather recovers', () => {
  const w = new Weather(),
    p = new Vector3(0, 155, 0)
  w.reset(p, 0, 0)
  const seen = new Set()
  for (let i = 0; i < 171 * 20; i++) {
    w.step(1 / 20, 'Changing', p, 0, 0, false)
    seen.add(w.front)
  }
  expect(seen).toEqual(new Set(skies.slice(1)))
  expect(w.front).toBe('Clouds')
  for (let i = 0; i < 80; i++) w.step(0.05, 'Tornado', p, 0, 0, false)
  expect(w.swirl).toBe(0)
  p.copy(w.funnel.center)
  p.y += 155
  p.x += 9
  w.step(0.01, 'Tornado', p, 0, 0, false)
  expect(w.swirl).toBeGreaterThan(0.95)
  expect(w.windZ).toBeGreaterThan(10)
  expect(w.lift).toBeGreaterThan(24)
  const lift = w.lift
  w.step(0, 'Tornado', p, 0, 0, true)
  expect(w.lift).toBeCloseTo(0.25 * lift)
  for (let i = 0; i < 90; i++) w.step(0.05, 'Clear', p, 0, 0, false)
  expect(w.swirl).toBeLessThan(0.001)
  expect(Math.abs(w.lift)).toBeLessThan(0.01)
  expect(w.sky.rain).toBeLessThan(0.001)
})

test('wet wheels slide farther, and a jump in a whirlwind catches lift and still lands', () => {
  function turn(mode, rain) {
    const motion = new Motion()
    motion.carry(mode, 11)
    for (let i = 0; i < 20; i++) motion.step(mode, 1 / 60, 1, 1, false, false, rain)
    motion.step(mode, 0.05, -1, 0, false, false, rain)
    return motion
  }
  for (const mode of ['Car', 'Quad bike']) {
    const wet = turn(mode, 1),
      dry = turn(mode, 0)
    expect(wet.slip).toBeGreaterThan(dry.slip)
    expect(wet.speed).toBeGreaterThan(dry.speed)
  }
  expect(turn('Train', 1)).toEqual(turn('Train', 0))
  function jump(updraft) {
    const foot = new Foot(),
      p = new Vector3()
    const world = { floor: () => 0, roofAt: () => undefined, openWater: () => false, parkAt: () => undefined }
    foot.jump()
    let top = 0
    for (let i = 0; i < 150; i++) {
      foot.step(world, p, new Vector2(), 0, 1 / 60, updraft)
      top = Math.max(top, p.y)
    }
    expect(foot.airborne).toBe(false)
    return top
  }
  expect(jump(1)).toBeGreaterThan(jump(0) + 4)
})

test('weather renders in both flight cameras, survives a reload and respects the settings dialog', async ({
  page,
}, info) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.route('https://**/*', (route) => route.fulfill({ status: 204 }))
  await page.goto('/')
  await page.locator('#minimap').click()
  await page.locator('#harbour').click()
  await page.locator('#go').click()
  await expect(page.locator('#cruise')).toHaveText('Paint run')
  for (const name of ['Sun shower', 'Tornado', 'Whirlwind', 'Rain', 'Clear']) {
    await page.locator('#settingsButton').click()
    await page.getByLabel('Weather').selectOption(name)
    await page.locator('#settings .close').click()
    await page.evaluate(
      () =>
        new Promise((resolve) => {
          const start = performance.now()
          function tick(now) {
            if (now - start >= 1750) resolve()
            else requestAnimationFrame(tick)
          }
          requestAnimationFrame(tick)
        }),
    )
    await expect(page.locator('#readout')).toContainText('155 m')
    await page.screenshot({ path: info.outputPath(name + '.jpg'), quality: 87 })
    if (name === 'Tornado') await page.keyboard.press('v')
  }
  await page.reload()
  await expect(page.locator('#minimap')).toBeEnabled()
  await page.locator('#settingsButton').click()
  await expect(page.getByLabel('Weather')).toHaveValue('Clear')
  expect(errors).toEqual([])
})
