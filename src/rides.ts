import { brushed } from './pigment'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  PersonWalking,
  Tractor,
  Fan,
  Fish,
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
import {
  boosting,
  drifting,
  get,
  settings,
  tell,
  tool,
  view,
  steering,
  lift,
  transportMenu,
} from './controls'
import { home, nearest, type Earth, type Street } from './earth'
import { Transfer } from './transfer'
import { Foot } from './foot'
import { Motion } from './motion'
import { cockpit } from './cockpit'
import { tugboat } from './tugboat'
import { Wake } from './wake'
import type { Weather } from './weather'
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
  'Quad bike': Tractor,
  Hovercraft: Fan,
  Submarine: Fish,
}
// Pitch, chase distance and focus height. Frame a stretch of the trail
// behind the car and train, and leave space above the pilot for the horizon.
export const framing = {
  'Quad bike': [0.24, 6.9, 1.6],
  Hovercraft: [0.28, 8.6, 1.53],
  Submarine: [0.14, 8.3, 1.16],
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
  'Quad bike': 'Tyre prints',
  Hovercraft: 'Fan wash',
  Submarine: 'Bubbles',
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
  const wings: { side: number; hinge: T.Group; tip: T.Object3D }[] = []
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
  if (mode === 'Quad bike') {
    wheels(0.69, 0.37, 0.78, gold)
    for (const hub of axles) {
      for (let j = 0; j < 12; j++) {
        const a = (j * Math.PI) / 6
        const tread = shape(box, '#1d2c39', 0, 0.358 * Math.cos(a), 0.358 * Math.sin(a), 0.34, 0.054, 0.118)
        tread.rotation.x = a
        hub.add(tread)
      }
    }
    shape(box, dark, 0, 0.43, 0, 1, 0.36, 1.93)
    shape(box, 'paint', 0, 0.664, 0.012, 1.13, 0.424, 2.04)
    shape(box, wood, 0, 0.923, -0.19, 0.67, 0.189, 1.13)
    shape(box, cream, 0, 0.94, 0.67, 0.739, 0.24, 0.739).rotation.x = 0.16
    shape(box, dark, 0, 1.15, 0.628, 0.112, 0.499, 0.131).rotation.x = -0.27
    shape(box, dark, 0, 1.39, 0.536, 1.23, 0.1, 0.105)
    for (const side of [-1, 1]) {
      for (const z of [-0.77, 0.77]) {
        shape(box, 'paint', side * 0.59, 0.81, z, 0.628, 0.15, 0.91).rotation.x = z * 0.11
        shape(box, cream, side * 0.865, 0.829, z, 0.05, 0.07, 0.73).rotation.x = z * 0.11
      }
      shape(ball, cream, side * 0.322, 0.676, 1.014, 0.34, 0.25, 0.121)
      shape(box, dark, side * 0.438, 0.99, -0.936, 0.075, 0.35, 0.075)
      shape(box, '#ff6340', side * 0.368, 0.726, -1.037, 0.234, 0.122, 0.07)
      shape(box, dark, side * 0.425, 0.465, -1.09, 0.19, 0.17, 0.245)
      shape(box, teal, side * 0.51, 1.39, 0.536, 0.231, 0.129, 0.13)
    }
    shape(box, dark, 0, 1.12, -0.94, 1.14, 0.083, 0.062)
    shape(box, gold, 0, 0.628, -1.08, 0.379, 0.186, 0.066)
  }
  if (mode === 'Hovercraft') {
    for (let j = 0; j < 3; j++)
      shape(ball, j === 1 ? '#51636a' : '#293748', 0, 0.28 + j * 0.129, 0, 2.83, 0.61, 3.97)
    shape(ball, cream, 0, 0.66, 0.03, 2.64, 0.44, 3.73)
    shape(ball, 'paint', 0, 0.79, 0.04, 2.57, 0.42, 3.62)
    shape(ball, dark, 0, 0.962, 0.25, 1.7, 0.26, 2.13)
    shape(box, teal, 0, 1.17, 1.03, 1.27, 0.5, 0.13).rotation.x = -0.38
    shape(box, cream, 0, 1.44, 0.91, 1.32, 0.073, 0.111)
    for (const s of [-1, 1]) {
      shape(ball, gold, s * 1.095, 0.864, 0.08, 0.21, 0.16, 1.644)
      shape(box, cream, s * 0.852, 1.11, -1.008, 0.102, 0.862, 0.161).rotation.z = s * 0.315
      shape(ball, '#ff7660', s * 0.806, 0.731, -1.395, 0.286, 0.185, 0.183)
    }
    shape(new T.TorusGeometry(0.694, 0.115, 10, 48), dark, 0, 1.53, -1.188, 1, 1, 1.6)
    shape(new T.TorusGeometry(0.693, 0.041, 8, 48), gold, 0, 1.53, -1.359, 1, 1, 1)
    propeller.position.set(0, 1.53, -1.19)
    group.add(propeller)
    for (let j = 0; j < 3; j++) {
      const blade = shape(box, cream, 0, 0, 0, 1.184, 0.121, 0.06)
      blade.rotation.z = (j * Math.PI) / 3
      propeller.add(blade)
    }
    shape(ball, 'paint', 0, 1.53, -1.263, 0.364, 0.364, 0.405)
  }
  if (mode === 'Submarine') {
    const brass = '#edac42',
      deep = '#183851'
    shape(ball, gold, 0, 0.67, 0, 2.12, 1.89, 4.08)
    shape(ball, 'paint', 0, 0.35, 0, 2.095, 1.49, 3.96)
    for (const s of [-1, 1]) {
      shape(ball, brass, s * 0.95, 0.58, -0.19, 0.46, 0.61, 2.1)
      shape(ball, teal, s * 1.1, 0.615, -0.16, 0.226, 0.393, 1.76)
      shape(ball, cream, s * 0.986, 0.662, 0.685, 0.34, 0.341, 0.241)
      shape(box, teal, s * 0.918, 0.64, -1.341, 1.237, 0.145, 0.71).rotation.y = s * 0.3
      shape(ball, gold, s * 1.43, 0.642, -1.46, 0.238, 0.231, 0.706)
      shape(box, teal, s * 0.632, 1.084, -1.221, 0.166, 1, 0.697).rotation.z = -s * 0.344
      shape(ball, cream, s * 0.79, 1.53, -1.224, 0.247, 0.239, 0.697)
      for (const z of [-0.921, -0.31, 0.31]) {
        const x = (0.966 - z * z * 0.1) * s
        shape(wheel, deep, x, 1.045, z, 0.135, 0.484, 0.484)
        shape(wheel, cream, x + s * 0.07, 1.045, z, 0.077, 0.366, 0.366)
        shape(wheel, teal, x + s * 0.12, 1.045, z, 0.05, 0.29, 0.29)
      }
    }
    shape(ball, deep, 0, 1.339, 0.127, 1.871, 0.5, 2.131)
    const canopy = shape(ball, teal, 0, 1.578, 0.147, 1.78, 1.97, 1.948)
    canopy.material = new T.MeshPhongMaterial({
      color: 0x82e6ef,
      shininess: 56,
      transparent: true,
      opacity: 0.218,
      depthWrite: false,
    })
    shape(new T.TorusGeometry(0.869, 0.054, 8, 48), brass, 0, 1.521, 0.16, 1, 1.08, 1).rotation.x =
      Math.PI / 2
    shape(box, brass, -0.61, 1.66, -0.82, 0.149, 1.44, 0.149)
    shape(box, gold, -0.61, 2.342, -0.652, 0.211, 0.208, 0.53)
    shape(ball, cream, -0.61, 2.35, -0.368, 0.162, 0.164, 0.085)
    shape(new T.TorusGeometry(0.498, 0.087, 9, 40), deep, 0, 0.612, -1.913, 1, 1, 1.6)
    propeller.position.set(0, 0.61, -1.94)
    group.add(propeller)
    for (let j = 0; j < 3; j++) {
      const blade = shape(ball, brass, 0, 0, 0, 0.132, 0.816, 0.1)
      blade.rotation.z = (j * Math.PI) / 3
      propeller.add(blade)
    }
    shape(ball, cream, 0, 0.61, -1.98, 0.253, 0.253, 0.246)
  }
  const steam = mode === 'Boat' ? tugboat(group, paintwork) : undefined
  if (mode === 'Plane') {
    shape(ball, 'paint', 0, 0.93, 0, 1.25, 1.31, 3.66)
    shape(ball, dark, 0, 1.4, -0.1, 1.08, 0.41, 1.16)
    shape(box, gold, 0, 0.87, -1.44, 2.03, 0.14, 0.71)
    shape(box, 'paint', 0, 1.19, -1.58, 0.15, 0.86, 0.66).rotation.x = -0.31
    shape(box, cream, 0, 1.51, -1.69, 0.16, 0.08, 0.66).rotation.x = -0.31
    for (const s of [-1, 1]) {
      // Hinge each wing inside the fuselage. Move the livery and the
      // vapour source with it, leaving the landing gear fixed.
      const hinge = new T.Group()
      hinge.position.set(s * 0.4, 0.82, 0)
      group.add(hinge)
      hinge.attach(shape(box, gold, s * 1.62, 0.82, 0.21, 2.44, 0.185, 1.15))
      hinge.attach(shape(box, 'paint', s * 2.48, 0.83, 0.21, 0.55, 0.192, 1.165))
      hinge.attach(shape(box, cream, s * 2.07, 0.83, 0.21, 0.13, 0.194, 1.168))
      hinge.attach(shape(ball, 'paint', s * 2.81, 0.827, 0.21, 0.32, 0.191, 1.13))
      hinge.attach(shape(box, red, s * 1.81, 0.914, -0.16, 1.47, 0.011, 0.025))
      hinge.attach(shape(box, red, s * 1.08, 0.915, -0.21, 0.02, 0.012, 0.29))
      hinge.attach(shape(ball, cream, s * 1.39, 0.92, 0.28, 0.49, 0.018, 0.49))
      hinge.attach(shape(ball, teal, s * 1.39, 0.932, 0.28, 0.34, 0.018, 0.34))
      hinge.attach(shape(ball, cream, s * 1.39, 0.943, 0.28, 0.14, 0.018, 0.14))
      const tip = new T.Object3D()
      tip.position.set(s * 2.41, 0.02, -0.26)
      hinge.add(tip)
      wings.push({ side: s, hinge, tip })

      shape(box, 'paint', s * 0.84, 0.88, -1.44, 0.32, 0.15, 0.72)
      shape(box, cream, s * 0.68, 0.88, -1.44, 0.07, 0.16, 0.72)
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
  return { group, propeller, axles, wings, steam }
}
const wood = '#9c5831'

function yawFor(dir: T.Vector2) {
  return Math.atan2(-dir.x, -dir.y)
}
function tangent(segment: Street) {
  return segment.b.clone().sub(segment.a).normalize()
}

const cruiseHeight = 155
export type Flight = { height: number; speed: number }

export class Rides {
  mode: Mode = 'Walk'
  painting = false
  readonly transfer: Transfer
  readonly foot = new Foot()
  depth = 0
  private targetDepth = 0
  get submerged() {
    return this.mode === 'Submarine' && this.depth > 1.8
  }
  private vehicles = new Map<Mode, ReturnType<typeof model>>()
  private track?: Street
  private direction = 1
  private railway = false
  private heading = 0
  get chaseHeading() {
    return this.mode === 'Walk' ? this.player.rotation.y - Math.PI : this.heading + this.motion.slip * 0.74
  }
  get lookingFromTrain() {
    return !!this.track && Math.abs(this.motion.turn) > 0.01
  }
  altitude = 0
  motion = new Motion()
  private fallSpeed = 0
  get velocity() {
    return this.transfer.dropping ? this.fallSpeed : Math.abs(this.motion.speed)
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
    private launch: (watercraft: 'Jet Ski' | 'Submarine', flight?: Flight) => void,
  ) {
    this.transfer = new Transfer(player, rider)
    this.wake = new Wake(scene)
    player.add(this.panel.group)
    get('pilot').onclick = () => {
      if (this.mode === 'Plane') {
        this.transfer.reset()
        this.setPilot(!this.pilot)
      }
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
      const caption = document.createElement('span')
      caption.textContent = name
      button.append(createElement(modes[name]), caption)
      button.onclick = () => {
        if (this.mode === name) transportMenu(false)
        else this.choose(name)
      }
      this.buttons.set(name, button)
      get('modes').append(button)
    }
    get('cruise').onclick = () => {
      if (this.mode === 'Submarine') {
        this.targetDepth = this.targetDepth > 0 ? 0 : 12
        this.refresh()
        return
      }
      if (this.mode !== 'Plane') return
      this.setHeight(this.cruising ? 12 : cruiseHeight)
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
  bind(earth: Earth, arrival: 'Walk' | 'Plane') {
    this.world = earth
    // Arrive already mounted. Do not play a takeoff or carry the old
    // vehicle's speed, steering, cockpit or parachute across the map.
    this.mode = arrival
    this.heading = view.yaw
    this.motion.stop()
    this.choose(arrival)
    if (arrival === 'Plane') {
      this.setHeight(cruiseHeight)
      const height = earth.obstacle(new T.Vector2(this.p.x, this.p.z))?.height ?? 0
      this.altitude = Math.max(cruiseHeight, height + 6)
      this.flightY = this.p.y = (earth.floor(this.p.x, this.p.z) ?? 0) + this.altitude
    }
  }
  private refresh() {
    for (const [name, button] of this.buttons) button.setAttribute('aria-pressed', String(this.mode === name))
    get('handling').hidden = this.mode === 'Walk'
    get('jump').hidden = this.mode !== 'Walk'
    get('tools').hidden = this.mode === 'Walk'
    get('lifeDock').hidden = this.mode !== 'Walk'
    if (this.mode !== 'Walk') get('doorAction').hidden = true
    get('drift').hidden = !['Car', 'Jet Ski', 'Quad bike', 'Hovercraft'].includes(this.mode)
    get('pilot').hidden = this.mode !== 'Plane'
    get('roll').hidden = this.mode !== 'Plane'
    get('rideName').textContent = this.mode
    get('flow').hidden = this.mode === 'Walk' || !this.canSpray
    const sub = this.mode === 'Submarine'
    get('cruise').hidden = this.mode !== 'Plane' && !sub
    get('cruise').title = sub ? 'Surface or dive (C)' : 'Change flying height (C)'
    get('cruise').replaceChildren(
      createElement((sub ? this.targetDepth === 0 : this.cruising) ? ArrowDown : ArrowUp),
      sub ? (this.targetDepth ? 'Surface' : 'Dive') : this.cruising ? 'Paint run' : 'Fly high',
    )
    const active = this.painting && settings.tool === 'trail' && this.canSpray
    get('flow').replaceChildren(createElement(Waves), effect[this.mode] + (active ? ' on' : ' off'))
    get('flow').setAttribute('aria-pressed', String(active))
  }
  choose(name: Mode, flight?: Flight) {
    if (!this.world) return
    const p = this.p
    const from = this.mode
    const carried = flight?.speed ?? this.motion.speed
    const turn = this.motion.turn
    // During a camera catch-up, carry the actual course into the next ride.
    let departure = !flight && Math.abs(carried) > 2 ? this.chaseHeading : view.yaw
    const breach = this.submerged
    const previous = this.vehicles.get(from)?.group
    const leaving =
      from !== 'Walk' && previous?.visible && !this.transfer.dropping
        ? { mode: from, group: previous }
        : undefined
    const takeoff =
      from === 'Walk' && (this.foot.airborne || this.foot.rooftop)
        ? Math.max(0, p.y - (this.world.floor(p.x, p.z) ?? p.y))
        : 0
    const skydive = flight?.height ?? (from === 'Plane' && name !== 'Plane' ? Math.max(1, this.altitude) : 0)
    if ((name === 'Jet Ski' || name === 'Submarine') && !this.world.inWater(new T.Vector2(p.x, p.z), true)) {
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
            departure = view.yaw = yawFor(point.clone().sub(origin))
            break
          }
        }
      }
      if (!launch) {
        transportMenu(false)
        if (name === 'Submarine' || this.world.project(home).distanceTo(origin) < 1500)
          this.launch(name, skydive ? { height: skydive, speed: carried } : undefined)
        else tell('Find open water or choose Harbour on the map')
        return
      }
      p.x = launch.x
      p.z = launch.y
    }
    if (
      (from === 'Plane' || from === 'Walk') &&
      name !== 'Plane' &&
      this.world.blocked(new T.Vector2(p.x, p.z))
    ) {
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
    this.transfer.reset()
    this.fallSpeed = 0
    this.foot.reset(this.player.rotation.y, name === 'Walk' && !skydive && from !== 'Walk' ? carried : 0)
    delete document.body.dataset.foot
    this.depth = 0
    this.targetDepth = name === 'Submarine' ? 12 : 0
    this.mode = name
    document.body.dataset.ride = name
    this.motion = new Motion()
    if (name !== 'Walk' || skydive) this.motion.carry(name === 'Walk' ? 'Plane' : name, carried)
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
    transportMenu(false)
    const walking = name === 'Walk'
    if (walking) tool('trail')
    this.rider.scale.setScalar(
      walking
        ? 1
        : name === 'Submarine'
          ? 0.615
          : name === 'Car' || name === 'Plane' || name === 'Boat'
            ? 0.72
            : 0.84,
    )
    this.rider.position.set(
      0,
      {
        'Quad bike': 0.706,
        Hovercraft: 0.847,
        Submarine: 0.873,
        Walk: 0,
        Bike: 0.5,
        Scooter: 0.24,
        Car: 0.69,
        Train: 1.12,
        Boat: 0.967,
        Plane: 1.04,
        'Jet Ski': 0.51,
      }[name],
      name === 'Hovercraft' || name === 'Submarine'
        ? 0.17
        : name === 'Train' || name === 'Boat'
          ? -0.65
          : name === 'Bike' || name === 'Jet Ski'
            ? -0.17
            : 0,
    )
    p.y = (this.world.floor(p.x, p.z) ?? p.y) + this.altitude
    this.flightY = p.y
    view.pitch = framing[name][0]
    view.distance = framing[name][1]
    this.heading = departure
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
        name !== 'Submarine' &&
        name !== 'Hovercraft' &&
        (Math.abs(carried) < 2 || name === 'Train') &&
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
            : name === 'Submarine'
              ? 'Q to dive · E to rise · C to surface'
              : name === 'Hovercraft'
                ? 'Skim over land and water · Hold Drift to slide'
                : name === 'Car' || name === 'Jet Ski' || name === 'Quad bike'
                  ? 'Hold Drift through a turn · Release on gold for a boost'
                  : effect[name] + ' · Space turns paint on or off'
      tell(message, 3000)
    }
    if (from !== name) {
      if (skydive) this.player.rotation.y = this.heading + Math.PI
      const water =
        this.world.openWater(new T.Vector2(p.x, p.z)) &&
        ['Walk', 'Submarine', 'Jet Ski', 'Boat', 'Hovercraft', 'Plane'].includes(name)
      this.transfer.begin({
        mode: name,
        height: skydive,
        water,
        breach,
        turn,
        vehicle: this.vehicles.get(name)?.group,
        leaving,
      })
      if (this.transfer.launching) {
        const floor = p.y - this.altitude
        this.altitude = Math.max(0.6, takeoff)
        this.flightY = p.y = floor + this.altitude
      }
      if (water && !skydive) this.wake.burst(p, true, breach ? 1.25 : 0.78)
      if (this.transfer.dropping) {
        p.y += skydive
        this.altitude = skydive
        tell(
          this.transfer.diving ? (name === 'Submarine' ? 'Dive to the reef!' : 'Splashdown!') : 'Skydive!',
          1300,
        )
      }
    }
    this.refresh()
  }
  walk(dt: number, input: T.Vector2, updraft: number) {
    this.transfer.update(dt)
    const { foot, player, world, p, motion } = this
    const action = foot.action
    const distance = foot.step(world, p, input, player.rotation.y, dt, updraft)
    motion.speed = foot.speed
    if (input.lengthSq()) {
      const target = Math.atan2(input.x, input.y) - player.rotation.y
      player.rotation.y += Math.atan2(Math.sin(target), Math.cos(target)) * (1 - Math.exp(-17 * dt))
    }
    if (foot.splash && !this.transfer.water) this.wake.burst(p, true, foot.splash)
    else if (action !== foot.action && (foot.action === 'jump' || foot.action === 'flip' || foot.impact > 0))
      this.wake.burst(p, false, foot.action === 'flip' ? 0.96 : 0.66)
    this.wake.update(player, 'Walk', motion, false, dt, { swimming: foot.swimming })
    if (document.body.dataset.foot !== foot.action) {
      document.body.dataset.foot = foot.action
      get('rideName').textContent = foot.swimming ? 'Swim' : 'Walk'
      get('jumpLabel').textContent = foot.spring
        ? 'Bounce'
        : foot.swimming
          ? 'Dolphin leap'
          : foot.airborne
            ? 'Leap'
            : 'Jump'
      get('jump').disabled = foot.action === 'flip'
    }
    return distance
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
  update(dt: number, time: number, weather: Weather) {
    const { mode, world, p, motion } = this
    const input = steering()
    if (this.transfer.dropping) {
      const t = this.transfer.progress
      const previous = p.clone()
      const lift = this.transfer.update(dt)
      const glide = (Math.min(16, Math.abs(motion.speed)) + 2.4) * (1 - t)
      if (mode !== 'Train') {
        const next = new T.Vector2(
          p.x - Math.sin(this.heading) * glide * dt,
          p.z - Math.cos(this.heading) * glide * dt,
        )
        if (
          !world.blocked(next) &&
          world.ground(next.x, next.y) !== undefined &&
          (!this.transfer.water || world.openWater(next)) &&
          (!(mode === 'Jet Ski' || mode === 'Submarine') || world.inWater(next, true))
        ) {
          p.x = next.x
          p.z = next.y
        }
      }
      const floor = world.floor(p.x, p.z) ?? p.y - this.altitude
      p.y = floor + lift
      // The ride's throttle can be at zero while the diver is accelerating.
      this.fallSpeed = dt > 0 ? p.distanceTo(previous) / dt : 0
      this.altitude = lift
      if (!this.transfer.dropping) {
        if (mode === 'Walk') {
          this.foot.reset(this.player.rotation.y, motion.speed * 0.52)
          motion.stop()
        }
        this.wake.burst(p, this.transfer.water, this.transfer.water ? 1.36 : 0.91)
      }
      return
    }
    this.transfer.update(dt)
    const train = mode === 'Train',
      guided = train && this.track
    const plane = mode === 'Plane',
      ski = mode === 'Jet Ski',
      sub = mode === 'Submarine',
      quad = mode === 'Quad bike',
      hover = mode === 'Hovercraft'
    const previousSpeed = motion.speed
    const yaw = motion.step(mode, dt, -input.y, input.x, boosting(), drifting(), weather.sky.rain)
    if (!guided) this.heading += yaw
    if (guided || this.pilot) view.yaw += yaw
    const course = this.heading + motion.slip
    const distance = motion.speed * dt
    const step = new T.Vector2(-Math.sin(course), -Math.cos(course))
    const next = new T.Vector2(p.x, p.z)
    // A stopped plane can hover over a pin. Wind catches the wings
    // as airspeed builds or a vortex reaches the pilot.
    const air = plane ? Math.max(weather.swirl, T.MathUtils.smoothstep(Math.abs(motion.speed), 0, 8)) : 0
    if (guided) next.copy(this.follow(distance))
    else if (plane) {
      next.addScaledVector(step, distance)
      next.x += weather.windX * air * dt
      next.y += weather.windZ * air * dt
    } else {
      // Even at full boost on a slow device, test the whole path for walls.
      const steps = Math.ceil(Math.abs(distance) / 0.45)
      for (let i = 0; i < steps; i++) {
        const trial = next.clone().addScaledVector(step, distance / steps)
        if (world.blocked(trial) || ((ski || sub) && !world.inWater(trial, true))) break
        next.copy(trial)
      }
    }
    const ground = world.floor(next.x, next.y)
    const moving = ground !== undefined && Math.hypot(next.x - p.x, next.y - p.z) > 0.0001
    if (moving) p.set(next.x, ground, next.y)
    else if (distance) motion.stop()

    const vehicle = this.vehicles.get(mode)!
    const pace = Math.min(motion.pace, 1)
    if (plane) {
      const vertical = lift()
      if (vertical) this.setHeight(this.aimHeight + vertical * dt * 46)
      const here = new T.Vector2(p.x, p.z)
      const floor = ground ?? world.floor(p.x, p.z) ?? this.flightY - this.altitude
      const height = world.obstacle(here)?.height ?? 0
      let target = Math.max(this.aimHeight + air * weather.lift, height + 4)
      const reach = Math.max(20, this.velocity * 1.1)
      step.multiplyScalar(Math.sign(distance))
      const ahead = new T.Vector2()
      for (let i = 2; i <= reach && moving; i += 2) {
        ahead.copy(here).addScaledVector(step, i)
        const roof = world.obstacle(ahead)
        if (roof || (this.altitude < 60 && i % 6 === 0)) {
          const rise = (world.ground(ahead.x, ahead.y) ?? floor) - floor
          target = Math.max(target, rise + (roof?.height ?? 0) + 6 - i * 0.6)
        }
      }
      // Ease world height towards the desired clearance. Following each
      // terrain sample directly would shake the plane over hills and piers.
      const climb = T.MathUtils.clamp((floor + target - this.flightY) * 3, -58, 58)
      const runway = this.transfer.launching && !height
      this.flightY = Math.max(floor + (runway ? 0.6 : Math.max(6, height + 3)), this.flightY + climb * dt)
      this.altitude = this.flightY - floor
      this.bank = motion.turn * (0.26 + pace * 0.68) + air * weather.roll
      this.climb = T.MathUtils.damp(this.climb, -climb * 0.007, 4, dt)
      this.rollTime = Math.max(0, this.rollTime - dt)
      const progress = T.MathUtils.smootherstep(this.rollTime, 0, 1.2)
      this.player.rotation.z = this.bank - this.rollSide * Math.PI * 2 * progress
      this.player.rotation.x = this.climb
      if (this.pilot) this.panel.update(this.velocity, this.altitude, this.player.rotation.z)
      // Lift into the roll, leaving the camera level with the horizon.
      p.y = this.flightY + Math.sin(time * 2) * 0.14 + 2.1 * Math.sin(progress * Math.PI)
      for (const { side, hinge } of vehicle.wings)
        hinge.rotation.z = weather.wingRock + side * weather.wingFlex
      vehicle.propeller.rotation.z += dt * (23 + this.velocity * 0.9)
    } else {
      const water = ski || mode === 'Boat' || hover
      const lean = quad
        ? 0.183
        : hover
          ? 0.247
          : sub
            ? 0.237
            : ski
              ? 0.54
              : mode === 'Boat'
                ? 0.19
                : mode === 'Car'
                  ? -0.072
                  : train
                    ? 0
                    : 0.31
      this.bank = T.MathUtils.damp(this.bank, motion.turn * pace * lean, 8, dt)
      this.player.rotation.z = this.bank
      if (mode === 'Car' || quad) {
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
        for (const hub of vehicle.axles) {
          // Counter-steer as the back steps out. Keep the tyres on the
          // road while the body leans on its suspension.
          hub.rotation.y = hub.position.z > 0 ? motion.slip * 0.73 - motion.turn * 0.41 : 0
          const radius = quad ? 0.37 : 0.34
          hub.rotation.x += distance / radius
          hub.position.y =
            radius - this.bank * hub.position.x + (this.player.rotation.x - pitch) * hub.position.z
        }
      }
      if (hover || sub) vehicle.propeller.rotation.z += dt * (6 + this.velocity * 1.9)
      if (sub) {
        const axis = lift()
        const was = this.targetDepth > 0
        if (axis) this.targetDepth = T.MathUtils.clamp(this.targetDepth - axis * dt * 7, 0, 15)
        if (was !== Boolean(this.targetDepth)) this.refresh()
        const delta = this.targetDepth - this.depth
        // Give the surface spray a beat, then follow the diver down.
        const sink = this.transfer.plunging
          ? 11.5 * T.MathUtils.smoothstep(this.transfer.progress, 0.095, 0.31)
          : 5
        this.depth += T.MathUtils.clamp(delta, -dt * 5, dt * sink)
        this.player.rotation.x = T.MathUtils.damp(
          this.player.rotation.x,
          T.MathUtils.clamp(delta * 0.105, -0.352, 0.352),
          4,
          dt,
        )
        p.y = (world.ground(p.x, p.z) ?? 0) - this.depth + Math.sin(time * 2) * 0.075
      }
      if (water) {
        vehicle.steam?.(dt, pace)
        const tug = mode === 'Boat'
        this.player.rotation.x =
          -pace * (tug ? 0.066 : 0.12) + Math.sin(time * 5) * (0.036 + weather.sky.wind * 0.042)
        p.y =
          (ground ?? world.floor(p.x, p.z) ?? 0) +
          Math.sin(time * 4) * (0.052 + weather.sky.wind * 0.14) +
          (tug ? -0.102 : pace * 0.085) +
          (hover ? 0.175 : 0)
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
    this.wake.update(this.player, mode, motion, this.rolling, dt, {
      wings: vehicle.wings,
      waterline: mode === 'Boat' && world.inWater(next, true) ? ground : undefined,
    })
    get('boost').classList.toggle('engaged', motion.boost)
    get('drift').classList.toggle('engaged', motion.drift)
    get('drift').classList.toggle('ready', motion.charge >= 1)
    get('roll').classList.toggle('engaged', this.rolling)
  }
}
