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
import { get, settings, tell, tool, view, steering, lift, lastLook } from './controls'
import { nearest, type Earth, type Street } from './earth'
import type { Paint } from './paint'

const modes = { Walk: PersonWalking, Bike, Scooter, Car: CarFront, Train: TrainFront, Boat: Ship, Plane }
// Pitch, chase distance and focus height. Frame a stretch of the trail
// behind the car and train, and leave space above the pilot for the horizon.
export const framing = {
  Walk: [0.17, 6.5, 1.86],
  Bike: [0.22, 7.1, 1.76],
  Scooter: [0.19, 6.6, 1.64],
  Car: [0.265, 7.65, 1.55],
  Train: [0.345, 10.3, 1.83],
  Boat: [0.24, 8.6, 1.64],
  Plane: [0.44, 9.8, 2.05],
}
export type Mode = keyof typeof modes
const speed = { Walk: 3, Bike: 6, Scooter: 5, Car: 11, Train: 13, Plane: 19, Boat: 9 }
const effect = {
  Walk: '',
  Car: 'Snail trail',
  Train: 'Rail glow',
  Plane: 'Paint spray',
  Boat: 'Colour wake',
  Bike: 'Dotted trail',
  Scooter: 'Star trail',
}
const dark = '#324754',
  gold = '#ffbb36',
  cream = '#fff3ce',
  red = '#e1473e',
  teal = '#1c999e'
const paintwork = new T.MeshStandardMaterial({ color: red })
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
      materials.set(color, new T.MeshStandardMaterial({ color }))
    const m = new T.Mesh(g, color === 'paint' ? paintwork : materials.get(color))
    m.scale.set(w, h, d)
    m.position.set(x, y, z)
    m.castShadow = true
    m.receiveShadow = true
    group.add(m)
    return m
  }
  function wheels(track: number, r: number, offset: number, tint = cream) {
    for (const z of [-offset, offset])
      for (const sign of track ? [-1, 1] : [1]) {
        shape(wheel, dark, sign * track, r, z, r * 0.66, r * 2, r * 2)
        shape(wheel, tint, sign * track, r, z, r * 0.73, r * 1.38, r * 1.38)
        shape(wheel, teal, sign * track, r, z, r * 0.8, r * 0.6, r * 0.6)
      }
  }
  const propeller = new T.Group()
  if (mode === 'Car') {
    wheels(0.83, 0.34, 0.86)
    shape(box, 'paint', 0, 0.65, 0, 1.78, 0.68, 2.71)
    shape(box, dark, 0, 0.99, -0.18, 1.29, 0.11, 1.5)
    shape(box, cream, 0, 1.03, 0.87, 1.48, 0.08, 0.92)
    shape(box, cream, 0, 0.69, -1.36, 0.61, 0.22, 0.05)
    for (const s of [-1, 1]) {
      shape(box, cream, 0, 0.46, 1.36 * s, 1.81, 0.16, 0.15)
      shape(ball, '#fff8a6', s * 0.58, 0.83, 1.34, 0.36, 0.32, 0.1)
      shape(box, '#b62a47', s * 0.59, 0.77, -1.34, 0.36, 0.19, 0.14)
      shape(box, cream, s * 0.875, 0.78, 0, 0.03, 0.115, 2.31)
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
    propeller.add(blade)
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
  return { group, propeller }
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
  velocity = 0
  private aimHeight = 12
  private bank = 0
  private climb = 0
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
  ) {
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
      this.painting = !(this.painting && settings.tool === 'brush')
      if (this.painting) tool('brush')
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
    get('toggleRide').replaceChildren(createElement(modes[this.mode]), this.mode)
    get('flow').hidden = this.mode === 'Walk' || !this.canSpray
    get('cruise').hidden = this.mode !== 'Plane'
    get('cruise').replaceChildren(
      createElement(this.cruising ? ArrowDown : ArrowUp),
      this.cruising ? 'Paint run' : 'Fly high',
    )
    const active = this.painting && settings.tool === 'brush' && this.canSpray
    get('flow').replaceChildren(createElement(Waves), effect[this.mode] + (active ? ' on' : ' off'))
    get('flow').setAttribute('aria-pressed', String(active))
  }
  choose(name: Mode) {
    if (!this.world) return
    const p = this.p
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
    this.mode = name
    this.velocity = 0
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
    this.rider.scale.setScalar(
      walking ? 1 : name === 'Car' || name === 'Plane' || name === 'Boat' ? 0.72 : 0.84,
    )
    this.rider.position.set(
      0,
      { Walk: 0, Bike: 0.5, Scooter: 0.24, Car: 0.69, Train: 1.12, Boat: 0.64, Plane: 1.04 }[name],
      name === 'Train' ? -0.65 : name === 'Bike' ? -0.17 : 0,
    )
    p.y = (this.world.floor(p.x, p.z) ?? p.y) + this.altitude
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
      tool('brush')
      const message =
        name === 'Train'
          ? this.railway
            ? 'Following the railway'
            : this.track
              ? 'Magic rails follow the street'
              : 'Magic rails · Steer with A and D'
          : name === 'Plane'
            ? 'C to fly high · E to climb · Q to descend'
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
    const { mode, world, p } = this
    const input = steering()
    const train = mode === 'Train',
      plane = mode === 'Plane'
    if (!train || !this.track) this.heading -= input.x * dt * (plane ? 1.25 : 1.9)
    view.yaw -= input.x * dt * (plane ? 1.25 : 1.9)
    if (input.y && !(train && this.track) && performance.now() - lastLook > 1400) {
      const offset = this.heading - view.yaw
      view.yaw += Math.atan2(Math.sin(offset), Math.cos(offset)) * (1 - Math.exp(-3.8 * dt))
    }
    const distance = -input.y * speed[mode] * dt
    const next =
      train && this.track
        ? this.follow(distance)
        : new T.Vector2(p.x - Math.sin(this.heading) * distance, p.z - Math.cos(this.heading) * distance)
    const ground = world.floor(next.x, next.y)
    const moving =
      distance !== 0 &&
      ground !== undefined &&
      (plane || train || !world.blocked(next)) &&
      Math.hypot(next.x - p.x, next.y - p.z) > 0.0001
    this.velocity = moving ? Math.abs(input.y) * speed[mode] : 0
    if (moving) p.set(next.x, ground!, next.y)
    if (plane) {
      const vertical = lift()
      if (vertical) this.setHeight(this.aimHeight + vertical * dt * 46)
      const height = world.obstacle(next)?.height ?? 0
      const step = new T.Vector2(-Math.sin(this.heading), -Math.cos(this.heading)).multiplyScalar(
        Math.sign(distance),
      )
      let target = Math.max(this.aimHeight, height + 4)
      for (let i = 2; i <= 18 && this.altitude < 60; i += 2) {
        const roof = world.obstacle(next.clone().addScaledVector(step, i))
        if (roof) target = Math.max(target, (roof.height + 6) * (1 - i / 24))
      }
      const climb = T.MathUtils.clamp((target - this.altitude) * 3, -58, 58)
      this.altitude = Math.max(height + 3, this.altitude + climb * dt)
      this.bank = T.MathUtils.damp(this.bank, input.x * 0.52, 5, dt)
      this.climb = T.MathUtils.damp(this.climb, -climb * 0.0037, 4, dt)
      this.player.rotation.z = this.bank
      this.player.rotation.x = this.climb
      p.y = (ground ?? world.floor(p.x, p.z) ?? 0) + this.altitude + Math.sin(time * 2) * 0.19
      this.vehicles.get(mode)!.propeller.rotation.z = time * 23
    }
    this.player.rotation.y = this.heading + Math.PI
    paintwork.color.set(settings.color)
    const active = this.painting && settings.tool === 'brush' && this.canSpray
    if (get('flow').getAttribute('aria-pressed') !== String(active) || get('flow').hidden === this.canSpray)
      this.refresh()
    if (train) this.tracks(time, active)
    if (active && moving) this.paint.drive(mode, this.heading, dt)
    else this.paint.stopTrail()
  }
}
