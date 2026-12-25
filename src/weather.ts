import { MathUtils, Vector3 } from 'three'
import { dice } from './art'

const { smoothstep, damp, euclideanModulo } = MathUtils
export const skies = ['Changing', 'Clear', 'Clouds', 'Sun shower', 'Rain', 'Whirlwind', 'Tornado'] as const
export type Sky = (typeof skies)[number]
type Front = Exclude<Sky, 'Changing'>

// Seconds of actual outdoor play. Leave breathing space between squalls.
const cycle: [Front, number][] = [
  ['Clouds', 27],
  ['Sun shower', 21],
  ['Clear', 22],
  ['Whirlwind', 19],
  ['Clouds', 17],
  ['Rain', 23],
  ['Tornado', 21],
  ['Sun shower', 20],
]
const fronts = {
  Clear: { cover: 0, rain: 0, wind: 0, shadow: 0, rainbow: 0 },
  Clouds: { cover: 0.62, rain: 0, wind: 0.16, shadow: 0.04, rainbow: 0 },
  'Sun shower': { cover: 0.57, rain: 0.45, wind: 0.21, shadow: 0.07, rainbow: 1 },
  Rain: { cover: 0.88, rain: 0.86, wind: 0.49, shadow: 0.72, rainbow: 0 },
  Whirlwind: { cover: 0.48, rain: 0, wind: 0.66, shadow: 0.14, rainbow: 0 },
  Tornado: { cover: 1, rain: 1, wind: 1, shadow: 1, rainbow: 0 },
}

type Terrain = { ground(x: number, z: number): number | undefined }
const span = 1400
const wrap = (x: number) => euclideanModulo(x + span / 2, span) - span / 2

// Rendering and the flight model read the same spatial field. All distances
// are in scene metres, including the offset above the local mountain range.
export class Weather {
  time = 0
  front: Front = 'Clouds'
  private phase = 0
  private elapsed = 0
  private base = 0
  private relocate = true
  readonly sky = { ...fronts.Clouds }
  readonly banks = Array.from({ length: 25 }, () => ({
    center: new Vector3(),
    radius: 0,
    layer: 0,
  }))
  readonly funnel = { center: new Vector3(), height: 0, strength: 0, age: 0 }
  cloud = 0
  swirl = 0
  windX = 0
  windZ = 0
  updraft = 0
  lift = 0
  roll = 0
  wingRock = 0
  wingFlex = 0

  reset(p: Vector3, ground: number, yaw: number) {
    this.relocate = true
    this.base = ground
    const random = dice(94278)
    for (const [i, bank] of this.banks.entries()) {
      // An opening straight into one bank. Other clusters are staggered
      // vertically and horizontally so pilots can weave between them.
      const x = ((i % 5) - 2) * 280 + (random() - 0.5) * 150
      const z = (Math.floor(i / 5) - 2) * 280 + (random() - 0.5) * 150
      bank.layer = i === 12 ? 155 : 94 + 147 * random()
      bank.radius = i === 12 ? 40 : 34 + random() * 51
      bank.center.set(
        p.x + (i === 12 ? -Math.sin(yaw) * 173 - 24 : x),
        ground + bank.layer,
        p.z + (i === 12 ? -Math.cos(yaw) * 173 : z),
      )
    }
    this.cloud = this.funnel.strength = this.swirl = 0
    this.windX = this.windZ = 0
    this.updraft = this.lift = this.roll = 0
    this.wingRock = this.wingFlex = 0
  }

  private forecast(dt: number, mode: Sky) {
    if (mode !== 'Changing') return mode
    this.elapsed += dt
    if (this.elapsed >= cycle[this.phase][1]) {
      this.elapsed -= cycle[this.phase][1]
      this.phase = (this.phase + 1) % cycle.length
    }
    return cycle[this.phase][0]
  }

  step(dt: number, mode: Sky, p: Vector3, ground: number, yaw: number, reduced: boolean, terrain?: Terrain) {
    this.time += dt
    const next = this.forecast(dt, mode)
    if (next !== this.front) {
      if (next === 'Whirlwind' || next === 'Tornado') this.relocate = true
      this.front = next
    }
    const target = fronts[this.front]
    const sky = this.sky
    const rate = mode === 'Changing' ? 0.57 : 2.6
    for (const key of ['cover', 'rain', 'wind', 'shadow', 'rainbow'] as const)
      sky[key] = damp(sky[key], target[key], rate, dt)

    this.base = damp(this.base, ground, 0.22, dt)
    this.moveClouds(p, dt)
    this.moveFunnel(p, ground, yaw, dt, rate, terrain)
    this.sampleWind(p, reduced)
  }

  private moveClouds(p: Vector3, dt: number) {
    const sky = this.sky
    this.cloud = 0
    for (const bank of this.banks) {
      const c = bank.center
      const drift = dt * (1.55 + sky.wind * 6) * (bank.layer / 155)
      c.x = p.x + wrap(c.x + drift - p.x)
      c.z = p.z + wrap(c.z - drift * 0.18 - p.z)
      c.y = this.base + bank.layer + 2.6 * Math.sin(this.time * 0.23 + bank.radius)
      const distance = Math.hypot(p.x - c.x, (p.y - c.y) * 2.1, (p.z - c.z) * 1.28) / bank.radius
      this.cloud = Math.max(this.cloud, (1 - smoothstep(distance, 0.22, 1.08)) * sky.cover)
    }
  }

  private moveFunnel(p: Vector3, ground: number, yaw: number, dt: number, rate: number, terrain?: Terrain) {
    const funnel = this.funnel
    const tornado = this.front === 'Tornado'
    const spinning = tornado || this.front === 'Whirlwind'
    const center = funnel.center
    if (spinning && (this.relocate || Math.hypot(p.x - center.x, p.z - center.z) > 520)) {
      const reach = tornado ? 273 : p.y - ground > 65 ? 246 : 40
      const side = tornado ? 86 : p.y - ground > 65 ? -89 : 8
      center.set(
        p.x - Math.sin(yaw) * reach + Math.cos(yaw) * side,
        ground,
        p.z - Math.cos(yaw) * reach - Math.sin(yaw) * side,
      )
      funnel.height = tornado ? 225 : 48
      funnel.age = funnel.strength = 0
      this.relocate = false
    }
    funnel.strength = damp(funnel.strength, spinning ? 1 : 0, rate, dt)
    funnel.age += dt
    center.x += dt * (-1.55 + 1.2 * Math.sin(funnel.age * 0.56))
    center.z += dt * 1.4 * Math.sin(funnel.age * 0.44)
    if (funnel.strength > 0.01) {
      const floor = terrain?.ground(center.x, center.z) ?? this.base
      center.y = damp(center.y, floor, 4, dt)
    }
  }

  private sampleWind(p: Vector3, reduced: boolean) {
    const { sky, funnel } = this
    const center = funnel.center
    const dx = p.x - center.x,
      dz = p.z - center.z
    const distance = Math.hypot(dx, dz)
    const large = funnel.height > 100
    const strength =
      funnel.height === 0
        ? 0
        : funnel.strength * (1 - smoothstep(p.y - center.y, funnel.height * 0.78, funnel.height * 1.12))
    this.swirl = strength * (1 - smoothstep(distance, 5, large ? 85 : 28))

    // Advect the aircraft sideways and lift it in the core. Leave its
    // heading and selected cruise height intact so flying out recovers.
    const spin = ((large ? 16 : 8) * this.swirl) / Math.max(6, distance)
    const gust = smoothstep(sky.wind, 0.22, 1)
    const phase = this.time * 2.6 + p.x * 0.026 - p.z * 0.018
    const chop = 0.52 * Math.sin(phase) + 0.31 * Math.sin(phase * 2.19) + 0.17 * Math.sin(phase * 3.71)
    const scale = reduced ? 0.25 : 1
    this.windX = scale * (gust * (4 + chop * 4) - dz * spin)
    this.windZ = scale * (gust * Math.sin(phase * 0.71) * 2.6 + dx * spin)
    this.updraft = scale * this.swirl
    this.lift = scale * gust * chop * 7 + this.updraft * (large ? 34 : 12)
    // Ordinary clouds rock the airframe gently without pushing it off course.
    // Faster alternating gusts and symmetric flex only move the wing meshes.
    const buffet = scale * this.cloud
    this.roll =
      scale * (gust * Math.sin(phase * 1.34) * 0.145 + this.swirl * 0.39) +
      buffet * Math.sin(this.time * 5.6) * 0.094
    this.wingRock = buffet * (0.104 * Math.sin(this.time * 12) + 0.042 * Math.sin(this.time * 19))
    this.wingFlex = buffet * 0.064 * Math.sin(this.time * 16 + 0.9)
  }
}
