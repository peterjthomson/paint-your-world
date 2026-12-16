import { test, expect } from '@playwright/test'
import { Vector2, Vector3 } from 'three'
import { cell, features, place, solid, stroke } from '../src/plot'
import { parkSurface, parkTile } from '../src/parks'
import { Foot } from '../src/foot'

test('outdoor areas mix features in any drag direction and preserve structures and paths', () => {
  for (const tool of ['Planters', 'Garden', 'Playground']) {
    for (const x of [-1, 1])
      for (const z of [-1, 1]) {
        const plot = new Map()
        const start = { x: 5, z: -18 }
        for (const pos of stroke(start, { x: 5 + x, z: -18 + z }, true)) place(plot, pos, tool, 2, 1, start)
        expect(new Set(Array.from(plot.values(), (c) => c.feature))).toEqual(new Set(features[tool]))
        for (const c of plot.values()) expect(solid(c)).toBe(false)
        place(plot, start, 'Height', 0)
        expect(cell(plot, 5, -18)).toMatchObject({ kind: tool, style: 2, height: 1 })
        place(plot, start, tool, 3)
        expect(cell(plot, 5, -18)).toMatchObject({ feature: features[tool][0], style: 3 })
        for (let i = 1; i <= 4; i++) {
          place(plot, start, tool, -1)
          expect(cell(plot, 5, -18)).toMatchObject({
            feature: features[tool][i % features[tool].length],
            style: 3,
          })
        }
        place(plot, start, 'Erase', 0)
        expect(cell(plot, 5, -18)).toBeNull()
      }
    for (const kind of ['House', 'Tower', 'Wall', 'Path', 'Gate']) {
      const plot = new Map(),
        at = { x: 0, z: 0 }
      if (kind === 'Gate') place(plot, at, 'Path', 0)
      place(plot, at, kind === 'Gate' ? 'Wall' : kind, 2)
      place(plot, at, tool, 1)
      expect(cell(plot, 0, 0).kind).toBe(kind)
    }
  }
})

test('planters alternate vegetables and flowers even across separate drags and swap on a tap', () => {
  const plot = new Map()
  const crops = (x, z) => {
    const parts = []
    const tile = cell(plot, x, z)
    parkTile({ add: (shape, _colour, x) => parts.push({ shape, x }) }, tile, [])
    const side = (shape) => new Set(parts.filter((p) => p.shape === shape).map((p) => Math.sign(p.x)))
    const vegetables = z % 2 === 0 ? -1 : 1
    expect(side('ball')).toEqual(new Set([vegetables]))
    expect(side('flower')).toEqual(new Set([-vegetables]))
    expect(parkSurface(tile.feature, 0, 0).height).toBeLessThan(0.2)
    expect(parkSurface(tile.feature, 1, 0).height).toBeGreaterThan(0.5)
  }
  for (const x of [-1, 0]) {
    const start = { x, z: 1 }
    for (const pos of stroke(start, { x, z: -1 }, true)) {
      place(plot, pos, 'Planters', -1, 1, start)
      crops(x, pos.z)
    }
  }
  const at = { x: 0, z: -1 }
  place(plot, at, 'Planters', 3)
  crops(0, -1)
  place(plot, at, 'Planters', 3)
  expect(cell(plot, 0, -1)).toMatchObject({ style: 3, feature: 'Veggies & flowers' })
})

test('arches have an open centre and a trampoline boosts only jumps from the mat', () => {
  expect(parkSurface('Rose arch', 0, 0).height).toBeLessThan(0.2)
  expect(parkSurface('Rose arch', 1, 0).height).toBeGreaterThan(0.5)
  const height = (x) => {
    const foot = new Foot(),
      p = new Vector3(x, 0, 0)
    const parkAt = (v) => parkSurface('Trampoline', v.x, v.y)
    const world = { parkAt, floor: () => 0, roofAt: () => undefined, openWater: () => false }
    const step = () => foot.step(world, p, new Vector2(), 0, 1 / 60)
    step()
    expect(foot.spring).toBe(x === 0)
    foot.jump()
    let top = 0
    for (let i = 0; i < 170; i++) {
      step()
      top = Math.max(top, p.y)
    }
    expect(foot.airborne).toBe(false)
    return top
  }
  expect(height(0)).toBeGreaterThan(2 * height(1.4))
})

const button = (page, name) => page.getByRole('button', { name, exact: true })
async function start(page) {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.route('https://**/*', (r) => r.abort())
  await page.goto('/')
  await expect(page.locator('#minimap')).toBeEnabled({ timeout: 14000 })
  await button(page, 'Build').click()
  return errors
}

test('choose features and colours, undo a reset and bounce on the built playground', async ({ page }) => {
  const errors = await start(page)
  const click = (name) => button(page, name).click()
  const hint = page.locator('.buildHint')
  await page.keyboard.press('g')
  await expect(button(page, 'Garden')).toHaveAttribute('aria-pressed', 'true')
  await page.mouse.click(475, 315)
  await expect(hint).toContainText('open land')
  await expect(button(page, 'Undo')).toBeDisabled()
  await click('Top view')
  await click('Zoom in')
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await expect(page.locator('#game')).toBeInViewport({ ratio: 1 })
  await click('Zoom out')
  const tap = () => page.mouse.click(683, 410)
  await page.keyboard.press('6')
  await expect(button(page, 'Planters')).toHaveAttribute('aria-pressed', 'true')
  await tap()
  await expect(hint).toContainText('Veggies & flowers')
  await tap()
  await expect(hint).toContainText('Flowers & veggies')
  await click('Garden')
  for (const name of features.Garden) {
    await tap()
    await expect(hint).toContainText(name)
  }
  await click('Heather garden')
  await tap()
  await expect(hint).toContainText('Veggies & flowers')
  await page.keyboard.press('p')
  for (const name of features.Playground) {
    await tap()
    await expect(hint).toContainText(name)
  }
  await click('Undo')
  await click('Redo')
  await click('Reset area')
  await click('Undo')
  await click('Explore')
  await expect(page.locator('#jump')).toContainText('Bounce')
  await page.keyboard.press('Space')
  await expect(page.locator('body')).toHaveAttribute('data-foot', 'jump')
  await expect(page.locator('body')).toHaveAttribute('data-foot', 'bounce', { timeout: 8500 })
  await click('Build')
  await click('Top view')
  await page.keyboard.press('8')
  await expect(button(page, 'Erase')).toHaveAttribute('aria-pressed', 'true')
  await tap()
  await click('Explore')
  await expect(page.locator('body')).toHaveAttribute('data-foot', 'walk')
  expect(errors).toEqual([])
})

test('phone tap, drag and pinch work with all the outdoor tools on the shelf', async ({
  browser,
  baseURL,
}) => {
  const page = await browser.newPage({ baseURL, hasTouch: true, viewport: { width: 375, height: 730 } })
  try {
    const errors = await start(page)
    for (const [width, height] of [
      [320, 568],
      [844, 390],
      [375, 730],
    ]) {
      await page.setViewportSize({ width, height })
      await expect(page.locator('.buildShelf button')).toHaveCount(11)
      for (const b of await page.locator('.buildShelf button').all())
        await expect(b).toBeInViewport({ ratio: 1 })
      await button(page, 'Garden').tap()
      await button(page, 'Playground').tap()
    }
    await button(page, 'Top view').tap()
    const device = await page.context().newCDPSession(page)
    const touch = (type, ...points) =>
      device.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: points.map(([x, y], id) => ({ x, y, id })),
      })
    await touch('touchStart', [187, 365])
    await touch('touchStart', [187, 365], [220, 385])
    await touch('touchEnd')
    await expect(button(page, 'Undo')).toBeDisabled()
    for (const name of ['Planters', 'Garden', 'Playground']) {
      await button(page, name).tap()
      await touch('touchStart', [187, 365])
      await touch('touchMove', [214, 392])
      await touch('touchEnd')
      await expect(page.locator('.buildHint')).toContainText(name + ' · 4 tiles')
      await button(page, 'Undo').tap()
      await expect(button(page, 'Undo')).toBeDisabled()
    }
    expect(errors).toEqual([])
  } finally {
    await page.close()
  }
})
