import * as T from 'three'
import { dice, texture } from './art'

// Short sprays of overlapping, folded leaves. The tips catch more light
// than the undersides and the crown still has gaps to see the sky through.
export function spray(grass = false) {
  const rand = dice(grass ? 313 : 452)
  const pos: number[] = [],
    col: number[] = [],
    norm: number[] = []
  const up = new T.Vector3(0, 1, 0)
  for (let j = 0; j < (grass ? 27 : 146); j++) {
    const a = j * 2.4,
      r = Math.sqrt(rand()),
      x = Math.sin(a) * r * 0.45,
      z = Math.cos(a) * r * 0.45
    const y = grass ? 0 : (rand() - 0.38) * 0.79 * Math.sqrt(1 - r * r)
    const light = 0.54 + rand() * 0.49 + y * 0.56
    const l = grass ? 0.13 + rand() * 0.39 : 0.112 + rand() * 0.226,
      w = grass ? 0.026 + rand() * 0.041 : 0.042 + rand() * 0.079
    const angle = a + rand() * 1.7 - 0.85,
      dx = Math.sin(angle),
      dz = Math.cos(angle)
    const lift = grass ? 1 : rand() * 0.9 - 0.58
    const normal = new T.Vector3(x, 0.38 + y, z).normalize()
    for (const [along, across, k] of [
      [-0.47, 0, 0.62],
      [0.01, 1, 0.88],
      [0.58, 0, 1.34],
      [-0.47, 0, 0.62],
      [0.58, 0, 1.34],
      [0.01, -1, 0.93],
    ]) {
      const h = grass ? along + 0.47 : along
      pos.push(
        x + l * dx * h * 0.65 + dz * w * across,
        y + l * h * lift - 0.021 * Math.abs(across),
        z + l * dz * h * 0.65 - dx * w * across,
      )
      col.push(light * k, light * k, light * k * 0.91)
      norm.push(
        ...normal
          .clone()
          .lerp(up, 0.25 + along * 0.26)
          .toArray(),
      )
    }
  }
  const geo = new T.BufferGeometry()
  for (const [name, data] of Object.entries({ position: pos, color: col, normal: norm }))
    geo.setAttribute(name, new T.Float32BufferAttribute(data, 3))
  return geo
}

export function flagstones() {
  const map = texture(1024, (c) => {
    const r = dice(660)
    c.fillStyle = '#897e71'
    c.fillRect(0, 0, 1024, 1024)
    for (let j = 0; j < 14; j++) {
      const y = (j * 1024) / 14
      const cols = 8 + (j % 2),
        w = 1024 / cols
      for (let i = -1; i < cols; i++) {
        const x = (i + (j % 2) * 0.45) * w
        c.beginPath()
        c.moveTo(x + 2, y + 9)
        c.lineTo(x + 7 + r() * 8, y + 2)
        c.lineTo(x + w - 8, y + r() * 3)
        c.lineTo(x + w - 2, y + 7)
        c.lineTo(x + w - 1, y + 65 - r() * 6)
        c.lineTo(x + w - 6 - r() * 8, y + 71)
        c.lineTo(x + 10, y + 70)
        c.lineTo(x + 1, y + 65)
        c.closePath()
        c.fillStyle = ['#c9bba4', '#c5b7a7', '#b8ae9d', '#bbafa2', '#d2c0a7', '#c3b7a5'][Math.floor(r() * 6)]
        c.fill()
        c.save()
        c.clip()
        c.strokeStyle = '#77696b88'
        c.lineWidth = 7
        c.stroke()
        c.fillStyle = '#fff4d58a'
        c.fillRect(x, y + 3, w, 3)
        c.fillRect(x + 3, y, 3, 72)
        for (let k = 0; k < 100; k++) {
          c.fillStyle = k % 2 ? '#ffefd427' : '#72586914'
          c.beginPath()
          c.ellipse(x + r() * w, y + r() * 72, r() * 17, r() * 3.5, r() - 0.6, 0, 7)
          c.fill()
        }
        c.restore()
      }
    }
    const gradient = c.createLinearGradient(0, 0, 1024, 0)
    for (const p of [0, 1]) {
      gradient.addColorStop(p, '#51403290')
      gradient.addColorStop(0.15 + 0.7 * p, '#55333300')
    }
    c.fillStyle = gradient
    c.fillRect(0, 0, 1024, 1024)
    for (let i = 0; i < 210; i++) {
      const x = r() ** 3 * 211,
        y = r() * 1024
      c.fillStyle = ['#d57427', '#9b4a26', '#eead36', '#887638', '#7a612d'][i % 5]
      c.beginPath()
      c.ellipse(i % 2 ? x : 1024 - x, y, 4 + r() * 9, 2 + r() * 4, r() * 6, 0, 7)
      c.fill()
    }
  })
  map.repeat.y = 1 / 6
  return map
}
