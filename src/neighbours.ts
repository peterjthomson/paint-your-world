import { brushed } from './pigment'
import * as T from 'three'
import type { Earth } from './earth'

// A few non-interactive neighbours walk little stretches of pavement. They
// live outside the paintable world so passing through a cast never steals it.
const oval = new T.SphereGeometry(0.5, 10, 8)
const material = brushed(new T.MeshLambertMaterial())
const coats = ['#e99a59', '#e4bd89', '#9c7164', '#e1e3df', '#bc9989']
const shirts = ['#d25e4f', '#2b8293', '#d48b30', '#6c789f', '#4d9279']
const limit = 12
type Walk = { start: T.Vector2; direction: T.Vector2; length: number; seed: number }

export class Neighbours {
  readonly mesh = new T.InstancedMesh(oval, material, limit * 18)
  private walks: Walk[] = []
  constructor() {
    this.mesh.castShadow = this.mesh.receiveShadow = true
    this.mesh.frustumCulled = false
    this.mesh.count = 0
  }
  routes(world: Earth, at: T.Vector2) {
    const walks: Walk[] = []
    for (const street of world.streets) {
      const line = street.b.clone().sub(street.a)
      const length = line.length()
      if (street.path || street.width > 9 || length < 26) continue
      const direction = line.normalize()
      const sidewalk = new T.Vector2(direction.y, -direction.x)
      const along = at.clone().sub(street.a).dot(direction)
      // The phase depends on the geographic position, so walkers don't reset
      // as the player crosses a streaming boundary.
      for (
        let i = Math.max(0, Math.floor((along - 75) / 42));
        i * 42 < Math.min(length - 22, along + 65);
        i++
      ) {
        const side = i % 2 ? -1 : 1
        const start = street.a
          .clone()
          .addScaledVector(direction, 6 + i * 42)
          .addScaledVector(sidewalk, side * (street.width / 2 + 2.1))
        const end = Math.min(length - 12 - i * 42, 32)
        const mid = start.clone().addScaledVector(direction, end / 2)
        if (mid.distanceTo(at) > 74) continue
        let clear = true
        for (let t = 0; t <= end; t += 2) {
          const point = start.clone().addScaledVector(direction, t)
          if (world.blocked(point) || world.inWater(point)) {
            clear = false
            break
          }
        }
        if (!clear) continue
        const ll = world.location(start.x, start.y)
        walks.push({ start, direction, length: end, seed: Math.abs(Math.floor((ll.lon + ll.lat) * 1e5)) })
      }
    }
    walks.sort((a, b) => a.start.distanceToSquared(at) - b.start.distanceToSquared(at))
    this.walks = walks.slice(0, limit)
  }
  update(world: Earth, time: number) {
    const { mesh } = this
    mesh.count = 0
    const base = new T.Matrix4(),
      matrix = new T.Matrix4(),
      color = new T.Color()
    function part(tint: string, x: number, y: number, z: number, w: number, h: number, d: number) {
      matrix.makeScale(w, h, d).setPosition(x, y, z).premultiply(base)
      mesh.setMatrixAt(mesh.count, matrix)
      mesh.setColorAt(mesh.count++, color.set(tint))
    }
    for (const { start, direction, length, seed } of this.walks) {
      const t = (time * (0.84 + (seed % 4) * 0.08) + seed) % (length * 2)
      const s = t > length ? length * 2 - t : t
      const x = start.x + direction.x * s,
        z = start.y + direction.y * s
      const y = world.ground(x, z)
      if (y === undefined) continue
      const angle = Math.atan2(direction.x, direction.y) + (t > length ? Math.PI : 0)
      const gait = Math.sin(t * 5)
      base.makeRotationY(angle).setPosition(x, y + Math.abs(gait) * 0.044, z)
      const coat = coats[seed % coats.length],
        shirt = shirts[Math.floor(seed / 11) % shirts.length]
      const dark = '#402e37'
      part(shirt, 0, 0.67, 0, 0.61, 0.8, 0.49)
      part(coat, 0, 1.28, 0, 0.86, 0.76, 0.73)
      part('#fff2d8', 0, 1.17, 0.276, 0.48, 0.29, 0.24)
      part(dark, 0, 1.23, 0.4, 0.094, 0.075, 0.062)
      part('#9f6247', 0, 0.73, -0.235, 0.43, 0.49, 0.22)
      part('#f7bf6a', 0, 0.78, -0.324, 0.36, 0.17, 0.07)
      for (const side of [-1, 1]) {
        const swing = side * gait
        part(coat, 0.255 * side, 1.58, 0, 0.23, seed % 3 ? 0.25 : 0.52, 0.19)
        part('#ffbdb2', 0.255 * side, 1.61, 0.044, 0.136, seed % 3 ? 0.15 : 0.39, 0.13)
        part(dark, 0.153 * side, 1.334, 0.333, 0.066, 0.114, 0.054)
        part(shirt, 0.3 * side, 0.69, -swing * 0.09, 0.17, 0.37, 0.18)
        part(coat, 0.309 * side, 0.52, -swing * 0.16, 0.148, 0.16, 0.16)
        part('#374656', 0.135 * side, 0.261, swing * 0.102, 0.221, 0.407, 0.216)
      }
    }
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }
  dispose() {
    this.mesh.removeFromParent()
    this.mesh.dispose()
  }
}
