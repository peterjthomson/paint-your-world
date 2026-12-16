import * as T from 'three'
import { Instances } from './critters'
import { colour, surface } from './sculpt'

// Each wing hinges at the shoulder. Bend both the leading and trailing
// edges along its span, narrowing to separate dark flight feathers.
const wing = surface(
  9,
  26,
  (u, v) => {
    const tip = Math.max(0, (v - 0.66) / 0.34)
    const chord = (0.19 + 0.104 * Math.sin(v * Math.PI)) * (1 - 0.93 * tip)
    const y = 0.155 * Math.sin(v * 3.94) + 0.018 * Math.sin(u * Math.PI)
    const z = 0.11 - 0.42 * v * v - (1 - u) * chord + tip * 0.035 * Math.sin(31 * u)
    return [0.052 + v * 0.874, y, z, colour(v > 0.78 ? '#243447' : v > 0.61 ? '#959eb3' : '#eef6ff')]
  },
  false,
)
const feathers = new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true })
const oval = new T.SphereGeometry(1, 10, 7)
const gloss = new T.MeshBasicMaterial()
const body = new T.Matrix4(),
  hinge = new T.Matrix4(),
  turn = new T.Euler()
const colors = ['#ffae24', '#29d7ef', '#ff6c8e', '#b988ff', '#fff3a1']
const scale = new T.Vector3()

export class Flocks {
  group = new T.Group()
  private bodies = new Instances(this.group, oval, 32 * 6)
  private wings = new Instances(this.group, wing, 32 * 2, feathers)
  private butterflies = new Instances(this.group, oval, 24 * 15, gloss)
  private pivot = new T.Vector3()
  private heading = 0
  private airborne = false
  private ready = false
  reset() {
    this.ready = false
  }
  update(p: T.Vector3, yaw: number, flying: boolean, dt: number, time: number) {
    // Flocks fly within a moving neighbourhood. Keep the turns and climbs
    // a little behind the plane, so the birds bank past the wing tips.
    if (!this.ready || this.airborne !== flying || this.pivot.distanceTo(p) > 50) {
      this.pivot.copy(p)
      this.heading = yaw
      this.airborne = flying
      this.ready = true
    }
    if (flying) {
      this.pivot.lerp(p, 1 - Math.exp(-3 * dt))
      const diff = yaw - this.heading
      this.heading += Math.atan2(Math.sin(diff), Math.cos(diff)) * (1 - Math.exp(-2.7 * dt))
    } else {
      this.pivot.lerp(p, 1 - Math.exp(-0.53 * dt))
      const diff = yaw - this.heading
      this.heading += Math.atan2(Math.sin(diff), Math.cos(diff)) * (1 - Math.exp(-0.38 * dt))
    }
    const { bodies, wings, butterflies } = this
    bodies.count = wings.count = butterflies.count = 0
    const sin = Math.sin(this.heading),
      cos = Math.cos(this.heading)
    const anchor = this.pivot
    const position = (x: number, y: number, z: number) =>
      body.setPosition(anchor.x + cos * x + sin * z, anchor.y + y, anchor.z + cos * z - sin * x)
    for (let flock = 0; flock < 4; flock++) {
      const a = time * (0.21 + 0.027 * flock) + flock * 2.41
      const radius = flock ? 17 + flock * 6 : 11
      const side = flock % 2 ? 1 : -1
      const along = side * Math.sin(a) * radius
      const back = Math.cos(a) * radius * 0.63 - (flock === 3 && !flying ? -16 : flock ? 24 : 18)
      const tangent = Math.atan2(side * Math.cos(a), -0.63 * Math.sin(a))
      for (let j = 0; j < 8; j++) {
        const f = Math.ceil(j / 2),
          s = j % 2 ? 1 : -1
        const phase = time * (5.7 + j * 0.11) + j * 1.7 + flock
        const free = flying && flock === 0
        const x = free
          ? s * (4.37 + f * 1.28 + 0.97 * Math.sin(a * 3 + j))
          : along + f * (s * Math.cos(tangent) * 2 - Math.sin(tangent) * 1.75) + 0.53 * Math.cos(phase * 0.23)
        const z = free
          ? -3.1 - f * 1.88 + 2.37 * Math.sin(a + j)
          : back - f * (s * Math.sin(tangent) * 2 + Math.cos(tangent) * 1.75)
        const y =
          (free ? 2.42 + Math.sin(a + j) * 1.51 : flying ? flock * 3 - 6 : 7 + flock * 1.47) +
          Math.sin(j * 1.73 + a * 2) +
          0.13 * Math.sin(phase)
        const angle = free ? Math.PI + 0.24 * Math.sin(a * 4 + j) : tangent
        body
          .makeRotationFromEuler(
            turn.set(0.035 * Math.cos(phase), this.heading + angle, 0.14 * Math.sin(a * 2 + j * 0.3), 'YXZ'),
          )
          .scale(scale.setScalar((free ? 0.82 : 0.97) + 0.076 * Math.sin(j * 5)))
        position(x, y, z)
        const blue = flock === 2
        bodies.put(body, blue ? '#388dbc' : '#fcfbef', 0, 0, 0, 0.095, 0.099, 0.287)
        bodies.put(body, blue ? '#335574' : '#ffffff', 0, 0.057, 0.213, 0.077, 0.081, 0.106)
        bodies.put(body, '#ffa130', 0, 0.046, 0.333, 0.033, 0.025, 0.088)
        bodies.put(body, blue ? '#16446f' : '#cddeec', 0, 0.031, -0.28, 0.109, 0.035, 0.175)
        const flap = Math.sin(phase) * (0.42 + 0.38 * Math.sin(a * 4 + j * 0.14)) + 0.05
        for (const d of [-1, 1]) {
          wings.put(body, blue ? '#4094bb' : '#ffffff', 0, 0.03, 0.036, d, 1, 1, 0, 0, d * flap)
          bodies.put(body, '#20273a', d * 0.066, 0.079, 0.253, 0.014, 0.014, 0.014)
        }
      }
    }
    for (let j = 0; j < 24; j++) {
      const f = j % 4,
        a = j * 2.4 + time * (0.64 + f * 0.09)
      const x = (j % 2 ? -1 : 1) * (1.86 + Math.floor(j / 4) * 1.56) + 1.11 * Math.cos(a)
      const z = -1.16 - Math.floor(j / 3) * 1.28 + 1.33 * Math.sin(a * 0.78)
      const y = (flying ? 1.55 : 1.21) + Math.sin(2 * a) * 0.29 + 0.5 * Math.sin(a) + f * 0.29
      body
        .makeRotationFromEuler(turn.set(-0.45, this.heading - a, -0.17 * Math.sin(a), 'YXZ'))
        .scale(scale.setScalar(flying ? 1.17 : 0.88))
      position(flying ? x * 1.38 : x, y, z)
      butterflies.put(body, '#47283b', 0, 0, 0, 0.013, 0.014, 0.086)
      for (const d of [-1, 1]) {
        hinge.makeRotationZ(d * (0.49 + 0.78 * Math.sin(20 * time + j * 3))).premultiply(body)
        const tint = colors[j % colors.length]
        for (const front of [true, false]) {
          const dx = d * (front ? 0.092 : 0.071),
            dz = front ? 0.043 : -0.057,
            r = front ? 0.108 : 0.081
          butterflies.put(hinge, '#453558', dx, 0, dz, r, 0.009, 0.065, 0, front ? -d * 0.51 : d * 0.18)
          butterflies.put(
            hinge,
            tint,
            dx * 0.91,
            0,
            dz,
            r * 0.85,
            0.011,
            0.054,
            0,
            front ? -d * 0.51 : d * 0.18,
          )
        }
        butterflies.put(hinge, '#fff7d7', d * 0.134, 0, 0.079, 0.024, 0.013, 0.018)
      }
    }
    bodies.finish()
    wings.finish()
    butterflies.finish()
  }
}
