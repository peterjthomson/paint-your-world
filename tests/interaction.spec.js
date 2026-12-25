import { expect, test } from '@playwright/test'
import { Vector2, Vector3 } from 'three'
import { FollowCamera } from '../src/follow'

const walk = { heading: -Math.PI / 2, moving: true, walking: true, steering: false, looking: false }

test('a held sidestep stays straight while the camera waits, then catches up behind', () => {
  for (const fps of [20, 60, 120]) {
    const camera = new FollowCamera()
    const player = new Vector3(12, 1, -6)
    camera.reset(player)
    let yaw = 0
    for (let i = 1; i <= fps * 4; i++) {
      const input = camera.walk(new Vector2(3, 0), yaw)
      player.x += input.x / fps
      player.z += input.y / fps
      const previous = yaw
      yaw = camera.update(1 / fps, yaw, walk)
      const focus = camera.focus(player, 6.5, 1.6, yaw)
      if (i <= fps) expect(focus.x).toBeCloseTo(12)
      if (i <= fps) expect(yaw).toBeCloseTo(0, 6)
      if (i === fps * 1.5) {
        expect(yaw).toBeLessThan(-0.05)
        expect(yaw).toBeGreaterThan(-0.6)
      }
      if (i >= fps * 2) expect(focus.x).toBeCloseTo(player.x)
      expect(Math.abs(yaw - previous)).toBeLessThan(1.5 / fps)
    }
    expect(player.toArray()).toEqual([expect.closeTo(24), 1, expect.closeTo(-6)])
    expect(yaw).toBeCloseTo(-Math.PI / 2, 1)
    camera.walk(new Vector2(), yaw)
    expect(camera.walk(new Vector2(0, -1), yaw).x).toBeCloseTo(1)
  }
})

test('a manual look while holding the stick steers only by the amount dragged', () => {
  const camera = new FollowCamera()
  let yaw = 0
  for (let i = 0; i < 150; i++) {
    camera.walk(new Vector2(1, 0), yaw)
    yaw = camera.update(1 / 60, yaw, walk)
  }
  expect(yaw).toBeLessThan(-1)
  expect(camera.walk(new Vector2(1, 0), yaw).x).toBeCloseTo(1)
  const direction = camera.walk(new Vector2(1, 0), yaw + 0.2)
  expect(direction.angle()).toBeCloseTo(2 * Math.PI - 0.2)
  expect(camera.update(1 / 60, yaw + 0.2, { ...walk, looking: true })).toBe(yaw + 0.2)
})

test('short moves stay in frame on phones and leave the idle view alone', () => {
  const camera = new FollowCamera()
  const player = new Vector3()
  camera.reset(player)
  let yaw = 0.8
  for (let i = 0; i < 180; i++) {
    const moving = i < 20
    if (moving) player.x += 0.1
    yaw = camera.update(1 / 60, yaw, { ...walk, moving })
    const focus = camera.focus(player, 3.8, 0.46, yaw)
    expect(player.x - focus.x).toBeLessThan(0.65)
    if (i === 179) expect(focus.x).toBeCloseTo(player.x)
  }
  expect(yaw).toBe(0.8)
})

test('a downhill view clears the hill at every zoom and eases back on level ground', () => {
  const camera = new FollowCamera()
  const player = new Vector3(0, 45, 0)
  const focus = player.clone().setY(46.86)
  const hill = { ground: (x) => 45 + 0.65 * x }
  const flat = { ground: () => 45 }
  for (const zoom of [3.8, 6.5, 17]) {
    camera.reset(player)
    const pitch = zoom === 17 ? -0.075 : 0.17
    const wanted = focus.clone().add(new Vector3(Math.cos(pitch), Math.sin(pitch), 0).multiplyScalar(zoom))
    const eye = wanted.clone()
    camera.clearTerrain(hill, player, focus.y, eye, 0)
    expect(eye.y - hill.ground(eye.x)).toBeGreaterThanOrEqual(0.5)
    expect(eye.distanceTo(focus)).toBeCloseTo(zoom)
    const raised = eye.y
    camera.clearTerrain(flat, player, focus.y, eye.copy(wanted), 1 / 60)
    expect(eye.y).toBeLessThan(raised)
    expect(eye.y).toBeGreaterThan(wanted.y)
    for (let i = 0; i < 90; i++) camera.clearTerrain(flat, player, focus.y, eye.copy(wanted), 1 / 60)
    expect(eye.toArray()).toEqual(wanted.toArray())
  }
})

test('a ridge between the lens and an off-centre player stays below the sightline', () => {
  const camera = new FollowCamera()
  const player = new Vector3()
  camera.reset(player)
  camera.update(1 / 60, 0, walk)
  player.x = 3
  const focus = camera.focus(player, 10, 1.6, 0).setY(1.86)
  const eye = focus.clone().add(new Vector3(0, 1, 10))
  // A clear lens and a clear view to the old anchor can still hide the player.
  const ridge = { ground: (x, z) => Math.max(0, 3 - 2 * Math.hypot(x - 1.5, z - 5)) }
  camera.clearTerrain(ridge, player, focus.y, eye, 1 / 60)
  const head = player.clone().setY(focus.y)
  for (let i = 1; i <= 50; i++) {
    const p = head.clone().lerp(eye, i / 50)
    expect(p.y).toBeGreaterThan(ridge.ground(p.x, p.z) + 0.5)
  }
  camera.reset(player)
  const clear = new Vector3(3, 2, -6)
  camera.clearTerrain({ ground: () => undefined }, player, focus.y, clear, 0)
  expect(clear.toArray()).toEqual([3, 2, -6])
})

test('a vehicle takes the short way round, yields to a held look and waits again after release', () => {
  const camera = new FollowCamera()
  const ride = { ...walk, walking: false, heading: -3 }
  let yaw = 3
  const run = (frames, motion) => {
    for (let i = 0; i < frames; i++) yaw = camera.update(1 / 60, yaw, motion)
  }
  run(30, ride)
  expect(yaw).toBe(3)
  run(150, ride)
  expect(yaw).toBeCloseTo(2 * Math.PI - 3)
  const corner = { ...ride, heading: 2.2, steering: true }
  const straight = yaw
  run(28, corner)
  expect(yaw).toBe(straight)
  run(60, corner)
  expect(yaw).toBeLessThan(2.6)
  yaw = 1.2
  run(180, { ...corner, looking: true })
  run(30, corner)
  expect(yaw).toBe(1.2)
  run(150, corner)
  expect(yaw).toBeCloseTo(corner.heading)
})

test('settings, credits, help, minimap and the rocket are reachable with touch', async ({
  browser,
  baseURL,
}) => {
  const page = await browser.newPage({ baseURL, hasTouch: true, viewport: { width: 375, height: 730 } })
  try {
    await page.route('https://**/*', (route) => route.abort())
    await page.goto('/')
    await expect(page.locator('#minimap')).toBeEnabled()
    await expect(page.locator('header nav button')).toHaveCount(2)
    await expect(page.locator('#credits')).toBeHidden()
    await page.getByRole('button', { name: 'Settings' }).tap()
    const sound = page.getByRole('switch', { name: 'Game sound' })
    await expect(sound).not.toBeChecked()
    await sound.tap()
    await expect(sound).toBeChecked()
    await expect(page.locator('#credits a')).toHaveCount(4)
    await expect(page.locator('#credits')).toBeInViewport({ ratio: 1 })
    await page.getByRole('button', { name: 'How to play' }).tap()
    await expect(page.locator('#guide')).toBeVisible()
    await page.locator('#guide .close').tap()
    await expect(sound).toBeChecked()
    await sound.tap()
    await expect(sound).not.toBeChecked()
    await page.locator('#settings .close').tap()
    await page.locator('#minimap').tap()
    await expect(page.locator('#atlas')).toBeVisible()
    await page.locator('#atlas .close').tap()
    const rocket = page.getByRole('button', { name: 'Choose transport' })
    await rocket.tap()
    await expect(rocket).toHaveAttribute('aria-expanded', 'true')
    await page.locator('#modes').getByRole('button', { name: 'Car', exact: true }).tap()
    await expect(rocket).toHaveAttribute('aria-expanded', 'false')
    await expect(rocket).toHaveText('Car')
    await expect(page.locator('#flow')).toHaveText('Snail trail off')
  } finally {
    await page.close()
  }
})
