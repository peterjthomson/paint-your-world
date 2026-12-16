import * as T from 'three'
import type { Mode } from './rides'

const tau = Math.PI * 2
const { smoothstep } = T.MathUtils

// Fabric gores share seams, with a shallow scallop along the flying edge.
function parachute() {
  const group = new T.Group()
  const positions: number[] = [],
    colours: number[] = [],
    indices: number[] = [],
    cords: T.Vector3[] = []
  const straps = [-1, 1].map((s) => new T.Vector3(s * 0.42, 0, 0))
  for (let i = 0; i < 16; i++) {
    const tint = new T.Color(['#f86339', '#ffd342', '#fff8d5', '#1ea5a1'][i % 4])
    for (let row = 0; row <= 8; row++)
      for (let k = 0; k <= 4; k++) {
        const a = (tau * (i + k / 4)) / 16,
          b = (row * Math.PI) / 16
        const r = 2.37 * Math.sin(b)
        const point = new T.Vector3(
          r * Math.cos(a),
          3.07 + 1.24 * Math.cos(b) + 0.113 * Math.sin((k * Math.PI) / 4) * Math.sin(b),
          r * Math.sin(a) * 0.81,
        )
        if (row === 8 && !k) cords.push(straps[Number(point.x > 0)], point)
        const n = positions.length / 3
        positions.push(...point.toArray())
        colours.push(...tint.toArray())
        if (k && row) indices.push(n - 6, n - 5, n, n - 6, n, n - 1)
      }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colours, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const fabric = new T.Mesh(geo, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }))
  group.add(
    fabric,
    new T.LineSegments(
      new T.BufferGeometry().setFromPoints(cords),
      new T.LineBasicMaterial({ color: '#fff5cf' }),
    ),
  )
  group.position.y = 1.22
  return group
}

// Each arrival owns its timing. A flight can feed into any of them.
const arrivals: Record<Mode, [string, number]> = {
  Walk: ['vault', 0.56],
  Bike: ['wheelie', 0.86],
  Scooter: ['tailwhip', 0.76],
  Car: ['powerslide', 0.82],
  Train: ['coupling', 0.94],
  Boat: ['bow-wave', 1.03],
  Plane: ['takeoff', 1.1],
  'Jet Ski': ['carve', 0.88],
  'Quad bike': ['kicker', 0.89],
  Hovercraft: ['pirouette', 1.04],
  Submarine: ['dive', 1.59],
}

// How each departing ride peels away, in local metres and radians.
const exits: Record<Exclude<Mode, 'Walk'>, [side: number, up: number, forward: number, yaw: number]> = {
  Plane: [5, 3.5, 11, 0.48],
  Train: [0, 0, 8, 0],
  Car: [-3, 0, 4, -1.6],
  Bike: [1.8, 0.4, 3, 0.7],
  Scooter: [-1.6, 0.6, 1.6, -4.8],
  'Quad bike': [2.2, 0.32, 4.3, 1.2],
  Boat: [-1.3, -0.5, 4.4, -0.52],
  'Jet Ski': [3, 0.74, 3.9, 1.94],
  Hovercraft: [-3.2, 0.5, 1.7, -3.8],
  Submarine: [0, -2.4, 3, 0.1],
}

type Swap = {
  mode: Mode
  height: number
  water: boolean
  breach: boolean
  turn: number
  vehicle?: T.Group
  leaving?: { mode: Exclude<Mode, 'Walk'>; group: T.Group }
}

export class Transfer {
  private canopy = parachute()
  private streaks = new T.InstancedMesh(
    new T.SphereGeometry(1, 6, 4),
    new T.MeshBasicMaterial({ transparent: true, opacity: 0.88, depthWrite: false }),
    28,
  )
  private pose = new T.Object3D()
  private elapsed = 0
  private duration = 0
  private height = 0
  private vehicle?: T.Group
  private leaving?: Swap['leaving']
  private seat = new T.Vector3()
  private scale = 1
  private mode: Mode = 'Walk'
  private breach = false
  private side = 1
  private airEntry = false
  water = false
  roll = 0
  pulse = 0
  constructor(
    body: T.Group,
    private rider: T.Group,
  ) {
    body.add(this.canopy, this.streaks)
    this.canopy.visible = this.streaks.visible = false
    this.streaks.frustumCulled = false
    for (let j = 0; j < 28; j++)
      this.streaks.setColorAt(j, new T.Color(['#fffbe2', '#91fff5', '#ffc450'][j % 3]))
  }
  get dropping() {
    return this.height > 0
  }
  get progress() {
    return this.duration ? Math.min(1, this.elapsed / this.duration) : 1
  }
  get diving() {
    return this.dropping && this.water
  }
  get launching() {
    return this.mode === 'Plane' && this.duration > 0
  }
  get plunging() {
    return this.mode === 'Submarine' && !this.dropping && this.duration > 0 && this.airEntry
  }
  private depart() {
    if (!this.leaving) return
    const { mode, group } = this.leaving
    const t = Math.min(1, this.elapsed / (mode === 'Plane' ? 0.69 : 0.39))
    if (t === 1 || !this.duration) {
      group.visible = false
      group.rotation.set(0, 0, 0)
      group.position.set(0, 0, 0)
      group.scale.setScalar(1)
      this.leaving = undefined
      return
    }
    const [x, y, z, yaw] = exits[mode]
    const ease = smoothstep(t, 0, 1)
    group.visible = true
    group.position.set(this.side * x * ease, y * ease, z * t)
    group.rotation.set(
      -y * t * 0.1,
      this.side * yaw * ease,
      this.side * x * 0.13 * Math.sin(t * Math.PI),
      'YXZ',
    )
    group.scale.setScalar(1 - smoothstep(t, 0.09, 1))
  }
  reset() {
    if (this.vehicle) {
      this.vehicle.scale.setScalar(1)
      this.vehicle.rotation.set(0, 0, 0)
      this.vehicle.position.set(0, 0, 0)
      this.vehicle.visible = true
    }
    if (this.duration) {
      this.rider.position.copy(this.seat)
      this.rider.scale.setScalar(this.scale)
    }
    this.vehicle = undefined
    this.canopy.visible = this.streaks.visible = false
    this.rider.rotation.set(0, 0, 0)
    this.duration = this.pulse = this.height = this.roll = 0
    this.water = false
    this.depart()
    delete document.body.dataset.transfer
    delete document.body.dataset.transition
  }
  begin({ mode, height, water, breach, turn, vehicle, leaving }: Swap) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    this.leaving = leaving
    this.vehicle = vehicle
    this.mode = mode
    this.elapsed = 0
    this.height = height
    this.water = water
    this.airEntry = height > 0
    this.breach = breach
    this.side = turn < 0 ? -1 : 1
    this.seat.copy(this.rider.position)
    this.scale = this.rider.scale.x
    if (height) {
      this.duration = water ? Math.min(2.65, 1.47 + height * 0.007) : Math.min(3.55, 1.82 + height * 0.009)
      document.body.dataset.transfer = 'skydive'
      document.body.dataset.transition = water ? 'plunge' : 'parachute'
    } else this.arrive()
    this.update(0)
  }
  private arrive() {
    this.elapsed = this.height = 0
    this.canopy.visible = false
    const [name, duration] = arrivals[this.mode]
    this.duration = duration
    document.body.dataset.transfer = 'swap'
    document.body.dataset.transition = this.breach ? 'breach' : this.airEntry && this.water ? 'splash' : name
  }
  update(dt: number) {
    if (!this.duration) return 0
    this.elapsed += dt
    this.depart()
    const t = this.progress
    this.pulse = Math.sin(t * Math.PI)
    this.streaks.visible = t < 1
    this.trails(t)
    if (this.dropping) {
      if (this.vehicle) this.vehicle.visible = false
      this.rider.scale.setScalar(1)
      const open = this.water ? 0 : smoothstep(t, 0.19, 0.42) * (1 - smoothstep(t, 0.84, 0.956))
      this.canopy.visible = open > 0.005
      this.canopy.scale.set(open, Math.pow(open, 0.55), open)
      this.canopy.rotation.z = Math.sin(t * 11) * 0.084
      const pitch = this.water
        ? 1.32 * smoothstep(t, 0, 0.27) + 1.64 * smoothstep(t, 0.32, 0.89)
        : 1.23 * Math.sin(Math.PI * Math.min(1, t / 0.42)) - 0.13 * open
      this.rider.rotation.set(pitch, 0, this.side * 0.19 * this.pulse)
      this.rider.position.set(0, 2 - smoothstep(t, 0, 0.24) - Math.cos(pitch), -Math.sin(pitch))
      this.roll = this.side * this.pulse * (this.water ? 0.09 : 0.035)
      // Free fall into water. On land the canopy catches, then flares.
      const descent = this.water ? 1 - t * t : t < 0.32 ? 1 - 4.5 * t * t : 0.5392 * ((1 - t) / 0.68) ** 1.65
      const offset = this.height * descent
      if (t === 1) {
        this.arrive()
        this.mount(0)
      }
      return offset
    }
    this.mount(t)
    if (t === 1) this.reset()
    return 0
  }
  // Apply the same local motion to seat and vehicle. Steering, suspension
  // and collision stay in world space and still respond during the trick.
  private mount(t: number) {
    const s = this.side,
      arc = this.pulse
    const bounce = Math.sin(t * tau) * arc
    const reveal = smoothstep(t, 0, this.airEntry && this.water ? 0.29 : 0.42)
    let y = 0,
      x = 0,
      z = 0,
      pitch = 0,
      yaw = 0,
      bank = 0
    if (t > 0.24 && this.plunging && this.water && document.body.dataset.transition === 'splash')
      document.body.dataset.transition = 'reef-dive'
    switch (this.mode) {
      case 'Bike':
        pitch = -0.74 * arc
        y = 0.65 * Math.sin(-pitch)
        bank = s * 0.14 * bounce
        break
      case 'Scooter':
        y = arc * 0.8
        yaw = s * tau * smoothstep(t, 0.14, 0.91)
        bank = 0.28 * bounce
        break
      case 'Car':
        yaw = s * (0.96 * arc + 0.47 * bounce)
        x = -s * 1.04 * arc
        bank = -s * 0.14 * bounce
        break
      case 'Train':
        z = -3.6 * (1 - smoothstep(t, 0, 0.58)) + 0.38 * Math.sin(5 * Math.PI * t) * arc
        pitch = 0.055 * Math.sin(5 * Math.PI * t) * arc
        break
      case 'Boat':
        y = 0.48 * arc + 0.45 * bounce
        pitch = -0.38 * bounce
        bank = 0.16 * s * arc
        break
      case 'Jet Ski':
        x = s * 0.88 * bounce
        yaw = s * 0.9 * bounce
        bank = -s * 0.63 * arc
        pitch = -0.36 * arc
        y = 0.49 * arc
        break
      case 'Quad bike':
        y = 1.42 * arc
        pitch = -0.61 * bounce
        bank = 0.35 * s * arc
        break
      case 'Hovercraft':
        yaw = -s * tau * smoothstep(t, 0, 1)
        y = 0.72 * arc
        bank = -0.29 * s * bounce
        break
      case 'Plane':
        pitch = -0.36 * arc
        bank = s * 0.62 * bounce
        break
      case 'Submarine':
        pitch = 0.29 * arc
        bank = -s * 0.34 * bounce
        break
      case 'Walk':
        y = this.water ? -0.38 * bounce : (this.airEntry ? 0.18 : 0.74) * arc
        pitch = this.water ? 0 : 0.39 * arc
        bank = -s * 0.26 * bounce
        break
    }
    if (this.breach) y += 1.58 * arc
    this.roll = 0.16 * bank
    if (this.vehicle) {
      this.vehicle.visible = reveal > 0.01
      this.vehicle.scale.setScalar(reveal + 0.09 * Math.sin(reveal * Math.PI))
      this.vehicle.rotation.set(pitch, yaw, bank, 'YXZ')
      this.vehicle.position.set(x, y, z)
    }
    this.rider.rotation.set(pitch, this.mode === 'Scooter' ? 0 : yaw, bank, 'YXZ')
    this.rider.position.copy(this.seat).multiplyScalar(reveal).applyEuler(this.rider.rotation)
    this.rider.position.x += x
    const spring = !this.airEntry && this.vehicle ? 0.67 * Math.sin(Math.PI * reveal) : 0
    this.rider.position.y +=
      y + spring + (this.airEntry && this.water && this.vehicle ? -1.3 * (1 - reveal) : 0)
    this.rider.position.z += z
    this.rider.scale.setScalar(1 - (1 - this.scale) * reveal)
  }
  private trails(t: number) {
    const airborne = this.dropping
    const pose = this.pose
    const bubbles = this.mode === 'Submarine' && !airborne
    for (let i = 0; i < this.streaks.count; i++) {
      const a = i * 2.4 + (this.mode === 'Hovercraft' ? t * tau : 0),
        radius = 1.1 + (i % 4) * 0.374
      const u = (t * (airborne || bubbles ? 3 : 1) + i * 0.618) % 1
      const r = radius * (0.71 + 0.79 * u),
        y = r * Math.sin(a)
      pose.position.set(
        r * Math.cos(a),
        airborne || bubbles ? -2 + u * 6 : 1 + y,
        airborne || bubbles ? y : 2 - 5 * u,
      )
      const width = Math.sin(Math.PI * u) * this.pulse
      if (bubbles) pose.scale.setScalar(0.115 * width)
      else
        pose.scale.set(
          0.028 * width,
          airborne ? width * 0.654 : 0.026 * width,
          airborne ? 0.028 * width : width * 0.735,
        )
      pose.updateMatrix()
      this.streaks.setMatrixAt(i, pose.matrix)
    }
    this.streaks.instanceMatrix.needsUpdate = true
  }
}
