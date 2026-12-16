import { MathUtils, Vector2, Vector3 } from 'three'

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
  private moving = false
  private steering = false
  private elapsed = Infinity
  private blend = 1

  reset(position: Vector3) {
    this.stick.set(0, 0)
    this.autoTurn = 0
    this.anchor.copy(position)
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
}
