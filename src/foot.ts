import * as T from 'three'
import type { Earth } from './earth'

// The player's world position is always the contact point. Swimming and
// somersaults move the model around its hips, never the collision probe.
export class Foot {
  private vertical = 0
  private jumps = 0
  private queued = false
  private grace = 0
  private spin = 0
  private velocity = new T.Vector2()
  airborne = false
  swimming = false
  waterLeap = false
  rooftop = false
  spring = false
  impact = 0
  flip = 0
  splash = 0
  get speed() {
    return this.velocity.length()
  }
  get action() {
    if (this.spring) return 'bounce'
    return this.swimming
      ? 'swim'
      : this.airborne
        ? this.jumps === 2
          ? 'flip'
          : 'jump'
        : this.rooftop
          ? 'roof'
          : 'walk'
  }
  jump() {
    this.queued = true
  }
  reset(yaw = 0, speed = 0) {
    this.velocity.set(Math.sin(yaw), Math.cos(yaw)).multiplyScalar(T.MathUtils.clamp(speed, -4, 9))
    this.airborne = this.swimming = this.waterLeap = this.rooftop = this.spring = this.queued = false
    this.vertical = this.jumps = this.grace = this.spin = this.impact = this.flip = this.splash = 0
  }
  step(
    world: Pick<Earth, 'floor' | 'roofAt' | 'openWater' | 'parkAt'>,
    position: T.Vector3,
    input: T.Vector2,
    facing: number,
    dt: number,
    updraft = 0,
  ) {
    this.splash = 0
    this.impact = Math.max(0, this.impact - dt * 4)
    const p = new T.Vector2(position.x, position.z)
    let floor = world.floor(p.x, p.y) ?? position.y
    let roof = world.roofAt(p)
    let park = world.parkAt(p)
    let surface = roof ?? park?.height ?? floor
    const wet =
      this.swimming || (this.queued && !this.airborne && roof === undefined && world.openWater(p, floor))
    const jump = this.queued && this.jumps < 2
    this.queued = false
    if (jump) {
      this.jumps = !this.airborne || this.grace > 0 ? 1 : 2
      this.grace = 0
      this.vertical = this.jumps === 2 ? 18.6 : wet ? 12.25 : park?.spring && !this.airborne ? 26.5 : 15.5
      // A jump inside the funnel catches a thermal. Keep ordinary gravity
      // and a bounded impulse so there is always a safe landing.
      this.vertical += updraft * 9
      this.airborne = true
      this.spin = this.jumps === 2 || wet ? 0.74 : 0
      this.impact = 0
      if (wet) {
        this.splash = 0.78
        this.waterLeap = true
      }
    }
    const moving = input.lengthSq() > 0
    if (this.airborne) {
      const speed = (this.jumps === 2 ? 12 : 8) + (input.length() > 4 ? 2.5 : 0)
      if (moving) input.setLength(speed)
      else if (jump && (wet || this.jumps === 2))
        input.set(Math.sin(facing), Math.cos(facing)).multiplyScalar(speed)
      this.velocity.lerp(input, jump ? 1 : 1 - Math.exp(-(moving ? 6 : 2.8) * dt))
    } else {
      if (wet) input.multiplyScalar(0.81)
      this.velocity.lerp(input, 1 - Math.exp(-(wet ? 6 : 22) * dt))
      if (this.speed < 0.025) this.velocity.set(0, 0)
    }
    // Substep sideways to avoid skipping a narrow roof or tunnelling
    // through a wall. Uphill steps follow the slope of the roof tiles.
    const steps = Math.ceil((this.speed * dt) / 0.3)
    for (let i = 0; i < steps; i++)
      for (const axis of ['x', 'y'] as const) {
        const delta = (this.velocity[axis] * dt) / steps
        if (!delta) continue
        p[axis] += delta
        const ground = world.floor(p.x, p.y)
        const top = world.roofAt(p)
        const nextPark = world.parkAt(p)
        const ledge = top ?? nextPark?.height
        if (ground === undefined || (ledge !== undefined && ledge > Math.max(position.y, surface) + 0.42)) {
          p[axis] -= delta
          continue
        }
        floor = ground
        roof = top
        park = nextPark
        surface = ledge ?? floor
      }
    this.grace = Math.max(0, this.grace - dt)
    if (!this.airborne && position.y > surface + 0.58) {
      this.airborne = true
      this.grace = 0.14
    }
    let y = surface
    if (this.airborne) {
      y = position.y + (this.vertical - 13 * dt) * dt
      this.vertical -= 26 * dt
      this.spin = Math.max(0, this.spin - dt)
      this.flip = this.spin ? Math.PI * 2 * T.MathUtils.smootherstep(1 - this.spin / 0.74, 0, 1) : 0
      if (y <= surface && this.vertical <= 0) {
        this.airborne = this.waterLeap = false
        this.impact = Math.min(1, -this.vertical / 13)
        this.jumps = this.spin = this.flip = this.vertical = this.grace = 0
        y = surface
      }
    }
    this.rooftop = !this.airborne && roof !== undefined
    const swimming = !this.airborne && !this.rooftop && world.openWater(p, floor)
    if (swimming && !this.swimming) this.splash = this.impact > 0 ? 1.1 : 0.54
    this.swimming = swimming
    this.spring = !this.airborne && !this.rooftop && !!park?.spring
    const travelled = Math.hypot(p.x - position.x, p.y - position.z)
    position.set(p.x, y, p.y)
    return travelled
  }
}
