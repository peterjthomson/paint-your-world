import { test, expect } from '@playwright/test'
import { PNG } from 'pngjs'

// Sample the hands in the close-up. The wisp should light up the robe pose,
// then disappear when trying another outfit in the same camera.
async function blueLight(page) {
  const pixels = PNG.sync.read(
    await page.screenshot({ clip: { x: 250, y: 480, width: 300, height: 240 } }),
  ).data
  let count = 0
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i] < 146 && pixels[i + 1] > 172 && pixels[i + 2] > 235) count++
  }
  return count
}

test('wardrobe portraits, robe pose and saved outfits', async ({ page }, info) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 400))
  })
  await page.route('https://**/*', (r) => r.abort())
  const button = (name) => page.getByRole('button', { name, exact: true })
  const press = (name) => button(name).click({ timeout: 9000 })
  const selected = (name) => expect(button(name)).toHaveAttribute('aria-pressed', 'true')
  await page.goto('/')
  await expect(page.locator('#mapButton')).toBeEnabled()
  const badge = page.locator('#place img')
  const firstLook = await badge.getAttribute('src')
  await press('Me')
  await selected('Fox')
  await selected('Robe')
  await selected('Fabric Indigo')
  await expect(button('Shoes Cloud')).toBeInViewport({ ratio: 1 })
  await press('Zoom')
  await expect.poll(() => blueLight(page), { timeout: 10000 }).toBeGreaterThan(800)
  await page.waitForTimeout(950)
  await page.screenshot({ path: info.outputPath('fox-portrait.jpg'), quality: 95 })
  await press('Sailor')
  await expect.poll(() => blueLight(page)).toBeLessThan(100)
  for (const animal of ['Cat', 'Dog', 'Polar bear', 'Penguin', 'Lemur', 'Tiger', 'Cheetah']) {
    await press(animal)
    await selected(animal)
    await expect(button('Full')).toBeVisible()
  }
  await press('Full')
  await press('Turn')
  await press('Coat')
  await press('Fabric Teal')
  await press('Wear it')
  await expect(badge).toHaveAttribute('src', /^data:image\/png/)
  expect(await badge.getAttribute('src')).not.toBe(firstLook)
  await page.reload()
  await expect(page.locator('#mapButton')).toBeEnabled()
  await press('Me')
  await selected('Cheetah')
  await selected('Coat')
  await selected('Fabric Teal')
  await expect(button('Zoom')).toBeVisible()
  expect(errors).toEqual([])
})
