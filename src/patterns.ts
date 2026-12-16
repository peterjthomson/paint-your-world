import { dice, texture } from './art'
import { get, settings, tool } from './controls'

const names = ['Splash', 'Star', 'Heart', 'Rainbow', 'Dots', 'Stripes', 'Flower', 'Swirl']
const rainbow = ['#ff466d', '#ff922b', '#ffdf48', '#31dd8a', '#36bbff', '#9451ff']
const cell = 256
type Pen = CanvasRenderingContext2D
function circle(c: Pen, x: number, y: number, r: number) {
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
  c.fill()
}
function splat(c: Pen) {
  const rand = dice(104)
  const polar = (a: number, r: number): [number, number] => [r * Math.cos(a), r * Math.sin(a)]
  c.beginPath()
  const n = 9,
    step = (2 * Math.PI) / n
  c.moveTo(55, 0)
  for (let i = 0; i < n; i++) {
    const a = (i + 0.5) * step,
      r = 78 + rand() * 29
    c.bezierCurveTo(...polar(a - 0.1, 58), ...polar(a - 0.25, r), ...polar(a, r))
    c.bezierCurveTo(...polar(a + 0.25, r), ...polar(a + 0.08, 53), ...polar(a + step / 2, 55))
  }
  c.fill()
  for (let i = 0; i < 13; i++) circle(c, ...polar(rand() * 6.28, 93 + rand() * 22), 3 + rand() * 7)
}
function draw(c: Pen, pattern: number, color: string) {
  c.save()
  c.translate(128, 128)
  c.fillStyle = c.strokeStyle = color
  if (pattern === 0) splat(c)
  if (pattern === 1) {
    c.lineWidth = 15
    c.lineJoin = 'round'
    c.beginPath()
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5,
        r = i % 2 ? 53 : 109
      c.lineTo(Math.sin(a) * r, -Math.cos(a) * r)
    }
    c.closePath()
    c.fill()
    c.stroke()
  }
  if (pattern === 2) {
    c.beginPath()
    c.moveTo(0, 103)
    c.bezierCurveTo(-214, -38, -61, -163, 0, -59)
    c.bezierCurveTo(61, -163, 214, -38, 0, 103)
    c.fill()
  }
  if (pattern === 3) {
    const g = c.createLinearGradient(-70, -80, 66, 80)
    rainbow.forEach((hex, i) => g.addColorStop(i / 5, hex))
    c.fillStyle = g
    splat(c)
  }
  if (pattern === 4)
    for (let i = -2; i <= 2; i++)
      for (let j = -2; j <= 2; j++) {
        const r = Math.hypot(i, j)
        if (r < 2.5) circle(c, i * 44, j * 44, 19 - r * 2)
      }
  if (pattern === 5) {
    c.rotate(0.68)
    c.lineCap = 'round'
    c.lineWidth = 23
    for (let i = -2; i <= 2; i++) {
      const l = Math.sqrt(104 ** 2 - (42 * i) ** 2)
      c.beginPath()
      c.moveTo(i * 42, -l)
      c.lineTo(i * 42, l)
      c.stroke()
    }
  }
  if (pattern === 6) {
    for (let i = 0; i < 6; i++) {
      c.rotate(Math.PI / 3)
      circle(c, 0, -63, 46)
    }
    c.fillStyle = '#ffe34a'
    circle(c, 0, 0, 37)
  }
  if (pattern === 7) {
    c.lineWidth = 23
    c.lineCap = 'round'
    c.beginPath()
    for (let a = 0; a < 15; a += 0.05) c.lineTo(7 * a * Math.cos(a), 7 * a * Math.sin(a))
    c.stroke()
  }
  c.restore()
}
// Hidden atlas cells for the ride trails. White is tinted by each
// stroke's vertex colour, so one texture and draw call serve every vehicle.
export const trailStyle = {
  Car: 8,
  Train: 9,
  Bike: 10,
  Scooter: 11,
  Boat: 12,
  'Jet Ski': 13,
  'Quad bike': 14,
  Hovercraft: 15,
}
function stripe(c: Pen, pattern: number) {
  c.save()
  c.translate((pattern % 4) * cell, Math.floor(pattern / 4) * cell)
  c.fillStyle = '#fff'
  if (pattern === 8) {
    c.beginPath()
    c.roundRect(51, 5, 154, 246, 70)
    c.fill()
    for (let i = 0; i < 6; i++) circle(c, 42 + 172 * (i % 2), 36 + 33 * i, 5 + (i % 4))
  }
  if (pattern === 9) {
    const g = c.createLinearGradient(0, 0, 256, 0)
    for (const x of [0, 0.12, 0.26, 0.39, 0.5, 0.61, 0.74, 0.88, 1])
      g.addColorStop(x, 'rgba(255,255,255,' + (0.03 + 0.64 * Math.sin(x * Math.PI)) + ')')
    c.fillStyle = g
    c.fillRect(0, 4, 256, 248)
    c.fillStyle = 'white'
    for (const x of [52, 99, 157, 204]) c.fillRect(x - 2, 4, 4, 248)
  }
  if (pattern === 10) {
    circle(c, 128, 82, 26)
    circle(c, 128, 169, 16)
  }
  if (pattern === 11) {
    c.translate(42, 42)
    c.scale(0.67, 0.67)
    draw(c, 1, '#fff')
  }
  if (pattern === 13) {
    for (const side of [-1, 1]) {
      for (let i = 0; i < 25; i++) {
        const t = i / 24
        circle(c, 128 + side * (19 + 64 * t * t), 18 + t * 215, 16 - 10 * t)
      }
      for (let i = 0; i < 5; i++) circle(c, 128 + side * (46 + i * 14), 65 + i * 35, 8 - i)
    }
  }
  if (pattern === 14) {
    for (const side of [-1, 1])
      for (let i = 0; i < 6; i++) {
        c.save()
        c.translate(128 + side * 72, 24 + i * 42)
        c.rotate(side * 0.32)
        c.fillRect(-22, -11, 44, 22)
        c.restore()
      }
  }
  if (pattern === 15)
    for (let j = 0; j < 3; j++) {
      c.beginPath()
      c.lineWidth = 10 + j * 4
      c.strokeStyle = '#fff'
      c.arc(128, 4 + j * 52, 104, 0.24, Math.PI - 0.24)
      c.stroke()
    }
  if (pattern === 12) {
    for (const side of [-1, 1])
      for (let j = 0; j < 9; j++) circle(c, 128 + side * (21 + j * 9), 24 + j * 24, 22 - j * 1.35)
  }
  c.restore()
}
export const atlas = texture(cell * 4, (c) => {
  for (const p of Object.values(trailStyle)) stripe(c, p)
  names.forEach((_, i) => {
    c.save()
    c.translate((i % 4) * cell, Math.floor(i / 4) * cell)
    draw(c, i, '#fff')
    c.restore()
  })
})
export function setupPalette() {
  const holder = get('patterns')
  function refresh() {
    const preview = get('pattern').querySelector('canvas')!
    const stamp = (el: HTMLCanvasElement, index: number) => {
      const c = el.getContext('2d')!
      c.clearRect(0, 0, 64, 64)
      c.save()
      c.scale(0.25, 0.25)
      draw(c, index, settings.color)
      c.restore()
    }
    stamp(preview, settings.pattern)
    Array.from(holder.children).forEach((b, i) => {
      b.setAttribute('aria-pressed', String(settings.pattern === i))
      stamp(b.querySelector('canvas')!, i)
    })
    Array.from(get('sizes').querySelectorAll('button')).forEach((b, i) => {
      b.setAttribute('aria-pressed', String(settings.size === sizes[i]))
    })
  }
  names.forEach((name, i) => {
    const b = document.createElement('button')
    b.innerHTML = '<canvas width="64" height="64"></canvas>' + name
    b.onclick = () => {
      settings.pattern = i
      tool('trail')
      refresh()
    }
    holder.append(b)
  })
  const sizes = [1.3, 2.2, 3.5, 5.5]
  sizes.forEach((size, i) => {
    const b = document.createElement('button')
    b.setAttribute('aria-label', ['Tiny', 'Small', 'Medium', 'Large'][i])
    b.innerHTML = `<span style="width:${9 + i * 6}px;height:${9 + i * 6}px"></span>`
    b.onclick = () => {
      settings.size = size
      tool('trail')
      refresh()
    }
    get('sizes').append(b)
  })
  get('palette').onchange = refresh
  refresh()
}
