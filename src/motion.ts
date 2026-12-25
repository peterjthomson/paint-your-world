import { MathUtils } from 'three'
import type { Mode } from './rides'

const { clamp, damp, smoothstep } = MathUtils
// Metres per second and metres per second squared. Separate braking from
// rolling resistance so letting go is gentler than changing direction.
const tuning = {
  'Quad bike': { top: 13, thrust: 16, drag: 6 },
  Hovercraft: { top: 21, thrust: 11, drag: 3 },
  Submarine: { top: 9, thrust: 6, drag: 3 },
  Walk: { top: 3, thrust: 10, drag: 6 },
  Bike: { top: 7, thrust: 6, drag: 4 },
  Scooter: { top: 6, thrust: 7, drag: 4 },
  Car: { top: 15, thrust: 12, drag: 7 },
  Train: { top: 15, thrust: 7, drag: 5 },
  Boat: { top: 10, thrust: 6, drag: 4 },
  Plane: { top: 32, thrust: 18, drag: 9 },
  'Jet Ski': { top: 18, thrust: 14, drag: 8 },
}

export class Motion {
  speed = 0
  turn = 0
  slip = 0
  burst = 0
  charge = 0
  drift = false
  boost = false
  pace = 0

  carry(mode: Mode, speed: number) {
    const top = tuning[mode].top
    this.speed = clamp(speed, -top * 0.58, top * 1.16)
    this.pace = Math.abs(this.speed) / top
  }
  stop() {
    this.speed = this.slip = this.burst = this.charge = this.pace = 0
    this.drift = this.boost = false
  }

  // Positive steering turns right. The body turns first and traction
  // gradually brings the travel direction back in line with the nose.
  step(mode: Mode, dt: number, throttle: number, steer: number, boost: boolean, slide: boolean, rain = 0) {
    const plane = mode === 'Plane',
      ski = mode === 'Jet Ski',
      hover = mode === 'Hovercraft',
      quad = mode === 'Quad bike',
      sub = mode === 'Submarine'
    const { top, thrust, drag } = tuning[mode]
    const traction = mode === 'Car' || quad ? 1 - rain * 0.44 : 1
    const sliding = (ski || mode === 'Car' || hover || quad) && slide && this.speed > 4
    this.burst = Math.max(0, this.burst - dt)
    if (this.drift && !slide && this.charge >= 1 && throttle >= 0) this.burst = 0.95
    this.drift = sliding
    this.charge = sliding ? Math.min(1, this.charge + Math.abs(this.slip) * 3.6 * dt) : 0
    if (throttle < 0) this.burst = 0
    this.boost = throttle >= 0 && !sliding && (boost || this.burst > 0)
    // Give the plane twice the boost speed in the same run-up time.
    const boostScale = plane ? 2 : 1
    const target = this.boost
      ? top * (this.burst > 0 ? 1.85 : 1.6 * boostScale)
      : throttle < 0
        ? throttle * (plane ? 19 : top * 0.58)
        : throttle * top
    const braking = target * this.speed < 0
    const rate = braking
      ? thrust * 2.3 * traction
      : this.boost
        ? thrust * (this.burst > 0 ? 2.8 : 1.65 * boostScale)
        : Math.abs(target) < Math.abs(this.speed)
          ? drag + Math.abs(this.speed) * 0.24
          : thrust * (1.25 - (0.5 * Math.abs(this.speed)) / top)
    this.speed += clamp(target - this.speed, -rate * dt, rate * dt)
    this.pace = Math.abs(this.speed) / top
    this.turn = damp(this.turn, steer, plane ? 4.3 : sub ? 3.6 : hover ? 5 : ski ? 7 : quad ? 14 : 10, dt)
    const yawRate = sub
      ? 1.08
      : quad
        ? (sliding ? 3.22 : 2.58) / (1 + 0.38 * this.pace)
        : hover
          ? sliding
            ? 2.5
            : 1.74
          : plane
            ? 1.31 / (1 + 0.36 * this.pace)
            : sliding
              ? ski
                ? 2.55
                : 2.25
              : (ski ? 2.3 : 2) / (1 + 0.55 * this.pace)
    const yaw = -this.turn * yawRate * dt
    const grip = sliding
      ? hover
        ? 1.34
        : 2.1
      : hover
        ? 2.85
        : quad
          ? 8
          : sub
            ? 3.5
            : ski
              ? 5
              : mode === 'Car'
                ? 13
                : 0
    // Integrate continuous steering and exponential slip recovery together.
    const recovery = Math.exp(-grip * traction * dt)
    this.slip =
      grip && dt > 0
        ? clamp(this.slip * recovery - ((yaw / dt) * (1 - recovery)) / (grip * traction), -1.08, 1.08) *
          (sliding ? 1 : smoothstep(Math.abs(this.speed), 0, 3))
        : 0
    return yaw
  }
}
