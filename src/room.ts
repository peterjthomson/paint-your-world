import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { dice, texture } from './art'
import { catalogue, extent, fits, items, life, starter, type Item, type Layout, type Placeable } from './life'
import { avatar } from './avatar'

const walnut = '#734332',
  oak = '#b96b3e',
  honey = '#eaac60',
  brass = '#ffca65',
  linen = '#ffedc2',
  blue = '#275d68',
  jade = '#418c78',
  berry = '#b84442'
const wood = texture(512, (c) => {
  const rand = dice(873)
  c.fillStyle = '#714038'
  c.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 16; i++) {
    for (let j = -1; j < 4; j++) {
      const x = j * 172 + (i % 3) * 56,
        y = i * 32
      c.fillStyle = ['#e8ba87', '#d79964', '#dd9f6f', '#d09564'][Math.floor(rand() * 4)]
      c.fillRect(x + 1, y + 1, 170, 31)
      c.fillStyle = '#ffdfa39a'
      c.fillRect(x + 1, y + 1, 170, 2)
      for (let k = 0; k < 23; k++) {
        c.fillStyle = k % 2 ? '#80372321' : '#fff9c825'
        c.beginPath()
        c.ellipse(x + rand() * 172, y + rand() * 32, rand() * 25, rand() * 1.5, 0, 0, 7)
        c.fill()
      }
    }
  }
})
const paper = texture(256, (c) => {
  c.fillStyle = '#fef1cf'
  c.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 10; i++)
    for (let j = 0; j < 6; j++) {
      const x = 25.6 * i + 12.8,
        y = 42.67 * j + 21.33 * (i % 2)
      c.fillStyle = '#dbaa6e'
      c.beginPath()
      c.arc(x, y, 2, 0, 7)
      c.fill()
      c.fillStyle = '#9d957baa'
      for (const s of [-1, 1]) {
        c.beginPath()
        c.ellipse(x + 3 * s, y + 5, 1.6, 4, 0.8 * s, 0, 7)
        c.fill()
      }
    }
})
// A layered, hand-stippled harbour landscape behind each sash.
const coast = texture(512, (c) => {
  const r = dice(814),
    grad = c.createLinearGradient(0, 0, 0, 512)
  grad.addColorStop(0, '#78b9dc')
  grad.addColorStop(0.55, '#fff3c0')
  grad.addColorStop(0.56, '#94d9dc')
  grad.addColorStop(1, '#459797')
  c.fillStyle = grad
  c.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 220; i++) {
    c.fillStyle = '#fff9da77'
    c.fillRect(r() * 512, 290 + r() * 200, r() * 35, 1 + r() * 3)
  }
  for (let i = 0; i < 3; i++) {
    c.fillStyle = ['#99bace', '#7295a4', '#668d82'][i]
    for (let x = 0; x < 512; x++) {
      const v = 240 + i * 14 - 34 * Math.cos(0.012 * x + i * 2) - 18 * Math.sin(0.031 * x + i * 3)
      c.fillRect(x, v - r() * 6, 1, 285 + i * 9 - v + 6)
    }
  }
  for (const [x, y] of [
    [195, 350],
    [330, 322],
  ]) {
    c.fillStyle = '#fff8de'
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(x - 30, y)
    c.lineTo(x, y - 58)
    c.fill()
    c.fillRect(x - 32, y + 4, 44, 5)
  }
  for (let j = 0; j < 1500; j++) {
    const x = r() * 512,
      y = 526 - r() * (70 + 270 * Math.pow(Math.abs(x / 256 - 1), 3))
    c.fillStyle = ['#2f705d', '#64904c', '#ffbe45', '#ce5033', '#e5842d'][Math.floor(r() * 5)]
    c.beginPath()
    c.ellipse(x, y, 5 + r() * 12, 3 + r() * 6, r() - 0.6, 0, 7)
    c.fill()
  }
})
const rug = texture(512, (c) => {
  c.fillStyle = '#28565d'
  c.fillRect(0, 0, 512, 512)
  c.translate(256, 256)
  for (const rad of [248, 238, 205, 196, 87, 76, 37]) {
    c.strokeStyle = rad === 238 || rad === 87 ? '#c66c3f' : '#fbd28e'
    c.lineWidth = rad === 238 ? 9 : 4
    c.beginPath()
    c.arc(0, 0, rad, 0, 7)
    c.stroke()
  }
  for (let i = 0; i < 32; i++) {
    c.rotate(Math.PI / 16)
    for (const side of [-1, 1]) {
      c.fillStyle = i % 2 ? '#ed9e5c' : '#8bb9a6'
      c.beginPath()
      c.ellipse(146, 6 * side, 28, 6, side * 0.27, 0, 7)
      c.fill()
    }
    c.fillStyle = linen
    c.beginPath()
    c.arc(219, 0, 5, 0, 7)
    c.fill()
  }
})
const shade = texture(128, (c) => {
  const grad = c.createRadialGradient(64, 64, 0, 64, 64, 64)
  grad.addColorStop(0, '#260d12aa')
  grad.addColorStop(0.6, '#3f101366')
  grad.addColorStop(1, '#45191e00')
  c.fillStyle = grad
  c.fillRect(0, 0, 128, 128)
})
const bell = new T.CylinderGeometry(0.419, 0.048, 0.63, 16, 1, true)
const gilt = new T.MeshLambertMaterial({ color: brass, side: T.DoubleSide })
const shadow = new T.MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false })
const landscape = new T.MeshBasicMaterial({ map: coast })
const mats = new Map<string | T.Texture, T.Material>()
const block = new T.BoxGeometry(),
  round = new RoundedBoxGeometry(1, 1, 1, 2, 0.125)
const sphere = new T.SphereGeometry(0.5, 16, 10),
  cylinder = new T.CylinderGeometry(0.5, 0.5, 1, 28)
const cone = new T.CylinderGeometry(0.32, 0.5, 1, 24)
type Finish = string | T.Material | T.Texture
function part(
  g: T.Group,
  geo: T.BufferGeometry,
  color: Finish,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) {
  if (!(color instanceof T.Material)) {
    if (!mats.has(color))
      mats.set(color, new T.MeshLambertMaterial(typeof color === 'string' ? { color } : { map: color }))
    color = mats.get(color)!
  }
  const mesh = new T.Mesh(geo, color)
  mesh.position.set(x, y, z)
  mesh.scale.set(w, h, d)
  mesh.castShadow = mesh.receiveShadow = color !== shadow
  g.add(mesh)
  return mesh
}
function build(g: T.Group, geo: T.BufferGeometry = round) {
  return (color: Finish, x: number, y: number, z: number, w: number, h: number, d: number) =>
    part(g, geo, color, x, y, z, w, h, d)
}
function flowerpot(g: T.Group, x: number, y: number, z: number, scale: number, flowers = false) {
  const pot = new T.Group()
  pot.position.set(x, y, z)
  pot.scale.setScalar(scale)
  g.add(pot)
  const oval = build(pot, sphere),
    ring = build(pot, cylinder)
  part(pot, cone, flowers ? blue : '#d3613e', 0, 0.3, 0, 0.68, 0.59, 0.68).rotation.z = Math.PI
  ring(flowers ? jade : honey, 0, 0.544, 0, 0.745, 0.128, 0.745)
  ring(walnut, 0, 0.61, 0, 0.64, 0.05, 0.64)
  for (let i = 0; i < 19; i++) {
    const a = i * 2.4,
      b = 0.54 + 0.83 * (i / 19),
      r = 0.33 * Math.sin(b)
    const xx = r * Math.cos(a),
      zz = r * Math.sin(a),
      yy = 0.63 + 0.51 * Math.cos(b)
    const leaf = oval(['#285c4c', '#65954b', '#97ad46'][i % 3], xx, yy, zz, 0.25, 0.94, 0.084)
    leaf.rotation.set(0, -a, -b, 'YXZ')
    if (flowers && i % 2) {
      for (let j = 0; j < 5; j++)
        oval(
          i % 3 ? '#fff4ca' : '#ff8172',
          xx * 1.5 + 0.091 * Math.sin(j * 1.257),
          yy + 0.24 + 0.09 * Math.cos(j * 1.257),
          zz * 1.6,
          0.144,
          0.17,
          0.098,
        )
      oval(brass, xx * 1.5, yy + 0.24, zz * 1.6 + 0.06, 0.12, 0.123, 0.1)
    }
  }
}
function books(g: T.Group, x: number, y: number, z: number, count: number) {
  const box = build(g)
  for (let i = 0; i < count; i++) {
    const h = 0.32 + 0.18 * Math.abs(Math.sin(i * 33 + y))
    box([berry, blue, honey, jade, '#85435e', linen][i % 6], x + i * 0.155, y + h / 2, z, 0.148, h, 0.36)
    box(brass, x + i * 0.155, y + 0.09, z + 0.183, 0.129, 0.028, 0.016)
  }
}
function furniture(item: Item) {
  const g = new T.Group()
  const box = build(g),
    oval = build(g, sphere),
    ring = build(g, cylinder)
  const { w, d } = catalogue[item]
  part(g, block, shadow, 0, 0.049, 0, w * 1.55, 0.002, d * 1.63)
  for (const s of [-1, 1])
    for (const t of [-1, 1]) {
      if (!['Fern', 'Lamp', 'Flowers', 'Gramophone'].includes(item))
        box(walnut, s * w * 0.38, 0.16, t * d * 0.34, 0.117, 0.326, 0.117)
    }
  switch (item) {
    case 'Sofa':
    case 'Chair': {
      const sofa = item === 'Sofa',
        cloth = sofa ? jade : '#dd8534'
      box(cloth, 0, 0.344, 0, w - 0.1, 0.315, 1.34)
      box(cloth, 0, 0.852, -0.484, w - 0.13, 1.26, 0.435).rotation.x = -0.08
      box(sofa ? '#75b79b' : '#ffbc68', 0, 0.586, 0.096, w - 0.45, 0.256, 1.1)
      for (const s of [-1, 1]) {
        box(cloth, s * (w / 2 - 0.171), 0.718, 0, 0.322, 0.64, 1.42)
        if (sofa) {
          const cushion = box(s > 0 ? honey : linen, s * 0.907, 1, -0.081, 0.65, 0.649, 0.244)
          cushion.rotation.set(-0.25, s * -0.31, s * -0.23)
          oval(s > 0 ? berry : oak, s * 0.907, 1, 0.054, 0.092, 0.086, 0.054)
        }
      }
      break
    }
    case 'Wardrobe':
      box(walnut, 0, 1.38, 0, 1.86, 2.52, 0.879)
      box(oak, 0, 2.679, 0, 2, 0.176, 1)
      box(honey, 0, 2.55, 0, 1.94, 0.071, 0.935)
      for (const s of [-1, 1]) {
        box(oak, s * 0.443, 1.42, 0.437, 0.843, 2.076, 0.112)
        box('#934e35', s * 0.443, 1.484, 0.499, 0.671, 1.65, 0.038)
        box('#b66c42', s * 0.443, 1.484, 0.524, 0.593, 1.541, 0.034)
        oval(brass, s * 0.133, 1.173, 0.57, 0.128, 0.131, 0.109)
      }
      break
    case 'Bookshelf':
      box(walnut, 0, 1.09, -0.32, 1.92, 2, 0.08)
      for (const s of [-1, 1]) box(oak, s * 0.916, 1.18, 0, 0.1, 2.061, 0.78)
      for (let j = 0; j < 4; j++) {
        box(oak, 0, 0.244 + j * 0.641, 0, 1.93, 0.111, 0.814)
        if (j < 3) books(g, -0.73, 0.302 + j * 0.641, 0.01, 10 - j * 2)
      }
      flowerpot(g, 0.468, 2.22, 0, 0.6)
      break
    case 'Lamp':
      ring(walnut, 0, 0.097, 0, 0.69, 0.14, 0.69)
      ring(brass, 0, 1, 0, 0.087, 1.87, 0.087)
      part(g, cone, '#ffce77', 0, 1.84, 0, 0.98, 0.672, 0.98).name = 'shade'
      for (const s of [-1, 1]) ring(oak, 0, 1.84 + s * 0.318, 0, s > 0 ? 0.656 : 1, 0.051, s > 0 ? 0.656 : 1)
      oval(brass, 0, 2.237, 0, 0.137, 0.172, 0.137)
      break
    case 'Tea':
      ring(oak, 0, 0.551, 0, 1.485, 0.152, 1.485)
      ring(linen, 0.36, 0.651, 0.17, 0.328, 0.052, 0.328)
      ring(blue, 0.36, 0.75, 0.17, 0.237, 0.2, 0.237)
      ring(walnut, 0.36, 0.852, 0.17, 0.2, 0.009, 0.2)
      flowerpot(g, -0.247, 0.638, -0.053, 0.468, true)
      break
    case 'Bed':
      box(walnut, 0, 0.296, 0, 1.937, 0.29, 2.937)
      box(oak, 0, 0.76, -1.394, 1.991, 1.4, 0.165)
      box(linen, 0, 0.604, 0, 1.901, 0.471, 2.77)
      box(berry, 0, 0.684, 0.459, 1.958, 0.517, 1.986)
      box('#ef8964', 0, 0.844, -0.369, 1.969, 0.281, 0.335)
      for (const s of [-1, 1]) box('#fff7dd', s * 0.46, 0.938, -0.92, 0.84, 0.28, 0.718)
      break
    case 'Fern':
    case 'Flowers':
      flowerpot(g, 0, 0, 0, 0.945, item === 'Flowers')
      break
    case 'Gramophone':
      box(walnut, 0, 0.43, 0, 0.87, 0.82, 0.82)
      box(oak, 0, 0.824, 0, 0.947, 0.105, 0.93)
      ring('#412332', 0, 0.91, 0, 0.692, 0.081, 0.692).name = 'disc'
      ring(brass, 0, 0.961, 0, 0.189, 0.05, 0.189)
      ring(brass, -0.29, 1.141, -0.204, 0.089, 0.671, 0.089)
      part(g, bell, gilt, -0.067, 1.54, 0.02, 0.99, 1, 0.99).rotation.set(0.81, 0, -0.62)
      break
  }
  g.name = item
  return g
}

function cottageRoom() {
  const g = new T.Group()
  const box = build(g, block),
    soft = build(g),
    oval = build(g, sphere)
  box(walnut, 0, -0.366, 0, 10.6, 0.62, 8.51)
  box(honey, 0, -0.157, 0, 10.68, 0.076, 8.58)
  box(wood, 0, -0.054, 0, 10.29, 0.107, 8.21)
  const back = box(paper, 0, 2.12, -4.127, 10.52, 4.37, 0.26)
  const left = box(paper, -5.197, 2.12, 0, 0.254, 4.37, 8.35)
  for (const [y, h, colour] of [
    [0.54, 1.08, blue],
    [0.13, 0.22, walnut],
    [1.06, 0.085, honey],
    [4.285, 0.19, walnut],
    [4.083, 0.137, honey],
  ] as const) {
    box(colour, 0, y, -3.968, 10.44, h, 0.152)
    box(colour, -5.021, y, 0, 0.146, h, 8.313)
  }
  for (let i = -10; i < 10; i++) {
    box('#376f6b', i * 0.5 + 0.233, 0.604, -3.873, 0.432, 0.714, 0.032)
    if (i >= -8 && i < 8) box('#376f6b', -4.944, 0.604, i * 0.5 + 0.233, 0.032, 0.714, 0.435)
  }
  for (const x of [-5.102, 5.102]) box(oak, x, 2.107, -3.952, 0.237, 4.419, 0.304)
  box(oak, -5.069, 2.107, 4.106, 0.331, 4.419, 0.28)
  // The window sills and tied curtains stand proud of the wall.
  for (const x of [-1, 3.304]) {
    const width = x < 0 ? 3.247 : 2.174
    box(walnut, x, 2.56, -3.844, width + 0.22, 2.532, 0.176)
    box(landscape, x, 2.56, -3.718, width, 2.29, 0.083)
    for (const f of [-0.5, 0, 0.5]) box(linen, x + width * f, 2.56, -3.648, 0.079, 2.371, 0.093)
    box(linen, x, 2.81, -3.644, width, 0.082, 0.105)
    box(honey, x, 1.315, -3.707, width + 0.461, 0.147, 0.48)
    soft(walnut, x, 3.905, -3.603, width + 0.74, 0.111, 0.117)
    for (const s of [-1, 1]) {
      const edge = x + s * width * 0.503
      for (let i = 0; i < 4; i++) {
        const p = edge + s * (i - 1.5) * 0.114
        const col = i % 2 ? '#c6553d' : '#dd7555'
        soft(col, p, 3.034, -3.498 + (i % 2) * 0.095, 0.164, 1.8, 0.26).rotation.z = s * (0.207 - 0.065 * i)
        soft(col, p + s * 0.058, 1.84, -3.463 + (i % 2) * 0.065, 0.178, 0.69, 0.239).rotation.z = -s * 0.114
      }
      soft(brass, edge + s * 0.037, 2.18, -3.455, 0.571, 0.111, 0.269)
    }
  }
  // A bank of little framed travel prints on the side wall.
  for (let i = 0; i < 3; i++) {
    const z = i * 1.873 - 1.276,
      y = 2.727 - (i % 2) * 0.442
    box(walnut, -4.963, y, z, 0.148, 1.736, 1.475)
    box(linen, -4.868, y, z, 0.073, 1.558, 1.298)
    box([jade, blue, berry][i], -4.815, y, z, 0.038, 1.356, 1.115)
    oval(brass, -4.782, y + 0.185, z - 0.134, 0.038, 0.567, 0.567)
    for (let j = 0; j < 4; j++)
      oval(
        j % 2 ? blue : '#81b69b',
        -4.758 + j * 0.009,
        y - 0.364,
        z - 0.351 + j * 0.238,
        0.021,
        0.539,
        0.406,
      )
  }
  const mat = part(g, cylinder, rug, 0, 0.013, 0.014, 5.716, 0.024, 4.096)
  mat.castShadow = false
  for (let j = 0; j < 3; j++) {
    const shade = box(shadow, -2.5 + j * 2.538, 0.032, -3.437, 7, 0.001, 3.57)
    shade.receiveShadow = false
  }
  for (const x of [-2, 1.95]) flowerpot(g, x, 1.394, -3.515, 0.376, true)
  return { g, back, left, mat }
}

export class Room {
  scene = new T.Scene()
  camera = new T.OrthographicCamera(-7, 7, 5, -5, 0.1, 80)
  actor = avatar()
  private shell = cottageRoom()
  private objects = new Map(items.map((i) => [i, furniture(i)]))
  private ray = new T.Raycaster()
  private grid = new T.GridHelper(10, 20, 0xfffce5, 0xfffce5)
  private cursor = new T.Mesh(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({ transparent: true, opacity: 0.58, depthWrite: false }),
  )
  private lamp = new T.PointLight(0xffa34d, 10, 6, 1.7)
  private lit = new T.MeshBasicMaterial({ color: '#ffe491' })
  private unlit = new T.MeshLambertMaterial({ color: '#b48463' })
  private floor = new T.Plane(new T.Vector3(0, 1, 0), 0)
  private light = new T.DirectionalLight(0xffdfaa, 2.64)
  constructor() {
    this.light.position.set(6, 8, 3)
    this.light.castShadow = true
    Object.assign(this.light.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 0.1, far: 30 })
    this.light.shadow.mapSize.set(1024, 1024)
    this.light.shadow.normalBias = 0.018
    this.light.shadow.bias = -0.0003
    this.lamp.position.set(0, 1.381, 0.192)
    this.objects.get('Lamp')!.add(this.lamp)
    this.grid.position.y = 0.059
    this.grid.scale.z = 0.8
    this.grid.material.transparent = true
    this.grid.material.opacity = 0.35
    this.cursor.rotation.x = -Math.PI / 2
    const fill = new T.HemisphereLight(0xfff6f2, 0xffcecc, 1.68)
    this.scene.add(
      this.shell.g,
      this.light,
      fill,
      this.actor.body,
      this.grid,
      this.cursor,
      ...this.objects.values(),
    )
    this.scene.background = texture(512, (c) => {
      const grad = c.createRadialGradient(241, 218, 0, 251, 216, 336)
      grad.addColorStop(0, '#f6c58c')
      grad.addColorStop(0.58, '#658180')
      grad.addColorStop(1, '#253e4d')
      c.fillStyle = grad
      c.fillRect(0, 0, 512, 512)
      const rand = dice(55)
      for (let i = 0; i < 410; i++) {
        c.fillStyle = i % 2 ? '#ffd89555' : '#fff6c81c'
        c.beginPath()
        c.arc(rand() * 512, rand() * 512, rand() ** 5 * 3 + 0.27, 0, 7)
        c.fill()
      }
    })
    this.reset()
  }
  thumbnailModel(item: Item) {
    return this.objects.get(item)!
  }
  reset() {
    this.actor.body.position.set(0, 0, 2.44)
    this.actor.body.rotation.y = 0.13
  }
  show(visitor: string | undefined, editing: boolean, selection?: Item, preview?: Placeable) {
    const seed = visitor ? [...visitor].reduce((sum, c) => sum + c.charCodeAt(0), 0) : 0
    const layout: Layout = visitor
      ? {
          ...starter,
          Wardrobe: undefined,
          Bookshelf: starter.Wardrobe,
          Sofa: { x: seed % 2 ? -1 : 0, z: -2.5, turn: 0 },
          Tea: { x: -0.25, z: -0.39, turn: 0 },
          Lamp: { x: 2.16, z: -3, turn: 0 },
          ...(seed % 2 ? { Bed: { x: 3.75, z: -2, turn: 0 } } : { Chair: { x: -3, z: 0.5, turn: 1 } }),
          Flowers: { x: -4, z: 2.5, turn: 0 },
        }
      : life.layout
    this.grid.visible = editing
    this.cursor.visible = !!selection && !!preview
    this.actor.body.visible = !visitor && !editing
    const colour = visitor ? ['#d1eaae', '#fac1ab', '#c2ebf6'][seed % 3] : '#fff1e2'
    ;(this.shell.back.material as T.MeshLambertMaterial).color.set(colour)
    ;(this.shell.mat.material as T.MeshLambertMaterial).color.set(visitor ? '#ffc7ac' : 'white')
    for (const [item, object] of this.objects) {
      const p = item === selection ? preview : layout[item]
      object.visible = !!p
      if (!p) continue
      object.position.set(p.x, item === selection ? 0.119 : 0, p.z)
      object.rotation.y = (p.turn * Math.PI) / 2
      if (item === selection) {
        const half = extent(item, p.turn)
        this.cursor.position.set(p.x, 0.081, p.z)
        this.cursor.scale.set(half.x * 2 + 0.15, half.z * 2 + 0.15, 1)
        this.cursor.material.color.set(fits(layout, item, p) ? '#50ffbc' : '#ff4545')
      }
    }
    const on = !!visitor || life.lit
    this.lamp.visible = on
    ;(this.objects.get('Lamp')!.getObjectByName('shade') as T.Mesh).material = on ? this.lit : this.unlit
  }
  render(renderer: T.WebGLRenderer, width: number, height: number, portrait: boolean) {
    const cam = this.camera
    const aspect = width / height
    const h = portrait ? Math.max(3.25, 2.5 / aspect) : Math.max(11.85, 14 / aspect)
    const top = h / 2
    Object.assign(cam, { left: -top * aspect, right: top * aspect, top, bottom: -top })
    if (portrait) {
      cam.position.set(0, 2.53, 14)
      cam.lookAt(0, 1.12, 1.18)
    } else {
      cam.position.set(6, 13.8, 19)
      cam.lookAt(0, 1.23, 0)
    }
    cam.setViewOffset(width, height, 0, 0, innerWidth, innerHeight)
    const blockers: T.Group[] = []
    if (portrait)
      for (const object of this.objects.values()) {
        if (object.visible && object.position.z > -0.46) {
          object.visible = false
          blockers.push(object)
        }
      }
    renderer.render(this.scene, cam)
    for (const object of blockers) object.visible = true
  }
  pick(x: number, y: number, place = false) {
    this.ray.setFromCamera(new T.Vector2((2 * x) / innerWidth - 1, 1 - (2 * y) / innerHeight), this.camera)
    if (!place) {
      const hit = this.ray
        .intersectObjects(
          [...this.objects.values()].filter((g) => g.visible),
          true,
        )
        .find((h) => (h.object as T.Mesh).material !== shadow)
      if (hit) {
        let target = hit.object
        while (target.parent && target.parent !== this.scene) target = target.parent
        return target.name as Item
      }
    }
    const p = this.ray.ray.intersectPlane(this.floor, new T.Vector3())
    if (p) return { x: Math.round(p.x * 2) / 2, z: Math.round(p.z * 2) / 2 }
  }
  move(v: T.Vector2) {
    const pos = this.actor.body.position
    v.rotateAround(new T.Vector2(), -Math.atan2(6, 19))
    for (const key of ['x', 'z'] as const) {
      const d = key === 'x' ? v.x : v.y
      pos[key] += d
      if (
        Math.abs(pos.x) > 4.6 ||
        Math.abs(pos.z) > 3.51 ||
        items.some((item) => {
          const p = life.layout[item]
          if (!p) return false
          const size = extent(item, p.turn)
          return Math.abs(p.x - pos.x) < size.x + 0.19 && Math.abs(p.z - pos.z) < size.z + 0.19
        })
      )
        pos[key] -= d
    }
    this.actor.body.rotation.y = Math.atan2(v.x, v.y)
  }
}
