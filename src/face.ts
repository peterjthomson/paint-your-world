import * as T from 'three'
import { dice, texture } from './art'
import type { Animal, Look } from './life'
import {
  colour,
  cream,
  furSurface,
  groom,
  ink,
  joint,
  loft,
  oval,
  part,
  profile,
  smooth,
  surface,
  sweep,
  type Knot,
} from './sculpt'

// Half-width, depth, forward offset and bridge of the nose, at 5 cm intervals
// from chin to crown. The same sections locate the lids, brows and smile.
const skull = [
  [0.002, 0.003, 0.196, 0],
  [0.197, 0.219, 0.142, 0.099],
  [0.334, 0.31, 0.109, 0.164],
  [0.432, 0.377, 0.073, 0.192],
  [0.491, 0.414, 0.05, 0.225],
  [0.547, 0.44, 0.034, 0.244],
  [0.555, 0.456, 0.024, 0.216],
  [0.556, 0.466, 0.015, 0.148],
  [0.552, 0.48, 0.006, 0.088],
  [0.536, 0.489, 0, 0.039],
  [0.534, 0.486, -0.003, 0.011],
  [0.535, 0.477, -0.006, 0],
  [0.528, 0.46, -0.012, 0],
  [0.51, 0.434, -0.016, 0],
  [0.48, 0.398, -0.022, 0],
  [0.431, 0.361, -0.024, 0],
  [0.38, 0.312, -0.026, 0],
  [0.302, 0.252, -0.03, 0],
  [0.218, 0.177, -0.03, 0],
  [0.003, 0.003, -0.03, 0],
]

const irisPaints = new Map<string, T.Texture>()
function eyeshadow(animal: Animal) {
  if (animal === 'Cat') return '#48b89c'
  if (animal === 'Polar bear' || animal === 'Penguin') return '#6db9de'
  if (animal === 'Lemur' || animal === 'Tiger') return '#ffa839'
  return '#d78d37'
}
function irisMap(hue: string) {
  if (irisPaints.has(hue)) return irisPaints.get(hue)!
  const map = texture(512, (c) => {
    const rand = dice(123)
    c.translate(256, 256)
    const circle = (x: number, y: number, r: number, paint: string | CanvasGradient) => {
      c.fillStyle = paint
      c.beginPath()
      c.arc(x, y, r, 0, Math.PI * 2)
      c.fill()
    }
    const white = c.createRadialGradient(0, 39, 84, 0, 29, 228)
    white.addColorStop(0, '#f9f3e7')
    white.addColorStop(0.64, '#eddbcd')
    white.addColorStop(1, '#876454')
    c.fillStyle = white
    c.fillRect(-256, -256, 512, 512)
    circle(0, 0, 142, '#251219')
    const iris = c.createLinearGradient(0, -110, 0, 153)
    iris.addColorStop(0, '#201625')
    iris.addColorStop(0.48, '#' + colour(hue, 0.38).getHexString())
    iris.addColorStop(0.94, hue)
    iris.addColorStop(1, '#492920')
    circle(0, 0, 134, iris)
    for (let j = 0; j < 468; j++) {
      c.rotate(2.4)
      c.strokeStyle = j % 2 ? '#ffda8a48' : '#180d263f'
      c.lineWidth = rand() * 3.3
      c.beginPath()
      c.moveTo(0, 83 + rand() * 26)
      c.quadraticCurveTo(rand() * 8 - 4, 115, rand() * 8 - 4, 119 + rand() * 13)
      c.stroke()
    }
    c.setTransform(1, 0, 0, 1, 256, 256)
    circle(0, -4, 88, '#0c0a12')
    const sky = c.createLinearGradient(0, -142, 0, 69)
    sky.addColorStop(0, '#160d1bc4')
    sky.addColorStop(0.52, '#6b8db258')
    sky.addColorStop(0.72, '#7887aa00')
    circle(0, 0, 136, sky)
    for (let i = 0; i < 18; i++) {
      const x = rand() * 157 - 90
      circle(x, -38 - rand() * 43 - x * x * 0.002, rand() * 4, '#cbebff77')
    }
    const lid = c.createLinearGradient(0, -169, 0, 26)
    lid.addColorStop(0, '#361621bb')
    lid.addColorStop(1, '#25112400')
    c.fillStyle = lid
    c.fillRect(-256, -256, 512, 286)
    circle(-44, -62, 27, '#d8f5ff66')
    circle(-44, -62, 20, '#ffffff')
    circle(-14, -81, 6, '#fffdf0')
    circle(59, 62, 10, '#ffedd4cd')
    circle(42, 74, 4, '#fff1d5')
  })
  map.wrapS = map.wrapT = T.ClampToEdgeWrapping
  irisPaints.set(hue, map)
  return map
}

function faceShape(animal: Animal) {
  const fox = animal === 'Fox',
    cat = animal === 'Cat' || animal === 'Tiger' || animal === 'Cheetah'
  const snout = fox ? 1 : animal === 'Dog' ? 0.91 : animal === 'Penguin' ? 0 : cat ? 0.37 : 0.64
  const sections = skull.map(([w, d, z, l], i) => [
    w * (i < 10 && !fox ? 1 - 0.083 * Math.sin(i * 0.36) : 1),
    d,
    z,
    l * snout,
  ])
  return (y: number) => {
    const [w, d, z, length] = profile(sections, T.MathUtils.clamp((y + 0.45) * 20, 0, 19))
    return {
      w,
      depth: (x: number, cos: number) =>
        z + d * cos + length * Math.exp(-((x / (0.15 - 0.18 * y)) ** 2)) * Math.max(0, cos),
    }
  }
}
type Front = (x: number, y: number) => number

// Build the face and its markings on a continuous skin. All coordinates here
// are local to the head so the fur and features turn together.
function skullMesh(head: T.Group, look: Look, density: number) {
  const { animal, fur } = look
  const ginger = colour(fur),
    ivory = colour(cream),
    dark = colour('#392027')
  const fox = animal === 'Fox',
    cat = animal === 'Cat',
    tiger = animal === 'Tiger'
  const shape = faceShape(animal)
  const rand = dice(2027)
  const spots = Array.from({ length: 38 }, () => [
    rand() * Math.PI,
    rand() * 0.59 - 0.19,
    0.014 + rand() * 0.022,
  ])
  const skin = surface(density ? 144 : 64, density ? 88 : 42, (u, v) => {
    const a = (u - 0.5) * 2 * Math.PI,
      y = v * 0.95 - 0.45
    const { w, depth } = shape(y)
    const cos = Math.cos(a),
      x = w * Math.sin(a),
      ax = Math.abs(x),
      z = depth(x, cos)
    const tint = ginger.clone()
    const eyeDist = Math.hypot((ax - 0.209) * 0.85, y - 0.032)
    const front = smooth(cos, -0.55, 0.38)
    const blaze =
      -0.177 + 0.219 * ax + 0.022 * Math.cos(12 * ax) - 0.295 * (1 - front) + 0.006 * Math.cos(67 * a + 2 * y)
    const cheeks = 1 - smooth(y, blaze - 0.018, blaze + 0.024)
    if (animal === 'Penguin') {
      const bib = Math.hypot((ax - 0.174) / 0.247, (y + 0.068) / 0.365)
      tint.lerp(ivory, (1 - smooth(bib, 0.96, 1.04)) * front)
    } else {
      tint.multiplyScalar(0.67 + 0.23 * front + 0.22 * v)
      tint.lerp(colour('#ffe9bd'), 0.09 * Math.exp(-((eyeDist - 0.171) ** 2) * 280) * front)
      tint.multiplyScalar(1 - 0.69 * (1 - smooth(eyeDist, 0.095, 0.177)) * front)
      if (cat || tiger) {
        // Tiger markings follow the curvature of the skull, including the back.
        const angle = Math.abs(a)
        let stripe = 0
        for (let i = 0; i < 3; i++) {
          const line = 0.041 - i * 0.092 + 0.07 * Math.sin(angle * 2.46 - 2.24)
          stripe = Math.max(
            stripe,
            (1 - smooth(Math.abs(y - line), 0.017, 0.033)) * smooth(angle, 0.71, 1.47),
          )
          const center = i * (0.19 + 0.32 * y)
          stripe = Math.max(
            stripe,
            (1 - smooth(Math.abs(angle - center), 0.035, 0.097)) *
              smooth(y, 0.219 + i * 0.058, 0.353 + i * 0.045),
          )
        }
        tint.lerp(cat ? ginger.clone().multiplyScalar(0.25) : dark, stripe)
      } else if (animal === 'Cheetah') {
        for (const [angle, h, r] of spots) {
          if (angle < 0.79 && h < 0.205) continue
          const dist = Math.hypot((Math.abs(a) - angle) * w, y - h)
          tint.lerp(dark, 1 - smooth(dist, r * 0.64, r * 1.3))
        }
      } else if (animal === 'Lemur' || (animal === 'Dog' && x > 0)) {
        tint.lerp(
          animal === 'Dog' ? colour('#7e4936') : colour('#312837'),
          (1 - smooth(eyeDist, 0.15, 0.205)) * front,
        )
      }
      tint.lerp(ivory, cheeks)
      tint.multiplyScalar(0.6 + 0.4 * smooth(y, -0.462, -0.159))
      const lip = -0.278 + 0.064 * (ax / 0.182) ** 2
      if (cos > 0.92 && ax < 0.202) {
        const curve = 1 - smooth(Math.abs(lip - y), 0, 0.025)
        tint.multiplyScalar(1 - 0.36 * curve)
      }
    }
    return [x, y, z, tint]
  })
  const skull = part(head, skin, furSurface)
  groom(skull, Math.floor(28500 * density), (p, n, d) => {
    const x = Math.abs(p.x),
      y = p.y
    const cheek = smooth(x, 0.32, 0.56) * (1 - smooth(Math.abs(y + 0.145), 0.07, 0.26))
    const crest = smooth(y, 0.26, 0.47)
    d.set(p.x * 2.1, y < -0.11 ? -0.47 + cheek * 0.89 : y * 3 + 0.36, -0.61 - crest * 0.31)
    if (n.z < -0.3) d.y = -1.1
    const clearance = smooth(Math.hypot((x - 0.209) * 0.87, y - 0.025), 0.103, 0.154)
    if (n.z > 0.38 && clearance === 0) return 0
    const snout = n.z > 0.346 && y < -0.094 ? 0.26 + 0.74 * smooth(x, 0.144, 0.286) : 1
    if (cheek > 0.25) d.y += 0.216 * Math.sin(p.y * 62)
    return (0.032 + cheek * (fox ? 0.145 : 0.065) + crest * 0.045) * (n.z > 0.38 ? clearance : 1) * snout
  })
  return (x: number, y: number) => {
    const { w, depth } = shape(y)
    return depth(x, Math.sqrt(Math.max(0, 1 - (x / w) ** 2)))
  }
}

function sculptEye(head: T.Group, s: number, front: Front, animal: Animal) {
  const cx = s * 0.205,
    cy = 0.024,
    cz = front(cx, cy)
  const eye = joint(head, cx, cy, cz)
  const w = animal === 'Polar bear' ? 0.112 : 0.125
  const lid = new T.MeshStandardMaterial({ color: 0x281820, roughness: 0.73 })
  const texture = irisMap(eyeshadow(animal)).clone()
  texture.needsUpdate = true
  const lens = new T.MeshBasicMaterial({ map: texture })
  lens.addEventListener('dispose', () => texture.dispose())
  for (const dark of [true, false]) {
    const shell = surface(
      36,
      20,
      (u, v) => {
        const t = 2 * u - 1,
          f = Math.sqrt(Math.max(0, 1 - t * t))
        const x = (w + (dark ? 0.009 : 0)) * t
        const h = (v * 2 - 1) * f
        const y =
          (h >= 0 ? 0.104 + (dark ? 0.014 : 0) : 0.085 + (dark ? 0.005 : 0)) * h + t * 0.019 * s + 0.004
        const z = front(cx + x, cy + y) - cz + 0.008 + (dark ? 0 : 0.004) + 0.015 * (1 - t * t - h * h)
        return [x, y, z, undefined, 0.5 + (x + s * 0.012) / 0.363, 0.5 + (y - 0.007) / 0.363]
      },
      false,
    )
    const patch = part(eye, shell, dark ? lid : lens)
    patch.castShadow = false
  }
  const lash: Knot[] = []
  for (let i = 0; i <= 16; i++) {
    const a = 1.82 - i * 0.116,
      x = s * 0.129 * Math.cos(a),
      y = 0.11 * Math.sin(a) + 0.019 * Math.cos(a) + 0.006
    lash.push([x, y, front(cx + x, cy + y) - cz + 0.013, 0.003 + 0.009 * Math.sin(i * 0.182)])
  }
  lash.push([s * 0.151, 0.035, front(cx + s * 0.151, cy + 0.035) - cz + 0.012, 0.0005])
  sweep(eye, lid, lash, 0.68).castShadow = false
  const ridge = joint(head, cx, 0.207, front(cx, 0.207))
  const brow: Knot[] = []
  for (let j = 0; j <= 9; j++) {
    const k = j / 9
    const x = (k - 0.48) * 0.201 * s,
      y = 0.039 * Math.sin(Math.PI * k) - 0.016 * k
    brow.push([
      x,
      y,
      front(cx + x, 0.207 + y) - ridge.position.z + 0.007,
      0.001 + 0.017 * Math.pow(Math.sin(Math.PI * k), 0.66) * (1.42 - k),
    ])
  }
  sweep(ridge, animal === 'Lemur' ? '#ffe9c4' : '#6e3420', brow, 0.68)
  return (blink: number, gaze: number, browLift: number, down: number) => {
    texture.offset.y = down * 0.016
    texture.offset.x = gaze
    eye.scale.y = 1 - 0.951 * blink
    eye.position.z = cz + 0.009 * blink
    ridge.position.y = 0.207 + browLift - 0.009 * blink
    ridge.position.z = front(cx, ridge.position.y)
  }
}

function noseAndSmile(head: T.Group, animal: Animal, front: Front) {
  const bird = animal === 'Penguin'
  const y = bird ? -0.101 : -0.174,
    z = front(0, y)
  const nose = joint(head, 0, y, z)
  const finish = new T.MeshStandardMaterial({
    color: bird ? '#ef9325' : animal === 'Cat' ? '#b25d63' : '#2b1e25',
    roughness: 0.33,
  })
  if (bird) {
    loft(nose, finish, [
      [-0.077, 0.013, 0.008, 0.033],
      [-0.039, 0.092, 0.085, 0.039],
      [0.012, 0.108, 0.124, 0.03],
      [0.065, 0.028, 0.045, 0],
      [0.068, 0.002, 0.002],
    ])
    return
  }
  const small = animal === 'Cat' || animal === 'Lemur'
  nose.scale.setScalar(small ? 0.79 : 1)
  loft(nose, finish, [
    [-0.053, 0.002, 0.002, 0.024],
    [-0.036, 0.041, 0.032, 0.027],
    [0.002, 0.073, 0.047, 0.025],
    [0.036, 0.065, 0.037, 0.013],
    [0.05, 0.033, 0.021, 0.004],
    [0.052, 0.001, 0.001],
  ])
  for (const s of [-1, 1]) {
    oval(nose, '#140e14', s * 0.042, -0.009, 0.064, 0.013, 0.009, 0.005).rotation.z = s * 0.42
  }
  const corner = animal === 'Fox' ? 0.188 : 0.143
  const lip: Knot[] = []
  for (let i = -12; i <= 12; i++) {
    const t = i / 12,
      x = corner * t
    const y = -0.271 + 0.054 * t * t + 0.011 * t - 0.004 * Math.cos(7 * t)
    lip.push([x, y, front(x, y) + 0.007, 0.002 + 0.0045 * (1 - t * t)])
  }
  sweep(head, '#603534', lip)
  sweep(head, '#74443a', [
    [0, -0.204, front(0, -0.204) + 0.001, 0.004],
    [0, -0.234, front(0, -0.234) + 0.003, 0.0035],
    [0, -0.275, front(0, -0.275) + 0.005, 0.001],
  ])
  if (animal === 'Polar bear' || animal === 'Dog') return
  const whisker = new T.MeshBasicMaterial({
    color: '#572c24',
    transparent: true,
    opacity: 0.64,
    depthWrite: false,
  })
  for (const s of [-1, 1])
    for (let j = 0; j < 3; j++) {
      const x = 0.124 + 0.018 * j,
        y = -0.182 - j * 0.018,
        z = front(x, y)
      const r = animal === 'Fox' ? 0.014 : 0.104
      sweep(
        head,
        whisker,
        [
          [x * s, y, z, 0.0019],
          [(x + 0.08) * s, y + 0.014 - j * 0.012, z - 0.009, 0.0016],
          [s * (0.361 + r), y + 0.018 - j * 0.026, z - 0.082, 0.001],
          [s * (0.44 + r), y + 0.012 - j * 0.052, z - 0.156, 0.0001],
        ],
        1,
        undefined,
        5,
      ).castShadow = false
    }
}

function pinna(ear: T.Group, fur: string, density: number, cat: boolean) {
  const outer = colour(fur),
    tip = colour('#482326'),
    blush = colour('#b75d48')
  const rings = [
    [0.136, 0.082, -0.115],
    [0.222, 0.133, 0.012],
    [0.196, 0.126, 0.171],
    [0.152, 0.098, 0.333],
    [0.094, 0.079, 0.495],
    [0.049, 0.043, 0.565],
    [0.001, 0.002, 0.591],
  ]
  const g = surface(60, 38, (u, v) => {
    const a = (u - 0.5) * Math.PI * 2,
      c = Math.cos(a)
    const [w, d, y] = profile(rings, v * 6),
      x = Math.sin(a) * w
    const depth = smooth(v, 0.067, 0.297) * (1 - smooth(v, 0.708, 0.931))
    const inside = smooth(c, 0.44, 0.895) * depth
    const z = d * (c - 0.79 * inside) + 0.082 * v + 0.026 * Math.sin(a)
    const tint = outer.clone().lerp(tip, smooth(v, 0.31, 0.723) * (cat ? 0.62 : 1))
    tint.lerp(colour('#ffe1b7'), smooth(c, 0.19, 0.632) * depth)
    tint.lerp(blush.clone().multiplyScalar(0.55 + 0.41 * Math.sin(v * 4)), inside)
    return [x, y, z, tint]
  })
  const skin = part(ear, g, furSurface)
  groom(skin, Math.floor(4100 * density), (p, n, d) => {
    const interior = n.z > 0.46 && p.y < 0.45
    d.set(-p.x * (interior ? 6 : 1), 0.82, -0.04)
    return interior ? 0.066 : 0.038
  })
}
export function face(head: T.Group, look: Look, density: number) {
  const { animal, fur } = look
  const front = skullMesh(head, look, density)
  noseAndSmile(head, animal, front)
  if (animal === 'Fox' && look.hat === 'None') {
    for (let i = -2; i <= 2; i++) {
      const x = i * 0.067,
        y = 0.511 - 0.01 * i * i
      const lock = sweep(
        head,
        furSurface,
        [
          [x, 0.408, 0.14, 0.066],
          [x + 0.011, 0.456, 0.098, 0.055],
          [x + 0.042, y, 0.06, 0.02],
          [x + 0.083, y + 0.048, 0.012, 0.001],
        ],
        0.74,
        [fur, fur, fur, fur],
        14,
      )
      groom(lock, Math.floor(502 * density), (_p, _n, d) => {
        d.set(0.47, 0.94, -0.57)
        return 0.034
      })
    }
  }
  const sides = [-1, 1].map((s) => {
    const ear = joint(head, s * 0.319, 0.255, -0.021)
    const blink = sculptEye(head, s, front, animal)
    const pointy = animal === 'Fox' || animal === 'Cat'
    ear.rotation.order = 'YXZ'
    if (pointy) {
      ear.rotation.z = -s * (animal === 'Fox' ? 0.372 : 0.45)
      ear.rotation.y = s * 0.147
      ear.scale.x = s
      if (animal === 'Cat') ear.scale.multiplyScalar(0.782)
      pinna(ear, fur, density, animal === 'Cat')
    } else if (animal === 'Dog') {
      ear.position.set(s * 0.417, 0.232, 0.005)
      ear.rotation.z = s * 0.23
      const fold = sweep(
        ear,
        furSurface,
        [
          [0, 0.1, 0, 0.004],
          [s * 0.065, 0.021, 0, 0.14],
          [s * 0.123, -0.193, 0.05, 0.172],
          [s * 0.155, -0.349, 0.118, 0.148],
          [s * 0.139, -0.415, 0.126, 0.109],
          [s * 0.134, -0.454, 0.123, 0.002],
        ],
        1,
        Array(6).fill('#663429'),
        20,
      )
      groom(fold, Math.floor(3800 * density), (_p, _n, d) => {
        d.set(s * 0.18, -1, 0.15)
        return 0.061
      })
    } else if (animal !== 'Penguin') {
      ear.position.set(s * 0.39, 0.311, -0.034)
      ear.rotation.y = s * 0.438
      const rounded = part(
        ear,
        surface(32, 18, (u, v) => {
          const a = 2 * Math.PI * u,
            r = Math.sin(v * Math.PI)
          return [
            r * 0.172 * Math.sin(a),
            0.053 - 0.193 * Math.cos(v * Math.PI),
            r * 0.129 * Math.cos(a),
            colour(animal === 'Lemur' ? cream : fur),
          ]
        }),
        furSurface,
      )
      groom(rounded, Math.floor(1600 * density), (_p, _n, d) => {
        d.set(s * 0.34, 0.89, -0.56)
        return 0.034
      })
      oval(ear, animal === 'Lemur' ? ink : '#c9806e', 0, 0.053, 0.065, 0.119, 0.124, 0.072)
    }
    return { ear, blink, s }
  })
  return (time: number, wind: number, turn: number, down: number) => {
    const closed = Math.pow(Math.max(0, Math.sin(time * 1.83 + 0.29 * Math.sin(time * 2.9))), 145)
    const gaze = 0.016 * Math.sin(1.45 * time) + turn * 0.032
    for (const { ear, s, blink } of sides) {
      ear.rotation.x =
        Math.pow(Math.max(0, Math.sin(2.24 * time + s * 0.17)), 15) * 0.189 - 0.09 - wind * 0.27
      blink(closed, gaze, 0.007 * Math.sin(2.17 * time + s * 0.65), down)
    }
  }
}
