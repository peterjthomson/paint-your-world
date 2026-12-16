import * as T from 'three'

const tau = Math.PI * 2
const { smoothstep } = T.MathUtils

// Fabric gores share seams, with a shallow scallop along the flying edge.
function parachute() {
  const group = new T.Group()
  const positions: number[] = [],
    colours: number[] = [],
    indices: number[] = [],
    cords: T.Vector3[] = []
  const straps = [-1, 1].map((s) => new T.Vector3(s * 0.42, 0, 0))
  for (let i = 0; i < 16; i++) {
    const tint = new T.Color(['#f86339', '#ffd342', '#fff8d5', '#1ea5a1'][i % 4])
    for (let row = 0; row <= 8; row++)
      for (let k = 0; k <= 4; k++) {
        const a = (tau * (i + k / 4)) / 16,
          b = (row * Math.PI) / 16
        const r = 2.37 * Math.sin(b)
        const point = new T.Vector3(
          r * Math.cos(a),
          3.07 + 1.24 * Math.cos(b) + 0.113 * Math.sin((k * Math.PI) / 4) * Math.sin(b),
          r * Math.sin(a) * 0.81,
        )
        if (row === 8 && !k) cords.push(straps[Number(point.x > 0)], point)
        const n = positions.length / 3
        positions.push(...point.toArray())
        colours.push(...tint.toArray())
        if (k && row) indices.push(n - 6, n - 5, n, n - 6, n, n - 1)
      }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colours, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const fabric = new T.Mesh(geo, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }))
  group.add(
    fabric,
    new T.LineSegments(
      new T.BufferGeometry().setFromPoints(cords),
      new T.LineBasicMaterial({ color: '#fff5cf' }),
    ),
  )
  group.position.y = 1.22
  return group
}

export class Transfer {
  private canopy = parachute()
  private streaks = new T.InstancedMesh(
    new T.SphereGeometry(1, 6, 4),
    new T.MeshBasicMaterial({ transparent: true, opacity: 0.88, depthWrite: false }),
    28,
  )
  private pose = new T.Object3D()
  private elapsed = 0
  private duration = 0
  private height = 0
  private vehicle?: T.Group
  private seat = new T.Vector3()
  private scale = 1
  pulse = 0
  constructor(
    body: T.Group,
    private rider: T.Group,
  ) {
    body.add(this.canopy, this.streaks)
    this.canopy.visible = this.streaks.visible = false
    this.streaks.frustumCulled = false
    for (let j = 0; j < 28; j++)
      this.streaks.setColorAt(j, new T.Color(['#fffbe2', '#91fff5', '#ffc450'][j % 3]))
  }
  get dropping() {
    return this.height > 0
  }
  get progress() {
    return this.duration ? Math.min(1, this.elapsed / this.duration) : 1
  }
  reset() {
    if (this.vehicle) {
      this.vehicle.scale.setScalar(1)
      this.vehicle.visible = true
    }
    this.vehicle = undefined
    this.canopy.visible = this.streaks.visible = false
    this.rider.rotation.x = 0
    this.duration = this.pulse = this.height = 0
    delete document.body.dataset.transfer
  }
  begin(height: number, vehicle?: T.Group) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    this.vehicle = vehicle
    this.elapsed = 0
    this.height = height
    this.duration = height ? Math.min(3.55, 1.82 + height * 0.009) : 0.57
    this.seat.copy(this.rider.position)
    this.scale = this.rider.scale.x
    document.body.dataset.transfer = height ? 'skydive' : 'swap'
    this.update(0)
  }
  update(dt: number) {
    if (!this.duration) return 0
    this.elapsed += dt
    const t = this.progress
    const airborne = this.dropping
    const reveal = airborne ? smoothstep(t, 0.85, 1) : smoothstep(t, 0, 0.55)
    this.pulse = Math.sin(t * Math.PI)
    if (this.vehicle) {
      this.vehicle.visible = reveal > 0.01
      this.vehicle.scale.setScalar(reveal + 0.09 * Math.sin(reveal * Math.PI))
    }
    const open = airborne ? smoothstep(t, 0.19, 0.42) * (1 - smoothstep(t, 0.84, 0.956)) : 0
    this.canopy.visible = open > 0.005
    this.canopy.scale.set(open, Math.pow(open, 0.55), open)
    this.canopy.rotation.z = Math.sin(t * 11) * 0.084
    this.rider.position.copy(this.seat).multiplyScalar(reveal)
    this.rider.position.y += airborne ? 0 : 0.45 * Math.sin(Math.PI * reveal)
    this.rider.scale.setScalar(1 - (1 - this.scale) * reveal)
    this.rider.rotation.x = airborne ? 1.23 * Math.sin(Math.PI * Math.min(1, t / 0.42)) - 0.13 * open : 0
    this.streaks.visible = t < 1
    const pose = this.pose
    for (let i = 0; i < this.streaks.count; i++) {
      const a = i * 2.4,
        radius = 1.1 + (i % 4) * 0.374
      const u = (t * (airborne ? 3 : 1) + i * 0.618) % 1
      const r = radius * (0.71 + 0.79 * u),
        y = r * Math.sin(a)
      pose.position.set(r * Math.cos(a), airborne ? -2 + u * 6 : 1 + y, airborne ? y : 2 - 5 * u)
      const width = Math.sin(Math.PI * u) * this.pulse
      pose.scale.set(
        0.028 * width,
        airborne ? width * 0.654 : 0.026 * width,
        airborne ? 0.028 * width : width * 0.735,
      )
      pose.updateMatrix()
      this.streaks.setMatrixAt(i, pose.matrix)
    }
    this.streaks.instanceMatrix.needsUpdate = true
    // Accelerate into free fall, brake as the canopy catches, then flare.
    const descent = t < 0.32 ? 1 - 4.5 * t * t : 0.5392 * ((1 - t) / 0.68) ** 1.65
    const offset = this.height * descent
    if (t === 1) this.reset()
    return offset
  }
}
