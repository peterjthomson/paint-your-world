import { brushed } from './pigment'
import * as T from 'three'
import { surface } from './sculpt'

// An individual has the same coat, markings and name in town and at home.
// The ID is independent of the name the player gives it.
const kinds = {
  lab: ['Labrador puppy', 1],
  cat: ['Cat', 0.83],
  dog: ['Spaniel', 1.13],
  squirrel: ['Squirrel', 0.6],
  hare: ['Moon hare', 0.77],
  tiger: ['Tiger cub', 1.04],
} as const
type Kind = keyof typeof kinds
function animal(id: string, name: string, kind: Kind, coat: string, trim: string) {
  const [species, scale] = kinds[kind]
  return { id, name, kind, coat, trim, species, scale }
}
export type Critter = ReturnType<typeof animal>

export const locals = [
  animal('maple', 'Maple', 'lab', '#f1af56', '#ae592d'),
  animal('peaches', 'Peaches', 'cat', '#f79143', '#9b4430'),
  animal('acorn', 'Acorn', 'squirrel', '#c56e34', '#873d27'),
  animal('luna', 'Luna', 'hare', '#a494ef', '#5842ac'),
  animal('scout', 'Scout', 'dog', '#fff3d8', '#754235'),
  animal('stripe', 'Stripe', 'tiger', '#ed8331', '#421f24'),
  animal('pepper', 'Pepper', 'lab', '#534953', '#302935'),
  animal('bean', 'Bean', 'cat', '#8c929d', '#46405a'),
  animal('poppy', 'Poppy', 'lab', '#deb587', '#9b563a'),
  animal('milo', 'Milo', 'lab', '#91503a', '#573329'),
  animal('nutmeg', 'Nutmeg', 'squirrel', '#9d4e2c', '#642920'),
  animal('winnie', 'Winnie', 'lab', '#ffe09a', '#bc7841'),
  animal('pip', 'Pip', 'dog', '#e49b55', '#753727'),
  animal('olive', 'Olive', 'cat', '#594e61', '#2e2739'),
  animal('honey', 'Honey', 'lab', '#f5b264', '#bd6a43'),
  animal('clover', 'Clover', 'hare', '#80d7d1', '#3178a6'),
  animal('toast', 'Toast', 'lab', '#c08054', '#80371d'),
  animal('hazel', 'Hazel', 'squirrel', '#814c33', '#613424'),
  animal('coco', 'Coco', 'lab', '#754331', '#44271d'),
  animal('cloud', 'Cloud', 'cat', '#fff4dd', '#c18e73'),
  animal('sandy', 'Sandy', 'lab', '#fbd390', '#c58347'),
  animal('shadow', 'Shadow', 'lab', '#463e48', '#29212c'),
]
export const housePuppy = animal('biscuit', 'Biscuit', 'lab', '#fad19c', '#c38046')
export const animalsById = new Map([...locals, housePuppy].map((a) => [a.id, a]))

const dark = '#251a27',
  cream = '#fff1d6'
const china = brushed(new T.MeshLambertMaterial())
const bright = new T.MeshBasicMaterial()
const ball = new T.SphereGeometry(1, 16, 12)
const small = new T.SphereGeometry(1, 9, 7)
const shade = new T.MeshBasicMaterial({ transparent: true, opacity: 0.21, depthWrite: false })
const point = surface(18, 8, (u, v) => {
  const a = u * Math.PI * 2,
    r = 0.02 + Math.sqrt(1 - v) * (0.96 - 0.6 * v)
  return [Math.sin(a) * r, v, Math.cos(a) * r]
})
// Sweep a tapered tail along the curve, keeping the rings perpendicular
// to its tangent even where the tip curls back over a cat’s spine.
function tailShape(dog: boolean) {
  return surface(10, 26, (u, v) => {
    const y = dog ? v * v * 0.338 : v * 0.64
    const z = dog ? -0.433 * v : -0.164 * Math.sin(3.32 * v) - 0.13 * v
    const dy = dog ? 0.676 * v : 0.64
    const dz = dog ? -0.433 : -0.54448 * Math.cos(3.32 * v) - 0.13
    const r = (dog ? 0.091 : 0.066) * (1 - v * 0.37) * Math.sqrt(1 - v ** 22)
    const a = u * 2 * Math.PI
    const f = (r * Math.cos(a)) / Math.hypot(dy, dz)
    const tone = !dog && Math.floor(v * 8) % 2 === 1 ? 0.22 : 1
    return [r * Math.sin(a), y - dz * f, z + dy * f, new T.Color(tone, tone, tone)]
  })
}
const curled = tailShape(false),
  wagging = tailShape(true)
const striped = brushed(new T.MeshLambertMaterial({ vertexColors: true }))
const heart = new T.Shape()
heart.moveTo(0, -0.87)
heart.bezierCurveTo(-2, 0.49, -0.5, 1.34, 0, 0.58)
heart.bezierCurveTo(0.5, 1.34, 2, 0.49, 0, -0.87)
const heartShape = new T.ShapeGeometry(heart)
const spot = new T.CircleGeometry(1, 16).rotateX(-Math.PI / 2)
const origin = new T.Matrix4()
const temp = new T.Matrix4(),
  euler = new T.Euler(),
  ink = new T.Color()

// Batch moving parts by geometry. Even a whole street full of animals takes
// only a few draw calls, and distant animals use the coarser sphere.
export class Instances extends T.InstancedMesh {
  constructor(parent: T.Group, geometry: T.BufferGeometry, capacity: number, material: T.Material = china) {
    super(geometry, material, capacity)
    this.frustumCulled = false
    this.castShadow = this.receiveShadow = material === china
    this.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.count = 0
    parent.add(this)
  }
  put(
    base: T.Matrix4,
    tint: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    temp
      .makeRotationFromEuler(euler.set(rx, ry, rz, 'YXZ'))
      .scale(size.set(w, h, d))
      .setPosition(x, y, z)
      .premultiply(base)
    this.setMatrixAt(this.count, temp)
    this.setColorAt(this.count++, ink.set(tint))
  }
  finish() {
    this.instanceMatrix.needsUpdate = true
    if (this.instanceColor) this.instanceColor.needsUpdate = true
  }
}
const size = new T.Vector3()
const base = new T.Matrix4(),
  torso = new T.Matrix4(),
  head = new T.Matrix4(),
  tail = new T.Matrix4()

export class Critters {
  readonly group = new T.Group()
  private near: Instances
  private far: Instances
  private ear: Instances
  private eyes: Instances
  private shade: Instances
  private hearts: Instances
  private dogTail: Instances
  private catTail: Instances
  constructor(capacity: number) {
    this.near = new Instances(this.group, ball, capacity * 54)
    this.far = new Instances(this.group, small, capacity * 54)
    this.ear = new Instances(this.group, point, capacity * 4)
    this.eyes = new Instances(this.group, small, capacity * 8, bright)
    this.shade = new Instances(this.group, spot, capacity, shade)
    this.dogTail = new Instances(this.group, wagging, capacity)
    this.catTail = new Instances(this.group, curled, capacity, striped)
    this.hearts = new Instances(
      this.group,
      heartShape,
      capacity * 3,
      new T.MeshBasicMaterial({ side: T.DoubleSide }),
    )
  }
  begin() {
    for (const batch of this.group.children) (batch as Instances).count = 0
  }
  finish() {
    for (const batch of this.group.children) (batch as Instances).finish()
  }

  draw(
    animal: Critter,
    p: T.Vector3,
    yaw: number,
    phase: number,
    stride: number,
    t: number,
    close: boolean,
    pet = false,
    joy = 0,
  ) {
    const { kind, coat, trim, scale } = animal
    const dog = kind === 'lab' || kind === 'dog',
      cat = kind === 'cat' || kind === 'tiger',
      bunny = kind === 'hare'
    const hop = bunny || kind === 'squirrel'
    const m = close ? this.near : this.far
    const bounce = Math.abs(Math.sin(phase)) * stride * (hop ? 0.18 : 0.064) + joy * 0.16
    base.makeRotationY(yaw).scale(size.setScalar(scale)).setPosition(p)
    this.shade.put(base, '#542741', 0, 0.048, 0, 0.405, 1, 0.585)
    torso.makeTranslation(0, bounce + 0.011 * Math.sin(3 * t), 0).premultiply(base)
    m.put(torso, coat, 0, 0.417, 0, 0.267, 0.268, 0.415)
    m.put(torso, cream, 0, 0.444, 0.208, 0.208, 0.225, 0.232)
    for (const s of [-1, 1]) {
      for (const end of [-1, 1]) {
        const step = phase + ((hop ? end : s * end) * Math.PI) / 2
        const lift = stride * Math.max(0, Math.sin(step)) * 0.104
        const z = end * 0.221 + stride * Math.cos(step) * 0.129
        m.put(
          torso,
          coat,
          s * 0.151,
          0.248 + lift * 0.55,
          z,
          0.098,
          0.185,
          0.102,
          -stride * Math.cos(step) * 0.48,
        )
        m.put(torso, cat || hop ? cream : coat, s * 0.151, 0.104 + lift, z + 0.036, 0.102, 0.079, 0.131)
      }
    }
    const wag = Math.sin(t * (pet || joy ? 10 : 5)) * (dog ? 0.6 : 0.28)
    tail
      .makeRotationY(wag - 0.38)
      .setPosition(0, 0.432, -0.325)
      .premultiply(torso)
    if (kind === 'squirrel') {
      m.put(tail, trim, 0, 0.331, -0.207, 0.192, 0.415, 0.24, -0.24)
      m.put(tail, coat, 0, 0.625, -0.096, 0.183, 0.245, 0.213, -0.84)
      m.put(tail, cream, 0, 0.713, 0.043, 0.144, 0.117, 0.196, 0.63)
    } else if (bunny) {
      m.put(tail, cream, 0, 0.116, -0.092, 0.174, 0.174, 0.174)
    } else {
      const plume = dog ? this.dogTail : this.catTail
      plume.put(tail, coat, 0, 0, 0, 1, 1, 1)
      m.put(
        tail,
        cream,
        0,
        dog ? 0.326 : 0.61,
        dog ? -0.425 : -0.114,
        0.054,
        0.066,
        0.055,
        dog ? -0.61 : 0.51,
      )
    }

    if (pet) {
      m.put(torso, '#077d7d', 0, 0.571, 0.203, 0.27, 0.098, 0.267)
      m.put(torso, '#ffb72b', 0, 0.489, 0.469, 0.069, 0.075, 0.027)
      this.eyes.put(torso, '#fff3af', 0, 0.49, 0.495, 0.024, 0.027, 0.008)
    }
    if (bunny) {
      // Little points of light trail a moon hare as it bounds.
      for (let j = 0; j < 3; j++) {
        const f = (t * 0.76 + j / 3) % 1
        const r = 0.041 * Math.sin(f * Math.PI)
        this.eyes.put(
          torso,
          '#fff0a3',
          0.26 * Math.cos(12 * f + t),
          0.33 + 0.61 * f,
          -0.42 - 0.31 * f,
          r * 0.6,
          r * 1.6,
          r * 0.6,
        )
      }
    }
    const tilt = 0.068 * Math.sin(1.71 * t) + joy * 0.27
    head
      .makeRotationFromEuler(
        euler.set(-0.136 + Math.sin(t * 2.23) * 0.043, 0.148 * Math.sin(1.4 * t), tilt, 'YXZ'),
      )
      .setPosition(0, 0.816, 0.273)
      .premultiply(torso)
    m.put(head, coat, 0, 0, 0, 0.338, 0.304, 0.302)
    if (cat) m.put(head, coat, 0, -0.066, 0.031, 0.352, 0.212, 0.276)
    const blink = 1 - 0.9 * Math.max(0, Math.sin(1.632 * t)) ** 124
    for (const s of [-1, 1]) {
      if (dog) {
        const drop = kind === 'dog' ? 0.251 : 0.195
        m.put(
          head,
          trim,
          s * 0.31,
          0.046,
          -0.006,
          0.113,
          drop,
          0.126,
          0.18 + 0.37 * stride * Math.sin(phase),
          0,
          s * (0.32 + stride * 0.15),
        )
        m.put(head, trim, s * 0.249, 0.157, 0, 0.101, 0.092, 0.108, 0, 0, -s * 0.66)
        if (kind === 'dog' && s === 1) m.put(head, trim, 0.139, 0.06, 0.213, 0.159, 0.185, 0.073, 0, 0.48)
      } else if (kind === 'cat') {
        for (const inner of [false, true])
          this.ear.put(
            head,
            inner ? '#f18c85' : coat,
            0.206 * s,
            0.173,
            inner ? 0.114 : 0.012,
            inner ? 0.079 : 0.143,
            inner ? 0.195 : 0.269,
            inner ? 0.044 : 0.125,
            -0.14,
            0,
            -s * 0.295,
          )
      } else if (bunny) {
        const angle = -s * (0.261 + 0.094 * Math.cos(t * 2))
        m.put(head, coat, s * 0.172, 0.388, 0, 0.103, 0.31, 0.091, -0.29, 0, angle)
        m.put(head, '#ffbcbe', s * 0.172, 0.388, 0.047, 0.069, 0.249, 0.061, -0.29, 0, angle)
      } else {
        m.put(
          head,
          kind === 'tiger' ? trim : coat,
          s * 0.238,
          0.224,
          0,
          0.116,
          0.137,
          0.091,
          0,
          0,
          -s * 0.347,
        )
        m.put(head, '#ffac8e', s * 0.238, 0.224, 0.045, 0.071, 0.081, 0.056)
      }
      if (cat) {
        for (let j = 0; j < 2; j++)
          m.put(head, trim, s * 0.297, 0.072 - j * 0.081, 0.119, 0.05, 0.017, 0.113, 0, s * 0.59, s * 0.22)
        m.put(head, trim, s * 0.094, 0.226, 0.173, 0.029, 0.078, 0.026, 0.75, 0, -s * 0.13)
      }
      if (close) {
        m.put(
          head,
          dog ? '#ffdc9d' : cream,
          s * 0.137,
          0.153,
          0.227,
          0.053,
          0.024,
          0.026,
          0,
          s * 0.34,
          -s * 0.17,
        )
        m.put(head, dark, s * 0.133, 0.048, 0.271, 0.052, 0.065 * blink, 0.022, 0, s * 0.39)
        this.eyes.put(
          head,
          '#fffdf0',
          s * 0.134 - 0.012,
          0.048 + 0.021 * blink,
          0.292,
          0.014,
          0.016 * blink,
          0.008,
        )
        m.put(head, cream, s * 0.062, -0.088, 0.254, 0.113, 0.091, dog ? 0.135 : 0.079)
        if (!dog) m.put(head, '#fda28d', s * 0.204, -0.037, 0.241, 0.053, 0.026, 0.011, 0, s * 0.65)
      } else m.put(head, dark, s * 0.135, 0.056, 0.26, 0.045, 0.061, 0.042)
    }
    const muzzle = dog ? 0.39 : 0.337
    m.put(head, cream, 0, -0.127, 0.224, 0.139, 0.091, 0.091)
    m.put(head, cat ? '#773638' : dark, 0, -0.045, muzzle, dog ? 0.072 : 0.044, dog ? 0.047 : 0.033, 0.036)
    if (close) {
      if (dog || joy) m.put(head, dark, 0, -0.143, muzzle - 0.054, 0.066, 0.034, 0.035)
      else
        for (const s of [-1, 1])
          m.put(head, dark, s * 0.031, -0.121, 0.312, 0.039, 0.007, 0.009, 0, 0, s * 0.27)
      if (dog || joy) m.put(head, '#f47a81', 0, -0.177, muzzle - 0.046, 0.043, 0.047, 0.031)
      if (bunny) this.eyes.put(head, '#fff599', 0, 0.172, 0.248, 0.041, 0.041, 0.022)
    }
  }
  heart(p: T.Vector3, angle: number, scale: number, joy: number, t: number) {
    const y = p.y + 1.48 * scale + 0.052 * Math.sin(4 * t)
    origin.makeRotationY(angle).setPosition(p.x, y, p.z)
    const r = 0.139 + joy * 0.035
    this.hearts.put(origin, '#ff4a71', 0, joy * 0.37, 0, r, r, r)
    if (joy > 0) {
      for (const s of [-1, 1]) {
        const a = (1 - joy) * 0.39 + 0.145
        this.hearts.put(
          origin,
          s === 1 ? '#ff9ca7' : '#ffb935',
          s * a,
          a + 0.05,
          0,
          0.099 * joy,
          0.099 * joy,
          0.1,
          0,
          0,
          -s * 0.24,
        )
      }
    }
  }
}
