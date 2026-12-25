import { treeLine } from './alpine'
import { painted } from './pigment'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { finishes as colours, storey } from './plot'
import { turret } from './architecture'
import { life } from './life'
import { blossom, fireflies, foliage, spray } from './garden'
import { dice, texture } from './art'
import { nearest, type Earth, type House } from './earth'

const cream = '#fff4d9',
  wood = '#925f45'
const roofs = ['#a65443', '#46666e', '#597183', '#ba684d', '#854e4a', '#53675c']
const walls = ['#e5cfb2', '#f5ebd9', '#e3e1cf', '#e7bda9', '#aed0c4', '#d0d9e4']
const leaves = ['#508149', '#789033', '#90a943', '#297255', '#437345', '#9aaa3b']
const bloom = ['#fff8eb', '#ff849d', '#b2baff', '#ffbf34', '#fc596d', '#b493ff']
const choose = (list: string[], r: number) => list[Math.floor(r * list.length)]
const triangle = new T.Shape()
triangle.moveTo(-0.5, -0.5)
triangle.lineTo(0.5, -0.5)
triangle.lineTo(0, 0.5)
triangle.closePath()
const arch = new T.Shape()
arch.moveTo(-0.5, -0.5)
arch.lineTo(0.5, -0.5)
arch.lineTo(0.5, 0.14)
arch.bezierCurveTo(0.5, 0.62, -0.5, 0.62, -0.5, 0.14)
arch.closePath()
const geo = {
  round: new T.CylinderGeometry(0.5, 0.5, 1, 24),
  spire: new T.LatheGeometry(
    [
      [0.001, 0.51],
      [0.12, 0.12],
      [0.28, -0.21],
      [0.429, -0.42],
      [0.5, -0.484],
      [0.5, -0.5],
      [0, -0.5],
    ]
      .reverse()
      .map(([x, y]) => new T.Vector2(x, y)),
    24,
  ),
  litWindow: new T.ExtrudeGeometry(arch, { depth: 1, bevelEnabled: false, curveSegments: 9 }).translate(
    0,
    0,
    -0.5,
  ),
  arch: new T.ExtrudeGeometry(arch, { depth: 1, bevelEnabled: false, curveSegments: 9 }).translate(
    0,
    0,
    -0.5,
  ),
  box: new T.BoxGeometry(),
  rounded: new RoundedBoxGeometry(1, 1, 1, 2, 0.21),
  stone: new RoundedBoxGeometry(1, 1, 1, 1, 0.108),
  crown: spray(),
  blades: spray(true),
  glass: new T.BoxGeometry(),
  boards: new T.BoxGeometry(),
  cafe: new T.BoxGeometry(),
  market: new T.BoxGeometry(),
  books: new T.BoxGeometry(),
  leaf: foliage(),
  flower: blossom(),
  ball: new T.IcosahedronGeometry(0.5, 0),
  trunk: new T.CylinderGeometry(0.36, 0.5, 1, 9),
  gable: new T.ExtrudeGeometry(triangle, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5),
  tile: new T.BoxGeometry(),
  tip: new T.ConeGeometry(0.5, 1, 6),
}
const basic = painted(new T.MeshLambertMaterial())
function shopSign(label: string, colour: string) {
  return new T.MeshLambertMaterial({
    map: texture(256, (c) => {
      c.fillStyle = colour
      c.fillRect(0, 0, 256, 256)
      c.strokeStyle = cream
      c.lineWidth = 2
      c.strokeRect(5, 13, 246, 230)
      c.scale(1, 4)
      c.fillStyle = cream
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.font = 'bold 38px Georgia,serif'
      c.fillText(label, 128, 34)
    }),
  })
}
export const glow = new T.MeshLambertMaterial({
  emissive: 0xffab49,
  emissiveIntensity: 0,
  map: texture(256, (c) => {
    const r = dice(566)
    const sky = c.createLinearGradient(0, 0, 12, 256)
    sky.addColorStop(0, '#69728b')
    sky.addColorStop(0.16, '#acbfd6')
    sky.addColorStop(0.5, '#f0f5f8')
    sky.addColorStop(1, '#8493a0')
    c.fillStyle = sky
    c.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 300; i++) {
      const x = r() * 256,
        y = 175 + 90 * r() - 62 * Math.cos(x / 47)
      c.fillStyle = i % 2 ? '#29334544' : '#405e584d'
      c.beginPath()
      c.ellipse(x, y, r() * 21, 2 + r() * 7, r() - 0.75, 0, 7)
      c.fill()
    }
    c.fillStyle = '#fffbea46'
    for (const x of [75, 101, 226]) {
      c.beginPath()
      c.moveTo(x, 0)
      c.lineTo(x + 17, 0)
      c.lineTo(x - 107, 256)
      c.lineTo(x - 132, 256)
      c.fill()
    }
  }),
})
const finishes: Partial<Record<keyof typeof geo, T.Material>> = {
  glass: glow,
  litWindow: new T.MeshLambertMaterial({ emissive: 0xff9c34, emissiveIntensity: 0.16 }),
  trunk: new T.MeshLambertMaterial({
    map: texture(128, (c) => {
      c.fillStyle = '#edd6c9'
      c.fillRect(0, 0, 128, 128)
      const r = dice(2366)
      for (let i = 0; i < 270; i++) {
        c.fillStyle = i % 3 ? '#47323341' : '#fff0d166'
        c.beginPath()
        c.ellipse(r() * 128, r() * 128, 1 + r() * 1.7, 4 + r() * 22, r() * 0.16 - 0.08, 0, 7)
        c.fill()
      }
    }),
  }),
  stone: new T.MeshLambertMaterial({
    map: texture(128, (c) => {
      c.fillStyle = '#ddd2c3'
      c.fillRect(0, 0, 128, 128)
      const r = dice(646)
      for (let i = 0; i < 880; i++) {
        c.fillStyle = i % 3 ? '#65594f1e' : '#fffbcb51'
        c.beginPath()
        c.ellipse(r() * 128, r() * 128, 1 + r() * 8, 1 + r() * 3, r() - 0.48, 0, 7)
        c.fill()
      }
    }),
  }),
  crown: new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
  blades: new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
  flower: new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
  cafe: shopSign('CAFÉ', '#145c61'),
  market: shopSign('MARKET', '#ae5340'),
  books: shopSign('BOOKS', '#345079'),
  boards: new T.MeshLambertMaterial({
    map: texture(512, (c) => {
      const grad = c.createLinearGradient(0, 0, 0, 512)
      grad.addColorStop(0, '#c4c0ba')
      grad.addColorStop(0.12, '#fff')
      grad.addColorStop(0.68, '#f6f6f6')
      grad.addColorStop(1, '#998e81')
      c.fillStyle = grad
      c.fillRect(0, 0, 512, 512)
      for (let i = 0; i < 512; i += 16) {
        c.fillStyle = '#54484622'
        c.fillRect(0, i, 512, 1.75)
        c.fillStyle = '#ffffff55'
        c.fillRect(0, i + 2, 512, 2)
      }
    }),
  }),
  leaf: new T.MeshLambertMaterial({
    vertexColors: true,
    map: texture(128, (c) => {
      const rand = dice(401)
      c.fillStyle = '#f3f6ec'
      c.fillRect(0, 0, 128, 128)
      for (let j = 0; j < 860; j++) {
        c.fillStyle = rand() > 0.5 ? '#fffff8a6' : '#1c523d3a'
        c.beginPath()
        c.ellipse(rand() * 128, rand() * 128, 2 + rand() * 2, 2 + rand() * 5, rand() * 6, 0, Math.PI * 2)
        c.fill()
      }
    }),
  }),
}
for (const mat of Object.values(finishes)) if (mat instanceof T.MeshLambertMaterial) painted(mat)
const shingles = painted(
  new T.MeshLambertMaterial({
    map: texture(512, (c) => {
      const r = dice(121)
      c.fillStyle = '#807376'
      c.fillRect(0, 0, 512, 512)
      for (let i = 0; i < 18; i++)
        for (let j = -1; j < 26; j++) {
          const x = (i * 512) / 18,
            y = j * 20 + (i % 2) * 10
          c.fillStyle = ['#ebddd0', '#e0cec1', '#fff5e5', '#e9d7c9'][Math.floor(r() * 4)]
          c.fillRect(x + 2, y, 27, 19)
          c.fillStyle = '#fffbecce'
          c.fillRect(x + 4, y, 3, 19)
          c.fillStyle = '#57484e66'
          c.fillRect(x + 24, y, 4, 19)
          for (let k = 0; k < 9; k++) {
            c.fillStyle = k % 2 ? '#fff9ed66' : '#66494526'
            c.fillRect(x + r() * 17, y + r() * 19, 9, 1.4)
          }
        }
    }),
  }),
)

function hash(key: string) {
  let n = 17
  for (const c of key) n = (Math.imul(n, 31) + c.charCodeAt(0)) | 0
  return Math.imul(n ^ (n >>> 16), 0x45d9f3b)
}

// All the painted details share a handful of draw calls. Each instance
// remembers its owner so a house can be cleaned in one action.
type Shape = keyof typeof geo
type Part = { matrix: T.Matrix4; color: T.Color; owner: string; role?: keyof typeof life.colours }
type Canopy = {
  center: T.Vector3
  radius: number
  hidden: boolean
  parts: { mesh: T.InstancedMesh; index: number; matrix: T.Matrix4 }[]
}
const stowed = new T.Matrix4().makeTranslation(0, -10000, 0)

export class Batch {
  trees = new Map<string, Canopy>()
  // Move a whole tree out of view if the camera is inside its crown, or
  // if the crown is between the camera and the player. Keep its original
  // transform so the same tree comes back as the camera clears it.
  clearSight(camera: T.Vector3, focus: T.Vector3, hiddenTrees: Set<string>) {
    let changed = false
    const sight = new T.Line3(camera, focus),
      point = new T.Vector3()
    for (const [owner, tree] of this.trees) {
      sight.closestPointToPoint(tree.center, true, point)
      const hidden =
        point.distanceTo(tree.center) < tree.radius || camera.distanceTo(tree.center) < tree.radius + 1.52
      if (hidden === tree.hidden) continue
      changed = true
      if (hidden) hiddenTrees.add(owner)
      else hiddenTrees.delete(owner)
      tree.hidden = hidden
      for (const { mesh, index, matrix } of tree.parts) {
        mesh.setMatrixAt(index, hidden ? stowed : matrix)
        mesh.instanceMatrix.needsUpdate = true
      }
    }
    return changed
  }
  parts = new Map<Shape, Part[]>()
  origin = new T.Matrix4()
  owner = ''
  start(id: string, x: number, y: number, z: number, angle = 0) {
    this.owner = id
    this.origin.makeRotationY(angle).setPosition(x, y, z)
  }
  add(
    type: Shape,
    color: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    roll = 0,
    yaw = 0,
  ) {
    if (!this.parts.has(type)) this.parts.set(type, [])
    const matrix = new T.Matrix4().makeRotationFromEuler(new T.Euler(0, yaw, roll, 'YXZ'))
    matrix
      .scale(new T.Vector3(w, h, d))
      .setPosition(x, y, z)
      .premultiply(this.origin)
    const role =
      this.owner === life.homeId && Object.hasOwn(life.colours, color)
        ? (color as keyof typeof life.colours)
        : undefined
    this.parts
      .get(type)!
      .push({ matrix, color: new T.Color(role ? life.colours[role] : color), owner: this.owner, role })
  }
  meshes() {
    return Array.from(this.parts, ([kind, list]) => {
      const mesh = new T.InstancedMesh(
        geo[kind],
        kind === 'tile' ? shingles : (finishes[kind] ?? basic),
        list.length,
      )
      mesh.userData.owners = list.map((p) => p.owner)
      mesh.userData.colours = list.flatMap((p, i) => (p.role ? [[i, p.role]] : []))
      mesh.name = kind
      // Leaf cores already cast the tree silhouette. Keep fine ribbons
      // in the colour pass without sending each blade through the sun pass.
      mesh.receiveShadow = true
      mesh.castShadow = kind !== 'crown' && kind !== 'blades' && kind !== 'flower'
      list.forEach((part, i) => {
        this.trees.get(part.owner)?.parts.push({ mesh, index: i, matrix: part.matrix })
        mesh.setMatrixAt(i, part.matrix)
        mesh.setColorAt(i, part.color)
      })
      return mesh
    })
  }
}

// A wing drawn in a narrow gap borrows the neighbouring eaves and
// nearest compatible roof finish. Use the same seed as the cottage.
export function wingStyle(house: House) {
  const rand = dice(hash(house.id))
  const colour = new T.Color(house.id === life.homeId ? life.colours.Roof : choose(roofs, rand()))
  if (house.id === life.homeId) rand()
  rand() // wall colour
  let match = 0,
    distance = Infinity
  colours.forEach((s, i) => {
    const c = new T.Color(s.roof)
    const d = (colour.r - c.r) ** 2 + (colour.g - c.g) ** 2 + (colour.b - c.b) ** 2
    if (d < distance) {
      distance = d
      match = i
    }
  })
  const extra = house.extra ?? 0
  const two = house.width >= 5 && house.depth >= 5 && (house.height - extra * storey > 6 || rand() > 0.72)
  return { style: house.style ?? match, height: Math.min(8, (two ? 2 : 1) + extra) }
}

function cottage(batch: Batch, world: Earth, house: House, distance: number) {
  const rand = dice(hash(house.id))
  const { angle, width: w, depth: d, center: p } = house
  const small = w < 5 || d < 5
  const mine = house.id === life.homeId
  const defaultRoof = choose(roofs, rand()),
    defaultWall = choose(walls, rand())
  const roof = house.style !== undefined ? colours[house.style].roof : mine ? 'Roof' : defaultRoof,
    wall = mine ? 'Walls' : defaultWall
  const front = d / 2
  const px = p.x + Math.sin(angle) * front,
    pz = p.y + Math.cos(angle) * front
  const base = world.ground(px, pz) ?? 0
  const extra = house.extra ?? 0
  const two = !small && (house.height - extra * storey > 6 || rand() > 0.72)
  const h = (small ? 2.55 : two ? 6.4 : 3.65) + extra * storey
  const rise = Math.min(3.25, w * (0.22 + 0.1 * rand()))
  const pitch = Math.atan2(rise, w / 2)
  const slope = Math.hypot(w / 2, rise) + 0.57
  house.ridge = { y: base + h + rise + 0.16, slope: Math.tan(pitch) }
  if (house.turret !== undefined) {
    const floors = (two ? 2 : 1) + extra + 2
    const x = Math.max(0, w / 2 - 0.79),
      z = Math.max(0, front - 0.81)
    batch.start(
      house.id,
      p.x + x * Math.cos(angle) + z * Math.sin(angle),
      base,
      p.y + z * Math.cos(angle) - x * Math.sin(angle),
      angle,
    )
    turret(batch, floors, house.turret, hash(house.id))
    for (let j = 0; j < floors; j++) {
      for (const side of [0, 1]) {
        const yaw = (side * Math.PI) / 2
        batch.add('arch', cream, side * 1.75, j * storey + 1.62, (1 - side) * 1.75, 0.98, 1.55, 0.15, 0, yaw)
        batch.add(
          'glass',
          '#477889',
          side * 1.833,
          j * storey + 1.62,
          (1 - side) * 1.833,
          0.75,
          1.32,
          0.086,
          0,
          yaw,
        )
        batch.add('box', cream, side * 1.89, j * storey + 1.62, (1 - side) * 1.89, 0.07, 1.32, 0.062, 0, yaw)
      }
    }
  }
  batch.start(house.id, p.x, base, p.y, angle)
  const add = batch.add.bind(batch)
  add('boards', wall, 0, (h - 2) / 2, 0, w, h + 2, d)
  add('gable', wall, 0, h + rise / 2, 0, w, rise, d)
  for (const side of [-1, 1]) {
    const x = (side * Math.cos(pitch) * slope) / 2,
      y = h + rise - (Math.sin(pitch) * slope) / 2
    add('tile', roof, x, y, 0, slope + 0.12, 0.3, d + 0.85, -side * pitch)
    add('box', cream, x, y - 0.075, front + 0.45, slope + 0.2, 0.26, 0.12, -side * pitch)
    if (distance < 50 && !small) {
      // Recess the gable behind a painted bargeboard, with a narrow lip
      // along the top and exposed rafter ends below the overhang.
      add('box', '#95644e', x, y - 0.173, front + 0.33, slope + 0.08, 0.165, 0.18, -side * pitch)
      add('box', roof, x, y + 0.092, front + 0.462, slope + 0.14, 0.079, 0.178, -side * pitch)
      for (let j = 1; j <= 5; j++) {
        const k = j / 5.6
        add(
          'box',
          cream,
          x * 2 * k,
          h + rise - k * slope * Math.sin(pitch) - 0.196,
          front + 0.21,
          0.143,
          0.244,
          0.405,
          -side * pitch,
        )
      }
      add('box', '#72534b', side * (w / 2 + 0.421), h - 0.315, 0, 0.174, 0.154, d + 0.73)
      add('trunk', '#866453', side * (w / 2 + 0.089), h * 0.45, front - 0.19, 0.116, h, 0.124)
    }
  }
  add('box', roof, 0, h + rise, 0, 0.31, 0.32, d + 1.03)
  if (distance > 80) {
    if (!small)
      for (const side of [-1, 1]) {
        add('glass', '#627f8e', side * w * 0.27, 1.94, front + 0.02, 1.35, 1.62, 0.08)
        add('glass', '#627f8e', side * w * 0.27, 1.94, -front - 0.02, 1.35, 1.62, 0.08)
      }
    return
  }
  add('box', cream, 0, h, 0, w + 0.16, 0.2, d + 0.19)
  add('box', '#bf9776', 0, -0.35, 0, w + 0.12, 1.2, d + 0.12)
  if (!small) {
    add('box', '#c47656', w * 0.28, h + rise * 0.72, -0.8, 0.78, 2.15, 0.85)
    add('box', cream, w * 0.28, h + rise * 0.72 + 1, -0.8, 0.97, 0.24, 1.04)
    add('box', cream, 0, h + rise * 0.41, front + 0.05, 1.14, 1.14, 0.1)
    const attic = h + rise * 0.41
    add('glass', '#5b91a5', 0, attic, front + 0.118, 0.89, 0.89, 0.1)
    if (distance < 51) {
      for (const side of [-1, 1]) {
        const flue = w * 0.28 + side * 0.2,
          top = h + rise * 0.72
        add('trunk', '#a55c45', flue, top + 1.31, -0.8, 0.296, 0.413, 0.304)
        add('trunk', '#b77558', flue, top + 1.53, -0.8, 0.375, 0.103, 0.38)
        add('trunk', '#502b26', flue, top + 1.584, -0.8, 0.239, 0.013, 0.239)
        add('box', cream, side * 0.745, attic, front + 0.1, 0.21, 1.07, 0.115)
      }
      add('box', cream, 0, attic - 0.549, front + 0.177, 1.855, 0.095, 0.34)
      add('box', cream, 0, attic + 0.54, front + 0.124, 1.832, 0.094, 0.219)
      add('box', cream, 0, attic + 0.036, front + 0.186, 0.91, 0.064, 0.06)
    }
    add('box', cream, 0, h + rise * 0.41, front + 0.19, 0.07, 0.9, 0.05)
  }
  const accent = choose(['#629591', '#679d9c', '#bf6155', '#477e96', '#bd7251'], rand())
  const windowAt = (x: number, y: number, z: number, yaw: number) => {
    const pane = (col: string, dx: number, dy: number, dz: number, w: number, h: number, d: number) =>
      add(
        col === '#4e7886' || col === '#86bacc' ? 'glass' : 'box',
        col,
        x + Math.cos(yaw) * dx + Math.sin(yaw) * dz,
        y + dy,
        z + Math.cos(yaw) * dz - Math.sin(yaw) * dx,
        w,
        h,
        d,
        0,
        yaw,
      )
    pane(cream, 0, 0, 0, 1.66, 1.85, 0.18)
    pane('#4e7886', 0, 0, 0.1, 1.4, 1.6, 0.07)
    if (distance > 51 || yaw === Math.PI) return
    pane('#86bacc', 0, 0.38, 0.14, 1.37, 0.75, 0.03)
    pane(cream, 0, 0.02, 0.16, 0.085, 1.62, 0.05)
    pane(cream, 0, 0, 0.16, 1.38, 0.08, 0.05)
    pane(cream, 0, -0.88, 0.19, 1.92, 0.14, 0.45)
    if (!yaw && !small) {
      pane(cream, 0, 0.983, 0.1, 1.888, 0.13, 0.31)
      for (const s of [-1, 1]) {
        pane(accent, s * 1.02, 0, 0.02, 0.34, 1.75, 0.13)
        if (distance < 34)
          for (let i = -4; i <= 4; i++) pane(accent, s * 1.02, i * 0.177, 0.102, 0.285, 0.131, 0.062)
      }
      pane(wood, 0, -1.05, 0.29, 1.76, 0.33, 0.36)
      const flower = choose(bloom, rand())
      for (let j = -3; j <= 3; j++) {
        add('crown', '#659249', x + j * 0.24, y - 0.83, z + 0.32, 0.41, 0.42, 0.41)
        add(
          'flower',
          j % 2 ? flower : '#fff1cb',
          x + j * 0.23,
          y - 0.68 + rand() * 0.1,
          z + 0.44,
          0.21,
          0.24,
          0.22,
        )
      }
    }
  }
  for (const s of [-1, 1]) {
    add('box', cream, s * (w / 2 - 0.1), h / 2, front, 0.22, h, 0.16)
    for (let floor = 0; floor < (two ? 2 : 1) + extra; floor++) {
      if (w > 6 && (!house.shop || floor)) {
        const count = Math.max(1, Math.floor((w - 2.7) / 6.6))
        for (let j = 0; j < count; j++)
          windowAt(
            s * (count === 1 ? w * 0.285 : 1.37 + ((j + 0.5) * (w / 2 - 1.37)) / count),
            1.94 + floor * storey,
            front,
            0,
          )
      }
      if (extra && floor && s === 1 && w > 2.8) windowAt(0, 1.94 + floor * storey, front, 0)
      if (w > 6 && distance < 65) windowAt(s * w * 0.285, 1.94 + floor * 2.9, -front, Math.PI)
      if (distance < 48)
        for (let j = -d / 2 + 2; j < d / 2 - 1; j += 4)
          windowAt((s * w) / 2, 1.93 + floor * 2.9, j, (s * Math.PI) / 2)
    }
  }
  if (house.shop && w > 5) {
    storefront(batch, house.shop, front, w)
    return
  }
  add('box', cream, 0, 1.31, front, 1.81, 2.92, 0.25)
  const door = mine ? 'Door' : accent
  add('box', door, 0, 1.24, front + 0.14, 1.47, 2.63, 0.17)
  add('glass', '#6b9cac', 0, 1.92, front + 0.23, 1, 0.74, 0.05)
  add('box', cream, 0, 1.92, front + 0.278, 1.07, 0.054, 0.055)
  add('box', '#58382b', 0, 1.358, front + 0.295, 0.488, 0.116, 0.048)
  add('box', '#ffc15c', 0, 1.38, front + 0.324, 0.434, 0.061, 0.049)
  add('box', cream, 0, 1.92, front + 0.27, 0.07, 0.74, 0.05)
  add('ball', '#ffd15e', -0.5, 1.17, front + 0.3, 0.18, 0.18, 0.18)
  add('box', '#ecceac', 0, 0.02, front + 0.51, 2.1, 0.3, 1.06)
  if (small || distance > 46) return
  for (const side of [-1, 1]) {
    add('box', '#533531', side * 0.312, 0.793, front + 0.237, 0.541, 0.844, 0.036)
    add('box', door, side * 0.312, 0.793, front + 0.265, 0.493, 0.795, 0.077)
    for (const y of [1.521, 2.324]) add('box', cream, side * 0.28, y, front + 0.275, 0.601, 0.063, 0.083)
    add('box', cream, side * 0.57, 1.916, front + 0.243, 0.056, 0.789, 0.067)
    add('tile', roof, side * 0.71, 3.168, front + 0.69, 1.643, 0.182, 1.56, -side * 0.429)
    add('box', cream, side * 0.71, 3.079, front + 1.46, 1.661, 0.14, 0.094, -side * 0.429)
    add('box', wood, side * 0.833, 2.579, front + 1.006, 0.113, 0.736, 0.117, -side * 0.721)
    add('box', cream, side * 1.05, 0.42, front + 0.95, 0.255, 0.91, 0.27)
    add('box', wood, side * 1.05, 0.94, front + 0.95, 0.283, 0.1, 0.28)
    add('box', wood, side * 1.033, 1.993, front + 1.095, 0.276, 0.493, 0.224)
    for (const y of [1.812, 2.18]) add('box', '#573928', side * 1.033, y, front + 1.14, 0.333, 0.055, 0.331)
    for (const x of [-0.118, 0.118])
      add('box', '#573928', side * 1.033 + x, 2, front + 1.24, 0.034, 0.326, 0.041)
    add('box', cream, side * 1.05, 2.746, front + 0.95, 0.306, 0.16, 0.293)
    add('glass', '#ffd37d', side * 1.033, 2, front + 1.11, 0.3, 0.32, 0.25)
    for (let j = 0; j < 6; j++) {
      const x = side * (1.96 + j * 0.54)
      if (Math.abs(x) > w * 0.5) break
      add(
        'crown',
        choose(leaves, rand()),
        x,
        0.81,
        front + 0.696,
        1.422,
        1.25,
        1.671,
        rand() * 0.4,
        rand() * 6,
      )
    }
  }
  add('gable', cream, 0, 3.104, front + 0.615, 2.717, 0.614, 1.585)
  add('box', wood, 0, 2.832, front + 1.15, 2.4, 0.139, 0.24)
  for (const s of [-1, 1]) {
    add('box', cream, s * 1.05, 1.51, front + 0.95, 0.14, 2.85, 0.14)
    add('leaf', '#72ac50', s * 1.72, 0.49, front + 0.61, 1.45, 1.38, 1.24)
    add('leaf', '#8cbe4b', s * (w / 2 - 0.7), 0.46, front + 0.35, 2.04, 1.42, 1.57)
  }
  const road = nearest(new T.Vector2(px, pz), world.streets)
  const gap = road.distance - (road.road?.width ?? 0) / 2
  if (gap < 3.25 || gap > 14) return
  const ground = (x: number, z: number) =>
    (world.ground(
      px + x * Math.cos(angle) + z * Math.sin(angle),
      pz + z * Math.cos(angle) - x * Math.sin(angle),
    ) ?? base) - base
  for (let t = 1.35; t < gap - 0.1; t += 0.84)
    add(
      'stone',
      '#ffdeab',
      0,
      ground(0, t) - 0.055,
      front + t,
      1.67,
      0.18,
      0.754,
      0,
      0.035 * Math.sin(13 * t),
    )
  const fence = gap - 1.95
  for (const s of [-1, 1]) {
    if (!mine && hash(house.id) % 3 !== 0) {
      const stones = ['#998575', '#ab947f', '#938573', '#726861', '#aea195', '#817469']
      for (let row = 0; row < 3; row++) {
        let x = 1.098
        while (x < w * 0.49 - 0.09) {
          const span = Math.min(w * 0.49 - x, 0.464 + rand() * 0.58)
          x += span / 2
          const y = ground(s * x, fence)
          add(
            'stone',
            choose(stones, rand()),
            s * x,
            y + 0.072 + row * 0.281,
            front + fence + rand() * 0.072,
            span - 0.011,
            0.321,
            0.44 + rand() * 0.156,
            (rand() - 0.5) * 0.12,
            rand() * 0.08,
          )
          if (row === 2 && rand() > 0.26) {
            add(
              'crown',
              choose(leaves, rand()),
              s * x,
              y + 0.887,
              front + fence - 0.203,
              1.219,
              0.57,
              1.091,
              0.15,
              rand() * 6,
            )
            add(
              'blades',
              choose(leaves, rand()),
              s * x,
              y,
              front + fence + 0.378,
              0.873,
              0.52,
              0.456,
              0,
              rand() * 6,
            )
          }
          x += span / 2
        }
      }
      continue
    }
    for (let x = 1.25; x < w * 0.48; x += 0.45) {
      const y = ground(s * x, fence)
      add('box', cream, s * x, y + 0.39, front + fence, 0.31, 0.94, 0.13)
      add('gable', cream, s * x, y + 0.925, front + fence, 0.31, 0.15, 0.13)
      add('box', cream, s * x, y + 0.47, front + fence - 0.09, 0.55, 0.15, 0.1)
      if (distance < 32) {
        add('blades', '#679543', s * x, y, front + fence + 0.131, 0.86, 0.67, 0.65, 0, x)
        for (let k = 0; k < 3; k++) {
          const dx = x + 0.14 * k
          const dy = y + 0.22 + 0.232 * Math.abs(Math.sin(dx * 12))
          add('trunk', '#557343', s * dx, (dy + y) * 0.5, front + fence + 0.24, 0.017, dy - y, 0.017)
          add(
            'flower',
            bloom[Math.floor(dx * 3) % bloom.length],
            s * dx,
            dy,
            front + fence + 0.24,
            0.177,
            0.177,
            0.177,
            0.71 * Math.cos(dx * 18),
            0.5 * s,
          )
        }
      }
      if (rand() < 0.42)
        add('leaf', choose(leaves, rand()), s * x, y + 0.27, front + fence - 0.68, 1.2, 1.03, 1.12)
    }
  }
  const y = ground(-1.19, fence)
  add('box', wood, -1.19, y + 0.61, front + fence, 0.14, 1.28, 0.14)
  add('rounded', '#c63e37', -1.19, y + 1.22, front + fence, 0.65, 0.52, 0.56)
  add('rounded', '#ee6552', -1.19, y + 1.21, front + fence + 0.252, 0.57, 0.43, 0.11)
  add('box', wood, -1.19, y + 0.966, front + fence, 0.66, 0.068, 0.56)
  add('box', '#ffc052', -0.853, y + 1.43, front + fence, 0.055, 0.42, 0.051)
  add('box', '#ffc052', -0.853, y + 1.568, front + fence + 0.062, 0.058, 0.156, 0.18)
  add('box', cream, -1.19, y + 1.26, front + fence + 0.31, 0.41, 0.068, 0.03)
}

function storefront(batch: Batch, label: NonNullable<House['shop']>, front: number, width: number) {
  const tint = { cafe: '#277069', books: '#41587d', market: '#b24939' }[label]
  const w = Math.min(width - 0.32, 8)
  batch.add('box', tint, 0, 1.47, front + 0.24, w, 3.54, 0.39)
  batch.add('box', cream, 0, 1.26, front + 0.46, 1.24, 2.66, 0.13)
  batch.add('box', '#355568', 0, 1.22, front + 0.55, 1.02, 2.43, 0.09)
  batch.add('ball', '#fece5a', 0.39, 1.27, front + 0.66, 0.13, 0.13, 0.14)
  for (const side of [-1, 1]) {
    const x = side * (w + 1.18) * 0.25
    batch.add('box', '#36576b', x, 1.45, front + 0.47, w * 0.5 - 1, 1.78, 0.1)
    batch.add('box', '#91c0cb', x, 2.03, front + 0.54, w * 0.5 - 1, 0.59, 0.03)
    batch.add('box', cream, x, 1.72, front + 0.58, w * 0.5 - 0.85, 0.08, 0.1)
    batch.add('box', cream, x, 0.53, front + 0.57, w * 0.5 - 0.92, 0.14, 0.33)
    batch.add('box', cream, x, 1.45, front + 0.59, 0.065, 1.78, 0.07)
  }
  for (let i = 0; i < 15; i++) {
    const col = i % 2 ? tint : cream
    const x = (w * (i - 7)) / 15
    batch.add('box', col, x, 2.69, front + 0.85, w / 15, 0.12, 1.13)
    batch.add('box', col, x, 2.56, front + 1.38, w / 15, 0.3, 0.09)
  }
  batch.add(label, '#ffffff', 0, 3.14, front + 0.53, 3.15, 0.74, 0.17)
}

function business(batch: Batch, world: Earth, h: House) {
  if (!h.shop) return
  const road = nearest(
    h.center,
    world.streets.filter((street) => !street.path),
  )
  if (!road.road || road.distance > 50) return
  // Choose a long street-facing wall of the actual extruded footprint.
  let best = Infinity
  for (let i = 1; i < h.points.length; i++) {
    const a = h.points[i - 1],
      b = h.points[i]
    const line = b.clone().sub(a)
    const width = line.length()
    const p = a.clone().lerp(b, 0.5)
    const toRoad = road.point.clone().sub(p)
    if (width < 5 || toRoad.length() >= best) continue
    const normal = new T.Vector2(line.y, -line.x).normalize()
    if (normal.dot(toRoad) < 0) normal.negate()
    if (normal.dot(toRoad.clone().normalize()) < 0.6) continue
    best = toRoad.length()
    batch.start(h.id, p.x, world.ground(p.x, p.y) ?? 0, p.y, Math.atan2(normal.x, normal.y))
  }
  if (isFinite(best)) storefront(batch, h.shop, 0, 5)
}

function tree(batch: Batch, rand: () => number, s: number, far: boolean) {
  if (batch.origin.elements[13] > treeLine) return
  const add = batch.add.bind(batch)
  if (!far)
    batch.trees.set(batch.owner, {
      center: new T.Vector3(0, 4.2 * s, 0).applyMatrix4(batch.origin),
      radius: 2.45 * s,
      hidden: false,
      parts: [],
    })
  const palette = [
    ['#643039', '#c24523', '#ff932f'],
    ['#ba5417', '#ec9621', '#ffce4f'],
    ['#294b45', '#477a54', '#a3be45'],
    ['#205b52', '#487f46', '#a6b940'],
    ['#255646', '#538044', '#b5b444'],
  ][Math.floor(rand() * 5)]
  const bark = '#624238'
  add('trunk', bark, 0, 1.128 * s, 0, 0.718 * s, 2.958 * s, 0.722 * s, -0.115)
  if (!far) add('trunk', bark, 0.083 * s, 3.156 * s, 0, 0.462 * s, 2.537 * s, 0.471 * s, 0.128)
  if (far) {
    for (let i = 0; i < 3; i++)
      add('leaf', palette[i], (i - 1) * 0.89 * s, (3.61 + i * 0.784) * s, 0, 4.69 * s, 3.316 * s, 4.59 * s)
    return
  }
  for (let i = 0; i < 5; i++)
    add(
      'trunk',
      bark,
      Math.cos(i * 2.4) * 0.268 * s,
      0.179 * s,
      -Math.sin(i * 2.4) * 0.268 * s,
      0.308 * s,
      1.29 * s,
      0.318 * s,
      0.86,
      i * 2.4,
    )
  const start = rand() * 6
  for (let i = 0; i < 10; i++) {
    const a = i * 2.4 + start,
      r = (i < 6 ? 2.116 : 1.25) + rand() * 0.42
    const h = 3.497 + i * 0.283 + rand() * 0.42
    const x = Math.cos(a) * r,
      z = -Math.sin(a) * r
    const rise = h - 1.894
    const midX = x * 0.44 + 0.19,
      midZ = z * 0.408 - 0.18,
      midY = 1.81 + rise * 0.618
    function limb(ax: number, ay: number, az: number, bx: number, by: number, bz: number, w: number) {
      const dx = bx - ax,
        dy = by - ay,
        dz = bz - az
      add(
        'trunk',
        bark,
        ((ax + bx) * s) / 2,
        ((ay + by) * s) / 2,
        ((az + bz) * s) / 2,
        w * s,
        Math.hypot(dx, dy, dz) * 1.14 * s,
        w * s,
        -Math.atan2(Math.hypot(dx, dz), dy),
        Math.atan2(-dz, dx),
      )
    }
    limb(0.082, 1.8 + i * 0.088, 0, midX, midY, midZ, 0.253)
    limb(midX, midY, midZ, x, h, z, 0.168)
    limb(midX, midY, midZ, x - 0.772 * Math.sin(a), h + 0.219, z - 0.846 * Math.cos(a), 0.116)
    const w = (2.42 + rand() * 0.981) * s
    add(
      'leaf',
      palette[i < 4 ? 0 : 1],
      x * s,
      (h + 0.21) * s,
      z * s,
      w * 0.85,
      w * 0.67,
      w * 0.87,
      0.18 * Math.cos(a),
      a,
    )
    add('crown', palette[i < 4 ? 0 : 1], x * s, h * s, z * s, w, w * 0.78, w * 0.97, rand() * 0.36 - 0.18, a)
    add(
      'crown',
      palette[i < 5 ? 1 : 2],
      x * s,
      (h + 0.647) * s,
      z * s,
      w * 0.98,
      w * 0.682,
      w,
      rand() * 0.3 - 0.15,
      a + 0.62,
    )
  }
}

function border(batch: Batch, rand: () => number) {
  const size = 0.68 + rand() * 0.57
  batch.add('blades', choose(leaves, rand()), 0, 0, 0, 1.29, size, 1.18, 0, rand() * 6)
  batch.add('blades', choose(leaves, rand()), 0.21, 0, -0.08, 1, size * 0.66, 0.86, 0, rand() * 6)
  const colour = choose(bloom, rand())
  for (let j = 0; j < 6; j++) {
    const x = rand() * 0.71 - 0.36,
      z = rand() * 0.72 - 0.36,
      h = (0.29 + rand() * 0.31) * size
    const yaw = rand() * 6.28,
      roll = rand() * 0.92 - 0.46
    const d = 0.14 + rand() * 0.135
    batch.add('trunk', '#537933', x, h / 2, z, 0.019, h, 0.019)
    batch.add('flower', j < 4 ? colour : '#fff7cc', x, h, z, d, d, d, roll, yaw)
    batch.add('ball', '#ffba28', x, h + 0.012, z, d * 0.32, d * 0.32, d * 0.32)
  }
}

function lantern(batch: Batch) {
  const add = batch.add.bind(batch)
  const dark = '#3e5b60'
  add('trunk', dark, 0, 1.61, 0, 0.17, 3.37, 0.17)
  add('trunk', dark, 0, 0.25, 0, 0.36, 0.62, 0.36)
  add('box', dark, 0, 3.08, 0, 0.61, 0.12, 0.61)
  add('glass', '#ffe299', 0, 3.46, 0, 0.46, 0.72, 0.46)
  for (const x of [-0.23, 0.23])
    for (const z of [-0.23, 0.23]) add('box', dark, x, 3.46, z, 0.055, 0.68, 0.055)
  add('box', dark, 0, 3.84, 0, 0.67, 0.14, 0.67)
  add('tip', dark, 0, 4.03, 0, 0.83, 0.36, 0.83)
  add('ball', '#ffca63', 0, 4.26, 0, 0.16, 0.23, 0.16)
}

export function landscape(world: Earth, at: T.Vector2) {
  const batch = new Batch()
  world.shade.reset(at)
  for (const h of world.houses) {
    const dist = at.distanceTo(h.center)
    if (dist < 95) world.shade.under(h.center, h.width + 3, h.depth + 3.5, h.angle)
    if (!h.small && h.shop && dist < 112) business(batch, world, h)
    if (h.small && dist < 138 && h.width > 0 && h.depth > 0) cottage(batch, world, h, dist)
  }
  const seen: T.Vector2[] = []
  for (const street of world.streets) {
    const delta = street.b.clone().sub(street.a),
      len = delta.length()
    if (len < 1 || street.path) continue
    delta.normalize()
    const normal = new T.Vector2(delta.y, -delta.x)
    const addr = world.location(street.a.x, street.a.y)
    const key = addr.lat.toFixed(6) + ',' + addr.lon.toFixed(6)
    const near = at.clone().sub(street.a).dot(delta)
    const start = Math.max(0, Math.floor(near - 126))
    for (const side of [-1, 1])
      for (let i = start; i < Math.min(len, near + 126); i++) {
        const id = key + '/' + side + '/' + i
        const rand = dice(hash(id) ^ 123456)
        rand()
        rand()
        // Leave the driveways clear, and park an occasional car by the kerb.
        if (side === 1 && i % 65 === 52 && i + 6 < len && street.width >= 5.5) {
          const spot = street.a
            .clone()
            .addScaledVector(delta, i)
            .addScaledVector(normal, street.width / 2 - 1.03)
          const floor = world.ground(spot.x, spot.y)
          if (
            floor !== undefined &&
            spot.distanceTo(at) < 82 &&
            !world.blocked(spot) &&
            !world.inWater(spot)
          ) {
            batch.start(id + '/car', spot.x, floor, spot.y, Math.atan2(delta.x, delta.y))
            const tint = choose(['#397488', '#bf654c', '#e7e5d6', '#416679', '#5e8571'], rand())
            batch.add('rounded', tint, 0, 0.56, 0, 1.57, 0.69, 3.42)
            batch.add('rounded', '#37556b', 0, 1.11, -0.22, 1.42, 0.54, 2.06)
            batch.add('rounded', tint, 0, 1.41, -0.22, 1.47, 0.09, 2.15)
            for (const x of [-1, 1]) {
              batch.add('box', tint, x * 0.73, 1.15, -0.22, 0.061, 0.53, 0.085)
              batch.add('box', '#fff5bf', x * 0.55, 0.68, 1.72, 0.36, 0.17, 0.055)
              batch.add('box', '#cf332d', x * 0.55, 0.68, -1.72, 0.36, 0.17, 0.055)
              for (const z of [-1, 1]) {
                batch.add('trunk', '#313642', x * 0.77, 0.32, z * 1.07, 0.78, 0.2, 0.78, 1.57)
                batch.add('ball', '#acb4b7', x * 0.86, 0.32, z * 1.07, 0.09, 0.37, 0.37)
              }
            }
          }
        }
        const treeSpot = !street.path && i % 17 === (side === 1 ? 2 : 7)
        const lightSpot = !street.path && i % 30 === (side === 1 ? 6 : 14)
        const p = street.a
          .clone()
          .addScaledVector(delta, i + 0.5)
          .addScaledVector(
            normal,
            side * (street.width / 2 + (treeSpot ? 1.07 : lightSpot ? 0.58 : 0.27 + rand() * 0.81)),
          )
        const dist = at.distanceTo(p)
        if (dist > 122 || (!treeSpot && dist > 40)) continue
        if (world.blocked(p) || world.inWater(p) || nearest(p, world.tracks).distance < 4) continue
        const road = nearest(p, world.streets)
        if (road.distance < (road.road?.width ?? 0) / 2) continue
        world.shade.under(p, 1.74, 1.74)
        batch.start(id, p.x, world.ground(p.x, p.y) ?? 0, p.y)
        if (treeSpot && seen.every((q) => q.distanceTo(p) > 5)) {
          world.shade.under(p, 4.8, 4.8)
          tree(batch, rand, 0.79 + rand() * 0.44, dist > 56)
          seen.push(p)
        } else if (lightSpot) lantern(batch)
        else if (rand() < 0.77 || street.path) border(batch, rand)
        else batch.add('leaf', choose(leaves, rand()), 0, 0.23, 0, 1.16, 0.94, 1.27)
      }
  }
  // Grove positions use geographic grid cells, so walking never reshuffles them.
  const { center, options } = world.map
  const size = options.tileSize
  const cells = Math.ceil((140 / size) * 42)
  const cx = Math.floor((at.x / size) * 42),
    cz = Math.floor((at.y / size) * 42)
  for (let i = cx - cells; i <= cx + cells; i++)
    for (let j = cz - cells; j <= cz + cells; j++) {
      const id = center.x * 42 + i + '.' + (center.y * 42 + j)
      const rand = dice(hash(id))
      rand()
      const p = new T.Vector2(((i + rand()) * size) / 42, ((j + rand()) * size) / 42)
      const dist = at.distanceTo(p)
      if (dist > 135 || world.blocked(p) || world.inWater(p) || nearest(p, world.tracks).distance < 6)
        continue
      const gap = nearest(p, world.streets)
      if (gap.distance < 7 + (gap.road?.width ?? 0) / 2) continue
      batch.start(id, p.x, world.ground(p.x, p.y) ?? 0, p.y)
      world.shade.under(p, 6, 6)
      tree(batch, rand, 0.86 + rand() * 0.83, dist > 54)
    }
  const meshes = batch.meshes()
  const house = world.houses.find((h) => h.id === life.homeId)
  if (house && house.center.distanceTo(at) < 64) {
    const flags = new Batch(),
      { angle, depth, width, center } = house
    const base =
      world.ground(center.x + (Math.sin(angle) * depth) / 2, center.y + (Math.cos(angle) * depth) / 2) ?? 0
    flags.start(house.id, center.x, base, center.y, angle)
    const fabric = ['#e5534c', '#ffc34d', '#56afab', '#fff1cc']
    for (const side of [-1, 1])
      for (let i = 0; i < 8; i++) {
        const step = (width * 0.5 - 0.196) / 8,
          t = (i + 0.5) / 8
        const x = side * (i + 0.5) * step,
          y = 3.837 - 0.624 * Math.sin(t * Math.PI)
        const slope = -side * Math.atan2(0.624 * Math.PI * Math.cos(t * Math.PI), step * 8)
        flags.add('box', wood, x, y, depth / 2 + 0.534, step * 1.18, 0.03, 0.03, slope)
        flags.add(
          'gable',
          fabric[(i + (side > 0 ? 0 : 2)) % 4],
          x + 0.15 * Math.sin(slope),
          y - 0.166,
          depth / 2 + 0.542,
          step * 0.79,
          0.349,
          0.04,
          slope + Math.PI,
        )
      }
    for (const mesh of flags.meshes()) {
      mesh.userData.bunting = true
      meshes.push(mesh)
    }
  }
  const lights = fireflies(batch.parts.get('blades')?.map((p) => p.matrix) ?? [])
  batch.parts.clear()
  return { meshes, lights, clearSight: batch.clearSight.bind(batch) }
}
