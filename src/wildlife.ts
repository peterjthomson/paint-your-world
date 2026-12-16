import * as T from 'three'
import { dice } from './art'
import { tell, view } from './controls'
import { Critters, housePuppy, locals, type Critter } from './critters'
import type { Earth } from './earth'
import { Flocks } from './flocks'
import { Pets } from './pets'
import { chime } from './paint'
import { life, items, extent } from './life'
import type { Mode } from './rides'

const scratch = new T.Vector2()
const ground = (world: Earth, x: number, z: number) => {
  scratch.set(x, z)
  if (world.blocked(scratch) || world.inWater(scratch)) return
  return world.ground(x, z)
}
function roomFloor(x: number, z: number) {
  if (Math.abs(x) > 4.56 || Math.abs(z) > 3.41) return
  for (const item of items) {
    const p = life.layout[item]
    if (!p) continue
    const size = extent(item, p.turn)
    if (Math.abs(x - p.x) < size.x + 0.29 && Math.abs(z - p.z) < size.z + 0.29) return
  }
  return 0.04
}
type Floor = (x: number, z: number) => number | undefined
class Walker {
  p = new T.Vector3()
  goal = new T.Vector3()
  next = 0
  yaw = 0
  side = -1
  phase = 0
  stride = 0
  visible = false
  joy = 0
  idle = 0
  constructor(
    readonly animal: Critter,
    readonly seed: number,
  ) {}
  place(x: number, z: number, floor: Floor) {
    const y = floor(x, z)
    if (y === undefined) return false
    this.p.set(x, y, z)
    this.goal.copy(this.p)
    this.visible = true
    this.idle = 0
    return true
  }
  distance(p: T.Vector3) {
    return Math.hypot(this.p.x - p.x, this.p.z - p.z)
  }
  // Subdivide fast catch-up steps and slide along walls. A temporary goal
  // behind a corner must never pull a companion through the building.
  move(floor: Floor, dt: number, speed: number, look: number) {
    const dx = this.goal.x - this.p.x,
      dz = this.goal.z - this.p.z
    const dist = Math.hypot(dx, dz)
    let moved = 0
    if (dist > 0.105) {
      const travel = Math.min(dt * speed, dist)
      const steps = Math.ceil(travel / 0.155)
      const k = travel / dist / steps
      for (let i = 0; i < steps; i++) {
        const x = this.p.x,
          z = this.p.z
        const y = floor(x + dx * k, z + dz * k)
        if (y !== undefined) this.p.set(x + dx * k, y, z + dz * k)
        else {
          const a = floor(x + dx * k, z),
            b = floor(x, z + dz * k)
          if (a !== undefined && (Math.abs(dx) > Math.abs(dz) || b === undefined))
            this.p.set(x + dx * k, a, z)
          else if (b !== undefined) this.p.set(x, b, z + dz * k)
        }
        moved += Math.hypot(x - this.p.x, z - this.p.z)
      }
    }
    const walking = moved > 0.0001
    if (walking) look = Math.atan2(dx, dz)
    this.stride = T.MathUtils.damp(this.stride, walking ? 1 : 0, 11, dt)
    this.phase += Math.min((moved * 6.6) / this.animal.scale, dt * 17)
    this.idle = walking ? 0 : this.idle + dt
    const diff = look - this.yaw
    this.yaw += Math.atan2(Math.sin(diff), Math.cos(diff)) * (1 - Math.exp(-7 * dt))
    this.joy = Math.max(0, this.joy - dt)
  }
}

const firstSpots = [
  [-2.85, -0.51],
  [2.6, -1.8],
  [-3.79, -3.65],
  [3.27, -7.5],
  [-1.54, -10],
  [5.25, -12],
]
const houseSpots = [
  [-1.39, 2.52],
  [1.51, 2.52],
  [-3.35, 1.75],
  [3.38, 1.5],
  [2.71, -0.79],
  [-3.6, -0.43],
]
export class Wildlife {
  private sky = new Flocks()
  private models = new Critters(locals.length + 1)
  private pets: Pets
  private animals = [...locals, housePuppy].map((a, i) => new Walker(a, i))
  private time = 0
  private candidate?: Walker
  private cooldown = 0
  private skipped = new Set<Critter>()
  private rand = dice(816)
  private inside = false
  private wasWalking = false
  private world?: Earth
  private camera = new T.Vector3()
  private ray = new T.Raycaster()
  constructor(
    private scene: T.Scene,
    renderer: T.WebGLRenderer,
  ) {
    scene.add(this.sky.group, this.models.group)
    this.pets = new Pets(
      renderer,
      (a, adopted) => {
        this.candidate = undefined
        this.cooldown = this.time + 3
        for (const w of this.animals) {
          if (w.animal === a && adopted) w.joy = 1
          else if (this.pets.has(w.animal)) {
            w.visible = false
            w.next = 0
          }
        }
      },
      () => {
        if (this.candidate) this.skipped.add(this.candidate.animal)
        this.candidate = undefined
        this.cooldown = this.time + 4
      },
    )
  }
  private reset(parent: T.Scene, indoors: boolean) {
    parent.add(this.models.group)
    this.inside = indoors
    for (const w of this.animals) {
      w.visible = false
      w.next = 0
      w.joy = 0
    }
    this.candidate = undefined
    this.pets.offer()
    this.cooldown = this.time + 0.8
  }
  private spawn(w: Walker, p: T.Vector3, floor: Floor, near: boolean, initial: boolean) {
    const yaw = view.yaw,
      cos = Math.cos(yaw),
      sin = Math.sin(yaw)
    w.visible = false
    for (let i = 0; i < 12; i++) {
      const a = this.rand() * Math.PI * 2
      const r = near ? 1.26 : initial ? 6 + this.rand() * 23 : 18 + this.rand() * 12
      const start = i === 0 && initial ? firstSpots[w.seed] : undefined
      const [side, back] =
        i === 0 && near ? [1.21 * w.side, 0.12] : (start ?? [r * Math.cos(a), r * Math.sin(a)])
      const x = p.x + side * cos + back * sin,
        z = p.z - side * sin + back * cos
      if (!near && this.animals.some((b) => b.visible && Math.hypot(b.p.x - x, b.p.z - z) < 1.66)) continue
      if (!w.place(x, z, floor)) continue
      w.yaw = yaw + (w.seed % 2 ? -0.73 : 0.69)
      w.next = this.time + 1 + this.rand() * 3
      return
    }
    w.next = this.time + 1.5
  }
  private invite(w: Walker, p: T.Vector3) {
    // Come up on the nearest side. If a companion is already there, give
    // the newcomer room without running both animals through the player.
    const yaw = this.inside ? 0.305 : view.yaw
    const across = (w.p.x - p.x) * Math.cos(yaw) - (w.p.z - p.z) * Math.sin(yaw)
    w.side = across < 0 ? -1 : 1
    const companion = this.animals.find((other) => other.animal === this.pets.active)
    if (companion) companion.side = -w.side
    this.candidate = w
    this.skipped.delete(w.animal)
    this.pets.offer()
  }
  // Select a visible animal with the same pointer used to visit cottages.
  // A tap greets a wild animal. Adoption always takes a separate action.
  tap(x: number, y: number, cam: T.Camera, p: T.Vector3, inside: boolean) {
    if (this.inside !== inside) return false
    this.ray.setFromCamera(new T.Vector2((2 * x) / innerWidth - 1, 1 - (2 * y) / innerHeight), cam)
    let hit: Walker | undefined,
      nearest = Infinity
    for (const w of this.animals) {
      if (!w.visible || w.distance(p) > 14) continue
      const target = this.camera.copy(w.p)
      target.y += 0.57 * w.animal.scale
      const distance = this.ray.ray.origin.distanceTo(target)
      if (
        this.ray.ray.distanceSqToPoint(target) > (0.64 * w.animal.scale + 0.065) ** 2 ||
        distance >= nearest
      )
        continue
      if (!inside && this.world) {
        const d = w.distance(p)
        let blocked = false
        for (let i = 0.4; i < d; i += 0.4) {
          const k = i / d
          if (this.world.blocked(scratch.set(p.x + (w.p.x - p.x) * k, p.z + (w.p.z - p.z) * k))) {
            blocked = true
            break
          }
        }
        if (blocked) continue
      }
      hit = w
      nearest = distance
    }
    if (!hit) return false
    if (this.pets.has(hit.animal)) {
      hit.joy = 1
      chime()
      tell(this.pets.name(hit.animal) + ' ♥', 1300)
    } else {
      this.invite(hit, p)
      tell(hit.animal.name + ' is coming over!', 1200)
    }
    return true
  }
  private draw(w: Walker, dt: number, p: T.Vector3, yaw: number, floor: Floor) {
    const { animal } = w
    const d = w.distance(p)
    const friend = this.pets.active === animal
    const curious = w === this.candidate
    const following = friend || curious
    if (following) {
      const side = w.side
      const offset = innerWidth < 500 && !this.inside ? 1.04 : 1.21
      const x = p.x + side * offset * Math.cos(yaw),
        z = p.z - side * offset * Math.sin(yaw)
      // Keep a free space beside the player. If it is blocked, fall in behind.
      const open = floor(x, z)
      if (open !== undefined) w.goal.set(x, open, z)
      else if (d > 1.36 || d < 0.64) w.goal.copy(p).lerp(w.p, Math.min(1, 1.07 / (d || 1)))
      else w.goal.copy(w.p)
      const across = (w.p.x - p.x) * Math.cos(yaw) - (w.p.z - p.z) * Math.sin(yaw)
      const back = (w.p.x - p.x) * Math.sin(yaw) + (w.p.z - p.z) * Math.cos(yaw)
      if (side * across < 0 && Math.abs(back) < 0.89) {
        const sign = back > 0 ? 1 : -1
        const u = p.x + sign * 1.08 * Math.sin(yaw),
          v = p.z + sign * 1.08 * Math.cos(yaw)
        const y = floor(u, v)
        if (y !== undefined) w.goal.set(u, y, v)
      }
      const gap = w.distance(w.goal)
      const facing = yaw - side * 0.52
      w.move(floor, dt, Math.min(9, 1.43 + gap * 2.24), facing)
      if (friend && d > 4 && w.idle > 0.58) {
        w.visible = false
        w.next = 0
      }
      if (curious && (d > 17 || !w.visible || (w.idle > 2 && d > 3))) {
        this.candidate = undefined
        this.pets.offer()
        this.cooldown = this.time + 1.5
      } else if (curious) this.pets.offer(w.distance(p) < 2.46 ? animal : undefined)
    } else {
      if (this.time > w.next) {
        const a = this.rand() * Math.PI * 2
        const r = this.inside ? 0.91 : 1.12 + this.rand() * 3.42
        w.goal.set(w.p.x + r * Math.sin(a), 0, w.p.z + r * Math.cos(a))
        w.next = this.time + 3 + this.rand() * 4
      }
      w.move(floor, dt, animal.kind === 'squirrel' ? 1.89 : 0.92, w.yaw)
    }
    if (!w.visible) return
    const t = this.time + w.seed * 1.81
    this.models.draw(animal, w.p, w.yaw, w.phase, w.stride, t, d < 10, this.pets.has(animal), w.joy)
    if ((curious && d < 4) || w.joy > 0) this.models.heart(w.p, yaw, animal.scale, w.joy, t)
  }
  private choose(p: T.Vector3) {
    if (this.candidate || this.pets.active || this.time < this.cooldown) return
    let nearest = 3.65,
      choice: Walker | undefined
    for (const w of this.animals) {
      if (!w.visible || this.skipped.has(w.animal) || this.pets.has(w.animal)) continue
      const d = w.distance(p)
      if (d < nearest) {
        nearest = d
        choice = w
      }
    }
    if (choice) this.invite(choice, p)
  }
  street(world: Earth, p: T.Vector3, angle: number, mode: Mode, dt: number) {
    this.time += dt
    const initial = this.world !== world || this.inside
    if (initial) {
      if (this.world !== world) {
        this.sky.reset()
        this.skipped.clear()
      }
      this.world = world
      this.reset(this.scene, false)
    }
    const flying = mode === 'Plane',
      walking = mode === 'Walk'
    this.sky.update(p, flying ? angle - Math.PI : view.yaw, flying, dt, this.time)
    const onFootAgain = walking && !this.wasWalking
    this.wasWalking = walking
    if (!walking) {
      this.candidate = undefined
      this.pets.offer()
      this.cooldown = this.time + 1
    }
    this.models.begin()
    const floor: Floor = (x, z) => ground(world, x, z)
    if (!flying) {
      for (const w of this.animals) {
        const a = w.animal
        const friend = this.pets.active === a
        if (this.pets.has(a) ? !friend || !walking : a === housePuppy) {
          w.visible = false
          continue
        }
        if (
          initial ||
          (onFootAgain && friend) ||
          (w.visible ? w.distance(p) > (friend ? 8 : 36) : this.time >= w.next)
        ) {
          this.spawn(w, p, floor, friend, initial)
        }
      }
      if (walking) this.choose(p)
      for (const w of this.animals) if (w.visible) this.draw(w, dt, p, view.yaw, floor)
    }
    this.models.finish()
  }
  room(room: T.Scene, p: T.Vector3, dt: number) {
    this.time += dt
    if (!this.inside) this.reset(room, true)
    this.models.begin()
    let slot = 0
    for (const w of this.animals) {
      const a = w.animal
      if (a !== housePuppy && !this.pets.has(a)) continue
      if (!w.visible || roomFloor(w.p.x, w.p.z) === undefined) {
        w.visible = false
        const [x, z] = houseSpots[slot % houseSpots.length]
        for (let i = 0; i < 55; i++) {
          const xx = i ? this.rand() * 8 - 4 : x,
            zz = i ? this.rand() * 6 - 3 : z
          if (this.animals.some((u) => u.visible && Math.hypot(u.p.x - xx, u.p.z - zz) < 1)) continue
          if (!w.place(xx, zz, roomFloor)) continue
          w.yaw = 0.49
          w.next = this.time + 2 + this.rand() * 4
          break
        }
      }
      slot++
    }
    this.choose(p)
    for (const w of this.animals) if (w.visible) this.draw(w, dt, p, 0.305, roomFloor)
    this.models.finish()
  }
  pause() {
    this.pets.offer()
    this.models.group.visible = false
    this.sky.group.visible = false
  }
  resume() {
    this.models.group.visible = true
    this.sky.group.visible = true
  }
}
