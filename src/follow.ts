import { MathUtils, Vector2, Vector3 } from 'three'
import type { Earth } from './earth'

const { clamp, smoothstep } = MathUtils
const origin = new Vector2()

type Motion = {
  heading: number
  moving: boolean
  walking: boolean
  steering: boolean
  looking: boolean
}

// The orbit can turn independently of the direction the player is holding.
// Only a new gesture, a change of direction or a manual look re-aims the stick.
export class FollowCamera {
  private stick = new Vector2()
  private autoTurn = 0
  private anchor = new Vector3()
  private lift = 0
  private moving = false
  private steering = false
  private elapsed = Infinity
  private blend = 1

  reset(position: Vector3) {
    this.stick.set(0, 0)
    this.autoTurn = 0
    this.anchor.copy(position)
    this.lift = 0
    this.elapsed = Infinity
    this.moving = this.steering = false
    this.blend = 1
  }

  walk(input: Vector2, yaw: number) {
    if (!input.lengthSq()) {
      this.stick.set(0, 0)
      return input
    }
    if (this.stick.dot(input) < 0.85 * input.length()) {
      this.stick.copy(input).normalize()
      this.autoTurn = 0
      this.elapsed = 0
    }
    return input.rotateAround(origin, this.autoTurn - yaw)
  }

  update(dt: number, yaw: number, { heading, moving, walking, steering, looking }: Motion) {
    const corner = steering && !this.steering && this.blend === 1
    if (looking || (moving && !this.moving) || corner) this.elapsed = 0
    this.steering = steering
    this.moving = moving
    this.elapsed += dt
    // At driving speeds a long hold could put a full turn between camera and road.
    const delay = walking ? 1 : 0.55
    this.blend = smoothstep(this.elapsed - delay, 0, walking ? 1 : 0.65)
    if (!moving || looking || !this.blend) return yaw

    const angle = Math.atan2(Math.sin(heading - yaw), Math.cos(heading - yaw))
    const step = dt * this.blend
    const limit = (walking ? 1.48 : 3.6) * step
    const turn = clamp(angle * (1 - Math.exp(-(walking ? 2.1 : 3.6) * step)), -limit, limit)
    // Subtract only the automatic part from held input. A manual orbit still steers.
    if (walking) this.autoTurn += turn
    return yaw + turn
  }

  // Stay put during the delay, except when the subject approaches the edge.
  // Let vertical movement through jumps and changes in terrain track as usual.
  focus(position: Vector3, distance: number, aspect: number, yaw: number) {
    const dx = this.anchor.x - position.x
    const dz = this.anchor.z - position.z
    // More room sideways on a wide display. Keep extra space between the
    // lens and a character walking towards it, especially when zoomed in.
    const side = dx * Math.cos(yaw) - dz * Math.sin(yaw)
    const depth = dx * Math.sin(yaw) + dz * Math.cos(yaw)
    const width = distance * Math.min(0.5, aspect * 0.29)
    const range = depth < 0 ? Math.max(0.3, Math.min(distance * 0.27, distance - 3.6)) : distance * 0.43
    const offset = Math.hypot(side / width, depth / range)
    const scale = Math.min(1, (1 - this.blend) / Math.max(0.001, offset))
    this.anchor.set(position.x + dx * scale, position.y, position.z + dz * scale)
    return this.anchor.clone()
  }

  // Trace from the character, which can be off centre during the follow delay.
  // Test the final lens position too, even when the hill crests before it.
  clearTerrain(world: Pick<Earth, 'ground'>, player: Vector3, focusY: number, eye: Vector3, dt: number) {
    const dx = eye.x - player.x
    const dz = eye.z - player.z
    const dy = eye.y - focusY
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.5))
    // Leave room for the near plane while still allowing a low manual orbit.
    const clearance = clamp((Math.min(focusY, eye.y) - player.y) * 0.75, 0.5, 1.2)
    let required = 0
    for (let i = 1; i <= steps; i++) {
      const t = i / steps
      const ground = world.ground(player.x + dx * t, player.z + dz * t)
      if (ground === undefined) continue
      // Raising the lens by one metre raises this point on the sightline by t metres.
      required = Math.max(required, (ground + clearance - focusY) / t - dy)
    }
    // Clear rising ground immediately, then ease back to the chosen pitch.
    this.lift = Math.max(required, MathUtils.damp(this.lift, 0, 9, dt))
    if (this.lift < 0.001) return

    // Stay on the cleared ray without zooming out as the camera swings up.
    const rise = dy + this.lift
    const scale = Math.min(1, Math.hypot(dx, dy, dz) / Math.hypot(dx, rise, dz))
    eye.set(player.x + dx * scale, focusY + rise * scale, player.z + dz * scale)
  }
}
