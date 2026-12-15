import * as T from 'three'
import { dice, texture } from './art'
import { nearest, type Earth, type House } from './earth'

const cream = '#fff4d9',
  wood = '#925f45'
const roofs = ['#a65443', '#46666e', '#597183', '#ba684d', '#854e4a', '#53675c']
const walls = ['#e5cfb2', '#f5ebd9', '#e3e1cf', '#e7bda9', '#aed0c4', '#d0d9e4']
const leaves = ['#73b747', '#82c049', '#98cc53', '#439767', '#54ad60', '#b0d654']
const bloom = ['#fff8eb', '#ff8ca4', '#fffaf2', '#ffc639', '#f55d78', '#b889fa']
const choose = (list: string[], r: number) => list[Math.floor(r * list.length)]
const triangle = new T.Shape()
triangle.moveTo(-0.5, -0.5)
triangle.lineTo(0.5, -0.5)
triangle.lineTo(0, 0.5)
triangle.closePath()
const geo = {
  box: new T.BoxGeometry(),
  glass: new T.BoxGeometry(),
  boards: new T.BoxGeometry(),
  cafe: new T.BoxGeometry(),
  market: new T.BoxGeometry(),
  books: new T.BoxGeometry(),
  leaf: new T.IcosahedronGeometry(0.5, 1),
  ball: new T.IcosahedronGeometry(0.5, 0),
  trunk: new T.CylinderGeometry(0.36, 0.5, 1, 9),
  gable: new T.ExtrudeGeometry(triangle, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5),
  tile: new T.BoxGeometry(),
  tip: new T.ConeGeometry(0.5, 1, 6),
}
const basic = new T.MeshLambertMaterial()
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
export const glow = new T.MeshLambertMaterial({ emissive: 0xffab49, emissiveIntensity: 0 })
const finishes: Partial<Record<keyof typeof geo, T.Material>> = {
  glass: glow,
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
    map: texture(128, (c) => {
      const rand = dice(401)
      c.fillStyle = '#f1f5ed'
      c.fillRect(0, 0, 128, 128)
      for (let j = 0; j < 860; j++) {
        c.fillStyle = rand() > 0.5 ? '#fffff8a6' : '#31512614'
        c.beginPath()
        c.ellipse(rand() * 128, rand() * 128, 2 + rand() * 2, 2 + rand() * 5, rand() * 6, 0, Math.PI * 2)
        c.fill()
      }
    }),
  }),
}
const shingles = new T.MeshLambertMaterial({
  map: texture(512, (c) => {
    c.fillStyle = '#efdfdf'
    c.fillRect(0, 0, 512, 512)
    for (let j = 0; j < 16; j++) {
      c.fillStyle = '#ffffff'
      c.fillRect(0, 32 * j, 512, 4)
      c.fillStyle = '#c4b5b3'
      c.fillRect(0, 32 * j + 28, 512, 4)
      for (let i = 0; i < 32; i++) c.fillRect(16 * i, 32 * j, 2, 32)
    }
  }),
})

function hash(key: string) {
  let n = 17
  for (const c of key) n = (Math.imul(n, 31) + c.charCodeAt(0)) | 0
  return Math.imul(n ^ (n >>> 16), 0x45d9f3b)
}

// All the painted details share a handful of draw calls. Each instance
// remembers its owner so a house can be cleaned in one action.
type Shape = keyof typeof geo
type Part = { matrix: T.Matrix4; color: T.Color; owner: string }
type Canopy = {
  center: T.Vector3
  radius: number
  hidden: boolean
  parts: { mesh: T.InstancedMesh; index: number; matrix: T.Matrix4 }[]
}
const stowed = new T.Matrix4().makeTranslation(0, -10000, 0)

class Batch {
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
    this.parts.get(type)!.push({ matrix, color: new T.Color(color), owner: this.owner })
  }
  meshes() {
    return Array.from(this.parts, ([kind, list]) => {
      const mesh = new T.InstancedMesh(
        geo[kind],
        kind === 'tile' ? shingles : (finishes[kind] ?? basic),
        list.length,
      )
      mesh.userData.owners = list.map((p) => p.owner)
      mesh.name = kind
      mesh.castShadow = mesh.receiveShadow = true
      list.forEach((part, i) => {
        this.trees.get(part.owner)?.parts.push({ mesh, index: i, matrix: part.matrix })
        mesh.setMatrixAt(i, part.matrix)
        mesh.setColorAt(i, part.color)
      })
      return mesh
    })
  }
}

function cottage(batch: Batch, world: Earth, house: House, distance: number) {
  const rand = dice(hash(house.id))
  const { angle, width: w, depth: d, center: p } = house
  const small = w < 5 || d < 5
  const roof = choose(roofs, rand()),
    wall = choose(walls, rand())
  const front = d / 2
  const px = p.x + Math.sin(angle) * front,
    pz = p.y + Math.cos(angle) * front
  const base = world.ground(px, pz) ?? 0
  const two = !small && (house.height > 6 || rand() > 0.72)
  const h = small ? 2.55 : two ? 6.4 : 3.65
  const rise = Math.min(3.25, w * (0.22 + 0.1 * rand()))
  const pitch = Math.atan2(rise, w / 2)
  const slope = Math.hypot(w / 2, rise) + 0.57
  batch.start(house.id, p.x, base, p.y, angle)
  const add = batch.add.bind(batch)
  add('boards', wall, 0, (h - 2) / 2, 0, w, h + 2, d)
  add('gable', wall, 0, h + rise / 2, 0, w, rise, d)
  for (const side of [-1, 1]) {
    const x = (side * Math.cos(pitch) * slope) / 2,
      y = h + rise - (Math.sin(pitch) * slope) / 2
    add('tile', roof, x, y, 0, slope + 0.12, 0.3, d + 0.85, -side * pitch)
    add('box', cream, x, y - 0.075, front + 0.45, slope + 0.2, 0.29, 0.12, -side * pitch)
  }
  add('box', roof, 0, h + rise, 0, 0.31, 0.32, d + 1.03)
  if (distance > 80) return
  add('box', cream, 0, h, 0, w + 0.16, 0.2, d + 0.19)
  add('box', '#bf9776', 0, -0.35, 0, w + 0.12, 1.2, d + 0.12)
  if (!small) {
    add('box', '#c47656', w * 0.28, h + rise * 0.72, -0.8, 0.78, 2.15, 0.85)
    add('box', cream, w * 0.28, h + rise * 0.72 + 1, -0.8, 0.97, 0.24, 1.04)
    add('box', cream, 0, h + rise * 0.41, front + 0.05, 1.14, 1.14, 0.1)
    add('box', '#548695', 0, h + rise * 0.41, front + 0.118, 0.89, 0.89, 0.1)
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
    if (distance > 51) return
    pane('#86bacc', 0, 0.38, 0.14, 1.37, 0.75, 0.03)
    pane(cream, 0, 0.02, 0.16, 0.085, 1.62, 0.05)
    pane(cream, 0, 0, 0.16, 1.38, 0.08, 0.05)
    pane(cream, 0, -0.88, 0.19, 1.92, 0.14, 0.45)
    if (!yaw && !small) {
      for (const s of [-1, 1]) pane(accent, s * 1.02, 0, 0.02, 0.34, 1.75, 0.13)
      pane(wood, 0, -1.05, 0.29, 1.76, 0.33, 0.36)
      const flower = choose(bloom, rand())
      for (let j = -3; j <= 3; j++) {
        add('ball', '#559449', x + j * 0.24, y - 0.83, z + 0.32, 0.41, 0.42, 0.41)
        add(
          'ball',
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
    for (let floor = 0; floor < (two ? 2 : 1); floor++) {
      if (w > 6 && (!house.shop || floor)) windowAt(s * w * 0.285, 1.94 + floor * 2.9, front, 0)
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
  add('box', accent, 0, 1.24, front + 0.14, 1.47, 2.63, 0.17)
  add('box', '#365d70', 0, 1.92, front + 0.23, 1, 0.74, 0.05)
  add('box', cream, 0, 1.92, front + 0.27, 0.07, 0.74, 0.05)
  add('ball', '#ffd15e', -0.5, 1.17, front + 0.3, 0.18, 0.18, 0.18)
  add('box', '#ecceac', 0, 0.02, front + 0.51, 2.1, 0.3, 1.06)
  if (small || distance > 46) return
  add('box', roof, 0, 2.97, front + 0.56, 2.56, 0.24, 1.35)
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
    add('box', '#f1d5a2', 0, ground(0, t) - 0.055, front + t, 1.67, 0.18, 0.72)
  const fence = gap - 1.95
  for (const s of [-1, 1]) {
    for (let x = 1.25; x < w * 0.48; x += 0.45) {
      const y = ground(s * x, fence)
      add('box', cream, s * x, y + 0.39, front + fence, 0.31, 0.94, 0.13)
      add('gable', cream, s * x, y + 0.925, front + fence, 0.31, 0.15, 0.13)
      add('box', cream, s * x, y + 0.47, front + fence - 0.09, 0.55, 0.15, 0.1)
      if (rand() < 0.42)
        add('leaf', choose(leaves, rand()), s * x, y + 0.27, front + fence - 0.68, 1.2, 1.03, 1.12)
    }
  }
  const y = ground(-1.19, fence)
  add('box', wood, -1.19, y + 0.61, front + fence, 0.14, 1.28, 0.14)
  add('box', '#dc5446', -1.19, y + 1.22, front + fence, 0.64, 0.51, 0.5)
  add('box', cream, -1.19, y + 1.26, front + fence + 0.26, 0.41, 0.068, 0.03)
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
  const add = batch.add.bind(batch)
  if (!far)
    batch.trees.set(batch.owner, {
      center: new T.Vector3(0, 4.2 * s, 0).applyMatrix4(batch.origin),
      radius: 2.45 * s,
      hidden: false,
      parts: [],
    })
  const pink = rand() < 0.13
  const palette = pink
    ? ['#ed95a8', '#ffafba', '#ffcad0']
    : rand() < 0.5
      ? ['#488e53', '#65ae50', '#88c64f']
      : ['#348b62', '#4eaa62', '#7bc564']
  add('trunk', wood, 0, 1.67 * s, 0, 0.63 * s, 4.02 * s, 0.64 * s)
  if (!far)
    for (const k of [-1, 1])
      add('trunk', wood, k * 0.41 * s, 2.55 * s, 0, 0.31 * s, 1.6 * s, 0.34 * s, -k * 0.64)
  add('leaf', palette[0], 0, 3.9 * s, 0, 4.1 * s, 3.87 * s, 4.1 * s)
  if (far) return
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4,
      r = i < 5 ? 1.44 : 0.65,
      radius = (1.96 + rand()) * s
    add(
      'leaf',
      palette[i < 3 ? 1 : 2],
      Math.cos(a) * r * s,
      (3.58 + i * 0.31 + rand() * 0.44) * s,
      Math.sin(a) * r * s,
      radius,
      radius * 1.09,
      radius,
    )
  }
  const fruit = rand() < 0.48 && !pink
  for (let i = 0; i < 12; i++) {
    const a = i * 2.4
    const h = (3.63 + rand() * 1.7) * s
    const size = (fruit ? 0.25 : 0.5) * s
    add(
      'ball',
      fruit ? '#ff7842' : palette[2],
      Math.cos(a) * 2.02 * s,
      h,
      Math.sin(a) * 2.02 * s,
      size,
      size,
      size,
    )
  }
}

function border(batch: Batch, rand: () => number) {
  for (let j = 0; j < 6; j++) {
    const x = rand() * 0.64 - 0.32,
      z = rand() * 0.78 - 0.39,
      h = 0.16 + rand() * 0.25
    batch.add('tip', choose(leaves, rand()), x, h * 0.36, z, 0.13, h, 0.14, rand() - 0.5)
    if (j < 3) {
      batch.add('trunk', '#4f9d49', x, h / 2, z, 0.03, h, 0.03)
      batch.add('ball', choose(bloom, rand()), x, h, z, 0.2, 0.17, 0.2)
      batch.add('ball', '#ffbf36', x, h + 0.07, z, 0.1, 0.075, 0.09)
    }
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
  for (const h of world.houses) {
    const dist = at.distanceTo(h.center)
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
            batch.add('box', tint, 0, 0.56, 0, 1.57, 0.69, 3.42)
            batch.add('box', '#37556b', 0, 1.11, -0.22, 1.42, 0.54, 2.06)
            batch.add('box', tint, 0, 1.41, -0.22, 1.47, 0.09, 2.15)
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
        const treeSpot = !street.path && i % 23 === (side === 1 ? 4 : 10)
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
        batch.start(id, p.x, world.ground(p.x, p.y) ?? 0, p.y)
        if (treeSpot && seen.every((q) => q.distanceTo(p) > 5)) {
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
      tree(batch, rand, 0.86 + rand() * 0.83, dist > 54)
    }
  const meshes = batch.meshes()
  batch.parts.clear()
  return { meshes, clearSight: batch.clearSight.bind(batch) }
}
