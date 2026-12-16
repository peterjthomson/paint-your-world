import { brushed } from './pigment'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  PersonWalking,
  Bike,
  Scooter,
  CarFront,
  Ship,
  TrainFront,
  Plane,
  ArrowUp,
  ArrowDown,
  Waves,
  createElement,
} from 'lucide'
import { boosting, drifting, get, settings, tell, tool, view, steering, lift, lastLook } from './controls'
import { home, nearest, type Earth, type Street } from './earth'
import { Motion } from './motion'
import { cockpit } from './cockpit'
import { Wake } from './wake'
import type { Paint } from './paint'

const modes = {
  Walk: PersonWalking,
  Bike,
  Scooter,
  Car: CarFront,
  Train: TrainFront,
  Boat: Ship,
  Plane,
  'Jet Ski': Waves,
}
// Pitch, chase distance and focus height. Frame a stretch of the trail
// behind the car and train, and leave space above the pilot for the horizon.
export const framing = {
  Walk: [0.17, 6.5, 1.86],
  Bike: [0.22, 7.1, 1.76],
  Scooter: [0.19, 6.6, 1.64],
  Car: [0.265, 7.65, 1.55],
  Train: [0.345, 10.3, 1.83],
  'Jet Ski': [0.215, 6.5, 1.32],
  Boat: [0.24, 8.6, 1.64],
  Plane: [0.44, 9.8, 2.05],
}
export type Mode = keyof typeof modes
const effect = {
  Walk: '',
  Car: 'Snail trail',
  Train: 'Rail glow',
  Plane: 'Paint spray',
  Boat: 'Colour wake',
  'Jet Ski': 'Jet spray',
  Bike: 'Dotted trail',
  Scooter: 'Star trail',
}
const dark = '#324754',
  gold = '#ffbb36',
  cream = '#fff3ce',
  red = '#e1473e',
  teal = '#1c999e'
const paintwork = brushed(new T.MeshStandardMaterial({ color: red, roughness: 0.42, metalness: 0.07 }))
const materials = new Map<string, T.Material>()
const box = new RoundedBoxGeometry(1, 1, 1, 2, 0.115)
const ball = new T.SphereGeometry(0.5, 24, 16)
const wheel = new T.CylinderGeometry(0.5, 0.5, 1, 24).rotateZ(Math.PI / 2)

// Local +Z is the nose. Keep the fox visible above every open cockpit.
function model(mode: Mode) {
  const group = new T.Group()
  function shape(
    g: T.BufferGeometry,
    color: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    if (color !== 'paint' && !materials.has(color))
      materials.set(color, brushed(new T.MeshStandardMaterial({ color })))
    const m = new T.Mesh(g, color === 'paint' ? paintwork : materials.get(color))
    m.scale.set(w, h, d)
    m.position.set(x, y, z)
    m.castShadow = true
    m.receiveShadow = true
    group.add(m)
    return m
  }
  const axles: T.Group[] = []
  function wheels(track: number, r: number, offset: number, tint = cream) {
    for (const z of [-offset, offset])
      for (const sign of track ? [-1, 1] : [1]) {
        const hub = new T.Group()
        hub.position.set(sign * track, r, z)
        hub.rotation.order = 'YXZ'
        group.add(hub)
        axles.push(hub)
        hub.add(
          shape(wheel, dark, 0, 0, 0, r * 0.66, r * 2, r * 2),
          shape(wheel, tint, 0, 0, 0, r * 0.73, r * 1.38, r * 1.38),
          shape(wheel, teal, 0, 0, 0, r * 0.8, r * 0.6, r * 0.6),
        )
        if (mode === 'Car') {
          for (let i = 0; i < 5; i++) {
            const angle = (i * 2 * Math.PI) / 5
            hub.add(
              shape(
                wheel,
                dark,
                sign * r * 0.366,
                Math.cos(angle) * 0.159,
                Math.sin(angle) * 0.159,
                0.018,
                0.057,
                0.057,
              ),
            )
          }
          hub.add(shape(wheel, gold, sign * r * 0.4, 0, 0, 0.024, 0.109, 0.109))
        }
      }
  }
  const propeller = new T.Group()
  if (mode === 'Car') {
    wheels(0.83, 0.34, 0.86)
    shape(box, 'paint', 0, 0.65, 0, 1.78, 0.68, 2.71)
    shape(box, dark, 0, 0.99, -0.18, 1.29, 0.11, 1.5)
    shape(box, cream, 0, 1.03, 0.87, 1.48, 0.08, 0.92)
    shape(box, dark, 0, 0.69, -1.36, 0.68, 0.26, 0.056)
    shape(box, cream, 0, 0.69, -1.38, 0.61, 0.22, 0.05)
    shape(ball, teal, 0, 0.66, -1.41, 0.105, 0.073, 0.02)
    for (let i = -1; i <= 1; i++)
      shape(ball, teal, i * 0.056, 0.718 - Math.abs(i) * 0.016, -1.41, 0.037, 0.044, 0.02)
    const glass = shape(box, '#86cde7', 0, 1.215, 0.51, 1.48, 0.39, 0.048)
    glass.material = new T.MeshStandardMaterial({
      color: 0x9bdeff,
      roughness: 0.18,
      opacity: 0.4,
      transparent: true,
      depthWrite: false,
    })
    glass.rotation.x = -0.24
    shape(box, cream, 0, 1.405, 0.46, 1.52, 0.048, 0.073)
    for (const s of [-1, 1]) {
      shape(box, cream, 0, 0.46, 1.36 * s, 1.81, 0.16, 0.15)
      shape(ball, '#fff8a6', s * 0.58, 0.83, 1.34, 0.36, 0.32, 0.1)
      shape(box, '#b62a47', s * 0.59, 0.77, -1.34, 0.36, 0.19, 0.14)
      shape(box, cream, s * 0.724, 1.214, 0.51, 0.054, 0.43, 0.065).rotation.x = -0.24
      shape(box, gold, s * 0.695, 0.77, -1.41, 0.083, 0.145, 0.03)
      shape(box, cream, s * 0.896, 0.78, 0, 0.025, 0.115, 2.31)
      shape(ball, teal, s * 0.94, 1.18, 0.45, 0.28, 0.19, 0.19)
    }
  }
  if (mode === 'Bike' || mode === 'Scooter') {
    const bike = mode === 'Bike'
    wheels(0, bike ? 0.36 : 0.18, 0.68)
    shape(box, 'paint', 0, bike ? 0.45 : 0.22, 0, 0.22, 0.14, 1.37)
    shape(box, teal, 0, 0.76, 0.64, 0.09, 1.22, 0.1).rotation.x = -0.09
    shape(box, dark, 0, 1.35, 0.57, 0.89, 0.09, 0.11)
    if (bike) {
      shape(box, dark, 0, 0.89, -0.23, 0.38, 0.15, 0.4)
      shape(box, 'paint', 0, 0.67, -0.18, 0.13, 0.47, 0.13)
      shape(box, 'paint', 0, 0.64, 0.18, 0.14, 0.12, 0.87).rotation.x = -0.48
    }
  }
  if (mode === 'Jet Ski') {
    // Tapered bow, scalloped footwells and a padded saddle.
    shape(ball, dark, 0, 0.19, 0.04, 1.32, 0.69, 2.85)
    shape(ball, cream, 0, 0.33, 0.02, 1.39, 0.42, 2.88)
    shape(ball, 'paint', 0, 0.48, 0.63, 1.33, 0.8, 1.72).rotation.x = 0.2
    shape(box, 'paint', 0, 0.51, -0.42, 0.63, 0.35, 1.43)
    shape(box, dark, 0, 0.7, -0.35, 0.56, 0.19, 1.3)
    shape(ball, teal, 0, 0.76, -0.67, 0.57, 0.17, 0.72)
    shape(box, dark, 0, 0.91, 0.46, 0.22, 0.48, 0.28).rotation.x = -0.45
    shape(box, dark, 0, 1.09, 0.36, 0.93, 0.082, 0.09)
    shape(ball, '#55c9db', 0, 0.99, 0.66, 0.75, 0.42, 0.125).rotation.x = -0.6
    shape(box, dark, 0, 0.27, -1.22, 0.51, 0.28, 0.3)
    for (const side of [-1, 1]) {
      shape(box, gold, side * 0.375, 1.09, 0.36, 0.2, 0.108, 0.11)
      shape(box, teal, side * 0.5, 0.39, -0.45, 0.19, 0.085, 1.26)
      shape(box, gold, side * 0.61, 0.49, 0.56, 0.08, 0.14, 0.75).rotation.x = 0.13
    }
  }
  if (mode === 'Boat') {
    shape(ball, teal, 0, 0.24, 0, 2.16, 1.34, 3.6)
    shape(ball, cream, 0, 0.51, 0, 2.12, 1, 3.52)
    shape(ball, 'paint', 0, 0.61, 0, 2.08, 0.89, 3.45)
    shape(ball, wood, 0, 0.84, 0, 1.73, 0.53, 2.65)
    for (const s of [-1, 1]) shape(ball, gold, s * 0.86, 0.63, -0.79, 0.26, 0.29, 0.31)
  }
  if (mode === 'Plane') {
    shape(ball, 'paint', 0, 0.93, 0, 1.25, 1.31, 3.66)
    shape(ball, dark, 0, 1.4, -0.1, 1.08, 0.41, 1.16)
    shape(box, gold, 0, 0.82, 0.21, 5.68, 0.185, 1.15)
    for (const s of [-1, 1]) {
      shape(box, 'paint', s * 2.48, 0.83, 0.21, 0.55, 0.192, 1.165)
      shape(box, cream, s * 2.07, 0.83, 0.21, 0.13, 0.194, 1.168)
    }
    shape(box, gold, 0, 0.87, -1.44, 2.03, 0.14, 0.71)
    shape(box, 'paint', 0, 1.19, -1.58, 0.15, 0.86, 0.66).rotation.x = -0.31
    shape(box, cream, 0, 1.51, -1.69, 0.16, 0.08, 0.66).rotation.x = -0.31
    for (const s of [-1, 1]) {
      shape(ball, 'paint', s * 2.81, 0.827, 0.21, 0.32, 0.191, 1.13)
      shape(box, red, s * 1.81, 0.914, -0.16, 1.47, 0.011, 0.025)
      shape(box, red, s * 1.08, 0.915, -0.21, 0.02, 0.012, 0.29)
      shape(box, 'paint', s * 0.84, 0.88, -1.44, 0.32, 0.15, 0.72)
      shape(box, cream, s * 0.68, 0.88, -1.44, 0.07, 0.16, 0.72)
      shape(ball, cream, s * 1.39, 0.92, 0.28, 0.49, 0.018, 0.49)
      shape(ball, teal, s * 1.39, 0.932, 0.28, 0.34, 0.018, 0.34)
      shape(ball, cream, s * 1.39, 0.943, 0.28, 0.14, 0.018, 0.14)
      shape(wheel, dark, s * 0.67, 0.29, 0.39, 0.19, 0.53, 0.53)
      shape(wheel, gold, s * 0.67, 0.29, 0.39, 0.2, 0.22, 0.22)
      shape(box, dark, s * 0.53, 0.5, 0.39, 0.086, 0.63, 0.11).rotation.z = s * 0.54
    }
    shape(ball, cream, 0, 0.96, -0.96, 1.11, 1.15, 0.2)
    shape(ball, cream, 0, 0.94, 1.44, 0.91, 0.94, 0.73)
    shape(ball, gold, 0, 0.94, 1.89, 0.38, 0.38, 0.39)
    propeller.position.set(0, 0.94, 1.86)
    const blade = shape(ball, dark, 0, 0, 0, 0.162, 2.18, 0.08)
    blade.material = new T.MeshBasicMaterial({
      color: dark,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    })
    blade.castShadow = false
    const blur = new T.Mesh(
      new T.RingGeometry(0.29, 1.08, 64),
      new T.MeshBasicMaterial({
        color: cream,
        transparent: true,
        opacity: 0.07,
        depthWrite: false,
        side: T.DoubleSide,
      }),
    )
    propeller.add(blade, blur)
    group.add(propeller)
  }
  if (mode === 'Train') {
    wheels(0.65, 0.37, 1.04, red)
    shape(box, dark, 0, 0.53, 0, 1.72, 0.32, 3.5)
    shape(box, 'paint', 0, 0.99, -0.7, 1.72, 0.96, 1.87)
    shape(box, cream, 0, 1.43, -0.7, 1.76, 0.13, 1.91)
    shape(box, teal, 0, 1.09, 0.95, 1.38, 1.1, 1.53)
    shape(box, dark, 0, 1.96, 1.24, 0.49, 0.71, 0.5)
    shape(box, gold, 0, 2.31, 1.24, 0.64, 0.19, 0.63)
    shape(ball, '#fffaac', 0, 1.15, 1.69, 0.44, 0.45, 0.19)
    shape(box, red, 0, 0.71, -1.72, 1.98, 0.26, 0.31)
    for (const s of [-1, 1]) {
      shape(box, gold, s * 0.79, 1.91, 0.1, 0.093, 1.09, 0.12)
      shape(ball, '#ffed86', s * 0.61, 1.16, -1.63, 0.28, 0.28, 0.14)
    }
  }
  return { group, propeller, axles }
}
const wood = '#9c5831'

function yawFor(dir: T.Vector2) {
  return Math.atan2(-dir.x, -dir.y)
}
function tangent(segment: Street) {
  return segment.b.clone().sub(segment.a).normalize()
}

export class Rides {
  mode: Mode = 'Walk'
  painting = true
  private vehicles = new Map<Mode, ReturnType<typeof model>>()
  private track?: Street
  private direction = 1
  private railway = false
  private heading = 0
  altitude = 0
  motion = new Motion()
  get velocity() {
    return Math.abs(this.motion.speed)
  }
  private wake: Wake
  private panel = cockpit()
  get pilot() {
    return this.panel.group.visible
  }
  private setPilot(enabled: boolean) {
    this.panel.group.visible = enabled
    this.rider.visible = !enabled
    get('pilot').setAttribute('aria-pressed', String(enabled))
    get('pilot').title = enabled ? 'Chase view (V)' : 'Pilot view (V)'
    if (this.mode === 'Plane') {
      view.yaw = this.heading
      view.pitch = this.cruising ? 0.19 : framing.Plane[0]
    }
  }
  // Camera is just aft of the dials, looking along local +Z.
  pilotView(camera: T.PerspectiveCamera) {
    const offset = view.yaw - this.heading
    const yaw = Math.atan2(Math.sin(offset), Math.cos(offset))
    const pitch = view.pitch - (this.cruising ? 0.19 : framing.Plane[0])
    camera.position.set(0, 2.08, -0.32).applyQuaternion(this.player.quaternion).add(this.p)
    camera.quaternion.copy(this.player.quaternion)
    camera.rotateY(Math.PI + T.MathUtils.clamp(yaw, -1.65, 1.65))
    camera.rotateX(-0.18 - T.MathUtils.clamp(pitch, -0.43, 0.69))
  }
  private rollTime = 0
  private rollSide = 1
  get rolling() {
    return this.rollTime > 0
  }
  private flightY = 0
  private aimHeight = 12
  bank = 0
  climb = 0
  get cruising() {
    return this.mode === 'Plane' && this.aimHeight > 32
  }
  get canSpray() {
    return this.mode !== 'Plane' || (!this.cruising && this.altitude < 38)
  }
  private setHeight(height: number) {
    const was = this.cruising
    this.aimHeight = T.MathUtils.clamp(height, 10, 320)
    if (was !== this.cruising) {
      view.pitch = this.cruising ? 0.19 : framing.Plane[0]
      this.refresh()
    }
  }
  private rails = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshLambertMaterial(), 96)
  private railLines = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshBasicMaterial({ color: '#ffffff' }),
    20,
  )
  private ring = new T.Mesh(
    new T.RingGeometry(0.69, 1, 48),
    new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0.27,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
    }),
  )
  private railGlow = new T.PointLight(0xffffff, 0, 9, 1.2)
  private buttons = new Map<Mode, HTMLButtonElement>()
  private world!: Earth
  private p: T.Vector3
  constructor(
    private player: T.Group,
    private rider: T.Group,
    private paint: Paint,
    scene: T.Scene,
    private launch: () => void,
  ) {
    this.wake = new Wake(scene)
    player.add(this.panel.group)
    get('pilot').onclick = () => {
      if (this.mode === 'Plane') this.setPilot(!this.pilot)
    }
    get('roll').onclick = () => {
      if (this.mode !== 'Plane' || this.rolling) return
      this.rollSide = this.motion.turn < 0 ? -1 : 1
      this.rollTime = 1.2
    }
    this.p = player.position
    this.railLines.frustumCulled = false
    this.railLines.count = 0
    this.rails.frustumCulled = false
    this.rails.count = 0
    this.ring.rotation.x = -Math.PI / 2
    this.ring.visible = false
    scene.add(this.rails, this.railGlow, this.ring, this.railLines)
    for (const name of Object.keys(modes) as Mode[]) {
      const button = document.createElement('button')
      button.title = name
      button.setAttribute('aria-label', name)
      button.append(createElement(modes[name]))
      button.onclick = () => this.choose(name)
      this.buttons.set(name, button)
      get('modes').append(button)
    }
    get('toggleRide').onclick = () => get('transport').classList.toggle('expanded')
    get('cruise').onclick = () => {
      if (this.mode !== 'Plane') return
      this.setHeight(this.cruising ? 12 : 155)
      tell(this.cruising ? 'Flying high · E to climb, Q to descend' : 'Coming down for a paint run')
    }
    get('flow').onclick = () => {
      this.painting = !(this.painting && settings.tool === 'trail')
      if (this.painting) tool('trail')
      this.refresh()
      this.paint.stopTrail()
    }
    this.refresh()
  }
  bind(earth: Earth) {
    this.world = earth
    this.mode = 'Walk'
    this.choose('Walk')
  }
  private refresh() {
    for (const [name, button] of this.buttons) button.setAttribute('aria-pressed', String(this.mode === name))
    get('handling').hidden = this.mode === 'Walk'
    get('tools').hidden = this.mode === 'Walk'
    get('lifeDock').hidden = this.mode !== 'Walk'
    if (this.mode !== 'Walk') get('doorAction').hidden = true
    get('drift').hidden = this.mode !== 'Car' && this.mode !== 'Jet Ski'
    get('pilot').hidden = this.mode !== 'Plane'
    get('roll').hidden = this.mode !== 'Plane'
    get('toggleRide').replaceChildren(createElement(modes[this.mode]), this.mode)
    get('flow').hidden = this.mode === 'Walk' || !this.canSpray
    get('cruise').hidden = this.mode !== 'Plane'
    get('cruise').replaceChildren(
      createElement(this.cruising ? ArrowDown : ArrowUp),
      this.cruising ? 'Paint run' : 'Fly high',
    )
    const active = this.painting && settings.tool === 'trail' && this.canSpray
    get('flow').replaceChildren(createElement(Waves), effect[this.mode] + (active ? ' on' : ' off'))
    get('flow').setAttribute('aria-pressed', String(active))
  }
  choose(name: Mode) {
    if (!this.world) return
    const p = this.p
    if (name === 'Jet Ski' && !this.world.inWater(new T.Vector2(p.x, p.z), true)) {
      // From the starter village go straight to the harbour. Elsewhere
      // stay local and look for an open stretch of water near the player.
      const origin = new T.Vector2(p.x, p.z)
      let launch: T.Vector2 | undefined
      for (let radius = 8; radius <= 140 && !launch; radius += 8) {
        for (let angle = 0; angle < 2 * Math.PI; angle += Math.PI / 12) {
          const point = origin
            .clone()
            .add(new T.Vector2(Math.cos(angle), Math.sin(angle)).multiplyScalar(radius))
          if (
            this.world.inWater(point, true) &&
            !this.world.blocked(point) &&
            this.world.ground(point.x, point.y) !== undefined
          ) {
            launch = point
            view.yaw = yawFor(point.clone().sub(origin))
            break
          }
        }
      }
      if (!launch) {
        get('transport').classList.remove('expanded')
        if (this.world.project(home).distanceTo(origin) < 1500) this.launch()
        else tell('Find open water or choose Harbour on the map')
        return
      }
      p.x = launch.x
      p.z = launch.y
    }
    if (this.mode === 'Plane' && name !== 'Plane' && this.world.blocked(new T.Vector2(p.x, p.z))) {
      const point = this.world.landing(new T.Vector2(p.x, p.z))
      if (this.world.blocked(point)) {
        tell('Fly over an open spot to land')
        return
      }
      p.x = point.x
      p.z = point.y
    }
    this.paint.stopTrail()
    if (this.pilot) this.setPilot(false)
    this.mode = name
    this.motion = new Motion()
    this.wake.clear()
    this.rollTime = 0
    this.aimHeight = 12
    this.altitude = name === 'Plane' ? 12 : 0
    this.climb = this.bank = 0
    this.player.rotation.set(0, this.player.rotation.y, 0, 'YXZ')
    this.track = undefined
    this.rails.count = 0
    this.railLines.count = 0
    this.ring.visible = false
    this.railGlow.intensity = 0
    for (const { group } of this.vehicles.values()) group.visible = false
    get('transport').classList.remove('expanded')
    const walking = name === 'Walk'
    if (walking) tool('trail')
    this.rider.scale.setScalar(
      walking ? 1 : name === 'Car' || name === 'Plane' || name === 'Boat' ? 0.72 : 0.84,
    )
    this.rider.position.set(
      0,
      { Walk: 0, Bike: 0.5, Scooter: 0.24, Car: 0.69, Train: 1.12, Boat: 0.64, Plane: 1.04, 'Jet Ski': 0.51 }[
        name
      ],
      name === 'Train' ? -0.65 : name === 'Bike' || name === 'Jet Ski' ? -0.17 : 0,
    )
    p.y = (this.world.floor(p.x, p.z) ?? p.y) + this.altitude
    this.flightY = p.y
    view.pitch = framing[name][0]
    view.distance = framing[name][1]
    this.heading = view.yaw
    if (!walking) {
      if (!this.vehicles.has(name)) {
        const vehicle = model(name)
        this.vehicles.set(name, vehicle)
        this.player.add(vehicle.group)
      }
      this.vehicles.get(name)!.group.visible = true
      const start = new T.Vector2(p.x, p.z)
      const route = nearest(start, this.world.tracks)
      this.railway = name === 'Train' && !!route.road && route.distance < 90
      const path = this.railway
        ? route
        : nearest(
            start,
            this.world.streets.filter((s) => !s.path),
          )
      if (
        path.road &&
        name !== 'Plane' &&
        name !== 'Boat' &&
        name !== 'Jet Ski' &&
        (name === 'Train' ? path.distance < 90 : path.distance < (name === 'Car' ? 18 : 5))
      ) {
        const dir = tangent(path.road)
        this.direction = dir.dot(new T.Vector2(-Math.sin(view.yaw), -Math.cos(view.yaw))) >= 0 ? 1 : -1
        this.heading = yawFor(dir.multiplyScalar(this.direction))
        if (name === 'Car') {
          const lane = path.point
            .clone()
            .addScaledVector(new T.Vector2(dir.y, -dir.x), path.road.width * 0.22)
          if (!this.world.blocked(lane)) p.set(lane.x, this.world.floor(lane.x, lane.y) ?? p.y, lane.y)
        }
        if (name === 'Train') {
          this.track = path.road
          p.set(path.point.x, this.world.floor(path.point.x, path.point.y) ?? p.y, path.point.y)
        }
        view.yaw = this.heading
      }
      this.player.rotation.y = this.heading + Math.PI
      tool('trail')
      const message =
        name === 'Train'
          ? this.railway
            ? 'Following the railway'
            : this.track
              ? 'Magic rails follow the street'
              : 'Magic rails · Steer with A and D'
          : name === 'Plane'
            ? 'C to fly high · E to climb · Q to descend'
            : name === 'Car' || name === 'Jet Ski'
              ? 'Hold Drift through a turn · Release on gold for a boost'
              : effect[name] + ' · Space turns paint on or off'
      tell(message, 3000)
    }
    this.refresh()
  }
  private follow(distance: number) {
    const p = new T.Vector2(this.p.x, this.p.z)
    if (!this.track) return p
    const sign = Math.sign(distance) || 1
    let left = Math.abs(distance)
    for (let attempts = 0; attempts < 6 && left > 0.0001; attempts++) {
      const dir = tangent(this.track).multiplyScalar(this.direction * sign)
      const end = this.direction * sign > 0 ? this.track.b : this.track.a
      const step = Math.min(p.distanceTo(end), left)
      p.addScaledVector(dir, step)
      left -= step
      if (left <= 0.0001) break
      let best = -0.95,
        next: Street | undefined,
        facing = 1
      for (const road of this.railway ? this.world.tracks : this.world.streets) {
        if (road.path || road.a.equals(road.b)) continue
        const reverse = road.b.distanceTo(end) < 0.6
        if (!reverse && road.a.distanceTo(end) > 0.6) continue
        const score = tangent(road).dot(dir) * (reverse ? -1 : 1)
        if (score > best) {
          best = score
          next = road
          facing = reverse ? -1 : 1
        }
      }
      if (!next) {
        if (step > 0) tell('End of the line! Reverse to go back.')
        break
      }
      p.copy(facing > 0 ? next.a : next.b)
      this.track = next
      this.direction = facing * sign
      const heading = yawFor(tangent(next).multiplyScalar(this.direction))
      view.yaw += heading - this.heading
      this.heading = heading
    }
    return p
  }
  private tracks(time: number, active: boolean) {
    const world = this.world,
      p = this.p
    const tint = new T.Color(settings.color)
    const matrix = new T.Matrix4(),
      mesh = this.rails
    mesh.count = 0
    this.railLines.count = 0
    const dir = new T.Vector2(-Math.sin(this.heading), -Math.cos(this.heading))
    const phase = this.track ? new T.Vector2(p.x - this.track.a.x, p.z - this.track.a.y).dot(dir) % 1 : 0
    for (let i = -8; i < 23; i++) {
      const center = new T.Vector2(p.x, p.z).addScaledVector(dir, i - phase)
      if (this.track) {
        const near = nearest(center, this.railway ? world.tracks : world.streets)
        if (near.distance > 1.2) continue
        center.copy(near.point)
      }
      for (const side of [-1, 0, 1]) {
        const x = center.x - dir.y * side * 0.64,
          z = center.y + dir.x * side * 0.64
        const y = world.floor(x, z)
        if (y === undefined) continue
        matrix
          .makeRotationY(this.heading)
          .scale(side ? new T.Vector3(0.115, 0.096, 1.06) : new T.Vector3(1.96, 0.05, 0.24))
        matrix.setPosition(x, y + (side ? 0.095 : 0.04), z)
        mesh.setMatrixAt(mesh.count, matrix)
        if (active && side && i <= 1) {
          matrix
            .makeRotationY(this.heading)
            .scale(new T.Vector3(0.055, 0.026, 1.055))
            .setPosition(x, y + 0.152, z)
          this.railLines.setMatrixAt(this.railLines.count++, matrix)
        }
        mesh.setColorAt(
          mesh.count++,
          side ? (active && i <= 1 ? tint : new T.Color('#627081')) : new T.Color('#8e6655'),
        )
      }
    }
    this.railLines.instanceMatrix.needsUpdate = true
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    this.railGlow.color.copy(tint)
    this.railGlow.position.copy(p).y += 1.8
    this.railGlow.intensity = active ? 48 : 0
    this.ring.visible = active
    this.ring.position.copy(p).y += 0.13
    this.ring.material.color.copy(tint)
    this.ring.scale.setScalar(1.3 + ((time * 4) % 3.6))
  }
  update(dt: number, time: number) {
    const { mode, world, p, motion } = this
    const input = steering()
    const train = mode === 'Train',
      guided = train && this.track
    const plane = mode === 'Plane',
      ski = mode === 'Jet Ski'
    const previousSpeed = motion.speed
    const yaw = motion.step(mode, dt, -input.y, input.x, boosting(), drifting())
    if (!guided) this.heading += yaw
    view.yaw += yaw
    if (motion.speed && !guided && performance.now() - lastLook > 1400) {
      const offset = this.heading + motion.slip * 0.74 - view.yaw
      view.yaw += Math.atan2(Math.sin(offset), Math.cos(offset)) * (1 - Math.exp(-5 * dt))
    }

    const course = this.heading + motion.slip
    const distance = motion.speed * dt
    const step = new T.Vector2(-Math.sin(course), -Math.cos(course))
    const next = new T.Vector2(p.x, p.z)
    if (guided) next.copy(this.follow(distance))
    else if (plane) next.addScaledVector(step, distance)
    else {
      // Even at full boost on a slow device, test the whole path for walls.
      const steps = Math.ceil(Math.abs(distance) / 0.45)
      for (let i = 0; i < steps; i++) {
        const trial = next.clone().addScaledVector(step, distance / steps)
        if (world.blocked(trial) || (ski && !world.inWater(trial, true))) break
        next.copy(trial)
      }
    }
    const ground = world.floor(next.x, next.y)
    const moving = ground !== undefined && Math.hypot(next.x - p.x, next.y - p.z) > 0.0001
    if (moving) p.set(next.x, ground, next.y)
    else if (distance) motion.stop()

    const pace = Math.min(motion.pace, 1)
    if (plane) {
      const vertical = lift()
      if (vertical) this.setHeight(this.aimHeight + vertical * dt * 46)
      const here = new T.Vector2(p.x, p.z)
      const floor = ground ?? world.floor(p.x, p.z) ?? this.flightY - this.altitude
      const height = world.obstacle(here)?.height ?? 0
      let target = Math.max(this.aimHeight, height + 4)
      const reach = Math.max(20, this.velocity * 1.1)
      step.multiplyScalar(Math.sign(distance))
      for (let i = 2; i <= reach && moving; i += 2) {
        const ahead = here.clone().addScaledVector(step, i)
        const roof = world.obstacle(ahead)
        if (roof || (this.altitude < 60 && i % 6 === 0)) {
          const rise = (world.ground(ahead.x, ahead.y) ?? floor) - floor
          target = Math.max(target, rise + (roof?.height ?? 0) + 6 - i * 0.6)
        }
      }
      // Ease world height towards the desired clearance. Following each
      // terrain sample directly would shake the plane over hills and piers.
      const climb = T.MathUtils.clamp((floor + target - this.flightY) * 3, -58, 58)
      this.flightY = Math.max(floor + Math.max(6, height + 3), this.flightY + climb * dt)
      this.altitude = this.flightY - floor
      this.bank = motion.turn * (0.26 + pace * 0.68)
      this.climb = T.MathUtils.damp(this.climb, -climb * 0.007, 4, dt)
      this.rollTime = Math.max(0, this.rollTime - dt)
      const progress = T.MathUtils.smootherstep(this.rollTime, 0, 1.2)
      this.player.rotation.z = this.bank - this.rollSide * Math.PI * 2 * progress
      this.player.rotation.x = this.climb
      if (this.pilot) this.panel.update(this.velocity, this.altitude, this.player.rotation.z)
      // Lift into the roll, leaving the camera level with the horizon.
      p.y = this.flightY + Math.sin(time * 2) * 0.14 + 2.1 * Math.sin(progress * Math.PI)
      this.vehicles.get(mode)!.propeller.rotation.z += dt * (23 + this.velocity * 0.9)
    } else {
      const water = ski || mode === 'Boat'
      const lean = ski ? 0.54 : mode === 'Boat' ? 0.19 : mode === 'Car' ? -0.072 : train ? 0 : 0.31
      this.bank = T.MathUtils.damp(this.bank, motion.turn * pace * lean, 8, dt)
      this.player.rotation.z = this.bank
      if (mode === 'Car') {
        const dx = Math.sin(this.heading),
          dz = Math.cos(this.heading)
        const slope = (x: number, z: number) =>
          Math.atan2((world.floor(p.x + x, p.z + z) ?? p.y) - (world.floor(p.x - x, p.z - z) ?? p.y), 2)
        const pitch = slope(dx, dz)
        const roll = slope(-dz, dx)
        const acceleration = T.MathUtils.clamp((motion.speed - previousSpeed) / Math.max(dt, 0.001), -20, 20)
        this.player.rotation.x = T.MathUtils.damp(
          this.player.rotation.x,
          pitch - acceleration * 0.002,
          10,
          dt,
        )
        this.player.rotation.z += roll
        for (const hub of this.vehicles.get(mode)!.axles) {
          // Counter-steer as the back steps out. Keep the tyres on the
          // road while the body leans on its suspension.
          hub.rotation.y = hub.position.z > 0 ? motion.slip * 0.73 - motion.turn * 0.41 : 0
          hub.rotation.x += distance / 0.34
          hub.position.y =
            0.34 - this.bank * hub.position.x + (this.player.rotation.x - pitch) * hub.position.z
        }
      }
      if (water) {
        this.player.rotation.x = -pace * 0.12 + Math.sin(time * 5) * 0.036
        p.y = (ground ?? world.floor(p.x, p.z) ?? 0) + Math.sin(time * 4) * 0.052 + pace * 0.085
      }
    }
    this.player.rotation.y = this.heading + Math.PI
    paintwork.color.set(settings.color)
    const active = this.painting && settings.tool === 'trail' && this.canSpray
    if (get('flow').getAttribute('aria-pressed') !== String(active) || get('flow').hidden === this.canSpray)
      this.refresh()
    if (train) this.tracks(time, active)
    if (active && moving)
      this.paint.drive(mode, plane || guided ? this.heading : course, dt, !!input.y || motion.boost)
    else this.paint.stopTrail()
    this.wake.update(this.player, mode, motion, this.rolling, dt)
    get('boost').classList.toggle('engaged', motion.boost)
    get('drift').classList.toggle('engaged', motion.drift)
    get('drift').classList.toggle('ready', motion.charge >= 1)
    get('roll').classList.toggle('engaged', this.rolling)
  }
}
