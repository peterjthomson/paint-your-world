import * as T from 'three'
import type { Motion } from './motion'
import type { Mode } from './rides'

const count = 192
const white = new T.Color('#f7ffff'),
  foam = new T.Color('#adfcff')
const gold = new T.Color('#ffbd28'),
  dust = new T.Color('#ddd3cb')

// A bounded pool in world space. Foam, dust and vapour should keep
// moving after the rider turns, including when the trail is switched off.
export class Wake {
  private spray = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshBasicMaterial({ transparent: true, opacity: 0.78, depthWrite: false }),
    count,
  )
  private drops = Array.from({ length: count }, () => ({
    pos: new T.Vector3(),
    velocity: new T.Vector3(),
    tint: new T.Color(),
    age: 1,
    life: 0,
    size: 0,
    gravity: 0,
  }))
  private next = 0
  private emitted = 0
  private matrix = new T.Matrix4()
  private ribbons = [-1, 1].map((side) => {
    const geometry = new T.BufferGeometry()
    const positions = new T.BufferAttribute(new Float32Array(96 * 2 * 3), 3)
    const colors = new T.BufferAttribute(new Float32Array(96 * 2 * 4), 4)
    const indices = []
    for (let i = 0; i < 190; i += 2) indices.push(i, i + 1, i + 2, i + 2, i + 1, i + 3)
    geometry.setIndex(indices)
    geometry.setAttribute('position', positions)
    geometry.setAttribute('color', colors)
    const mesh = new T.Mesh(
      geometry,
      new T.MeshBasicMaterial({
        transparent: true,
        depthWrite: false,
        vertexColors: true,
        side: T.DoubleSide,
        forceSinglePass: true,
      }),
    )
    mesh.frustumCulled = false
    const path: { point: T.Vector3; width: T.Vector3; age: number }[] = []
    return { mesh, positions, colors, side, path }
  })
  private rings = Array.from({ length: 5 }, () => {
    const mesh = new T.Mesh(
      new T.RingGeometry(0.946, 1, 48),
      new T.MeshBasicMaterial({
        color: '#ebffff',
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
      }),
    )
    mesh.rotation.set(-Math.PI / 2, 0, 0, 'YXZ')
    return { mesh, age: 0, radius: 0, boat: false }
  })
  private ripple = 0
  private ringAt(p: T.Vector3, radius: number, waterline?: number, yaw = 0) {
    const ring = this.rings[this.ripple++ % this.rings.length]
    ring.radius = radius
    ring.age = 0
    ring.boat = waterline !== undefined
    ring.mesh.position.copy(p).y = waterline === undefined ? p.y + 0.115 : waterline + 0.04
    ring.mesh.rotation.y = yaw
    ring.mesh.visible = true
  }
  burst(p: T.Vector3, wet: boolean, strength = 1) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    if (wet) this.ringAt(p, 3.45 * strength)
    for (let i = 0; i < (wet ? 108 : 44) * strength; i++) {
      const drop = this.drops[this.next++ % count]
      const a = i * 2.4,
        r = 0.42 + Math.random() * 0.48
      const force = (1 + Math.random() * 4) * strength
      drop.pos.set(p.x + Math.cos(a) * r, p.y + 0.14, p.z + Math.sin(a) * r)
      drop.velocity.set(
        Math.cos(a) * force,
        (wet ? 9 : 4) * (0.38 + Math.random() * 0.62) * strength,
        Math.sin(a) * force,
      )
      drop.gravity = 17
      drop.age = 0
      drop.life = 0.5 + Math.random() * 0.6
      drop.size = strength * (0.055 + Math.random() * 0.138)
      drop.tint.copy(i % 3 === 0 ? white : wet ? foam : gold)
    }
  }
  private rippleTime = 0
  constructor(scene: T.Scene) {
    scene.add(...this.rings.map((r) => r.mesh))
    this.spray.frustumCulled = false
    scene.add(this.spray, ...this.ribbons.map((r) => r.mesh))
    this.clear()
  }
  clear() {
    for (const r of this.ribbons) {
      r.path.length = 0
      r.mesh.visible = false
    }
    for (const r of this.rings) r.mesh.visible = false
    this.rippleTime = 0
    this.spray.count = 0
    this.emitted = 0
    this.drops.forEach((d) => (d.life = 0))
  }
  update(
    player: T.Group,
    mode: Mode,
    motion: Motion,
    rolling: boolean,
    dt: number,
    {
      swimming = false,
      wings,
      waterline,
    }: {
      swimming?: boolean
      wings?: { side: number; tip: T.Object3D }[]
      waterline?: number
    },
  ) {
    const moving = swimming && motion.speed > 0.1
    if (swimming && (this.rippleTime -= dt) <= 0) {
      this.ringAt(player.position, moving ? 1.46 : 1.1)
      this.rippleTime = moving ? 0.29 : 0.75
    }
    if (waterline !== undefined && motion.pace < 0.12 && (this.rippleTime -= dt) <= 0) {
      this.ringAt(player.position, 0.6, waterline, player.rotation.y)
      this.rippleTime = 0.72
    }
    for (const ring of this.rings) {
      if (!ring.mesh.visible) continue
      const t = Math.min(1, (ring.age += dt))
      ring.mesh.material.opacity = (ring.boat ? 0.45 : 0.72) * (1 - t)
      const radius = (ring.boat ? 0.94 : 0.28) + ring.radius * Math.sqrt(t)
      ring.mesh.scale.set(radius, ring.boat ? radius + 0.62 : radius, 1)
      ring.mesh.visible = t < 1
    }
    const sea = swimming || mode === 'Jet Ski' || mode === 'Boat' || mode === 'Hovercraft'
    const stern = mode === 'Boat' ? -1.24 : -0.84
    const beam = mode === 'Boat' ? 0.87 : 0.49
    const flying = mode === 'Plane'
    const sliding = motion.drift && Math.abs(motion.slip) > 0.17
    const active =
      !swimming &&
      motion.pace > 0.1 &&
      (sea || (flying && (motion.boost || rolling || Math.abs(motion.turn) > 0.35)))
    const pace = swimming ? Math.min(0.25, motion.speed / 14) : Math.min(motion.pace, 1.6)
    const lifetime = sea ? 0.8 : 0.47
    for (const { path, mesh, positions, colors, side } of this.ribbons) {
      for (const item of path) item.age += dt
      while (path.length && path[path.length - 1].age >= lifetime) path.pop()
      if (active) {
        const tip = wings?.find((wing) => wing.side === side)?.tip
        const point = new T.Vector3()
        if (tip) tip.getWorldPosition(point)
        else {
          point.set(side * beam, 0, stern)
          point.applyQuaternion(player.quaternion).add(player.position)
          point.y = (waterline ?? player.position.y) + 0.04
        }
        const width = new T.Vector3(side, 0, 0).applyQuaternion(player.quaternion)
        if (sea) width.y = 0
        path.unshift({ point, width, age: 0 })
        if (path.length > 96) path.pop()
      }
      mesh.visible = path.length > 1
      if (!mesh.visible) continue
      path.forEach(({ point, width, age }, i) => {
        const t = age / lifetime
        const center = sea ? 2.4 * t : 0
        const radius = sea ? 0.12 + 0.4 * t : 0.039 + 0.055 * t
        for (let j = 0; j < 2; j++) {
          const delta = center + radius * (2 * j - 1)
          positions.setXYZ(
            i * 2 + j,
            point.x + width.x * delta,
            point.y + width.y * delta,
            point.z + width.z * delta,
          )
          colors.setXYZW(i * 2 + j, 0.88, 1, 1, (1 - t) * (sea ? 0.54 : 0.8))
        }
      })
      positions.needsUpdate = colors.needsUpdate = true
      mesh.geometry.setDrawRange(0, 6 * (path.length - 1))
    }

    if (!flying && mode !== 'Submarine' && (sea || sliding || motion.boost)) {
      this.emitted += dt * (sea ? 178 : 103) * pace
      while (this.emitted >= 1) {
        this.emitted--
        const d = this.drops[this.next++ % count]
        const side = this.next % 2 ? 1 : -1
        const spark = motion.boost || motion.charge >= 1
        d.pos
          .set(side * (sea ? beam : mode === 'Car' ? 0.81 : 0.28), 0.2, swimming ? 0.1 : sea ? stern : -0.94)
          .applyQuaternion(player.quaternion)
          .add(player.position)
        const spread = (0.65 + Math.random()) * (sliding ? 4.5 : 2.5)
        d.velocity
          .set(side * spread, Math.random() * (swimming ? 1.8 : sea ? 4.9 : 3.8), -Math.random() * 3)
          .applyQuaternion(player.quaternion)
        d.age = 0
        d.gravity = sea ? 10 : 5
        d.life = 0.32 + Math.random() * 0.45
        d.size = (0.036 + Math.random() * 0.09) * (spark ? 0.91 : 1)
        d.tint.copy(Math.random() < 0.4 ? white : spark ? gold : sea ? foam : dust)
      }
    }
    const mesh = this.spray
    mesh.count = 0
    for (const d of this.drops) {
      d.age += dt
      if (d.age >= d.life) continue
      d.velocity.y -= d.gravity * dt
      d.pos.addScaledVector(d.velocity, dt)
      const r = d.size * (1 - d.age / d.life)
      mesh.setMatrixAt(mesh.count, this.matrix.makeScale(r, sea ? 1.5 * r : r, r).setPosition(d.pos))
      mesh.setColorAt(mesh.count++, d.tint)
    }
    if (mesh.count) {
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
  }
}
