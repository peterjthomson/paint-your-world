import * as T from 'three'
import { DecalGeometry } from 'three/addons/geometries/DecalGeometry.js'
import { FeatureLayer } from 'three-map-terrain'
import type { Mode } from './rides'
import { atlas, trailStyle } from './patterns'
import { get, settings, tell, tool } from './controls'
import { read, save } from './storage'
import { relief } from './tiles'
import type { Earth, Point } from './earth'

type Mark = Point & {
  y: number
  relief?: number
  normal: number[]
  rotation: number
  color: string
  size: number
  pattern: number
  owner: string
}
type Cast = { mark: Mark; from: T.Vector3; to: T.Vector3; age: number }
const material = new T.MeshBasicMaterial({
  map: atlas,
  vertexColors: true,
  transparent: true,
  alphaTest: 0.09,
  forceSinglePass: true,
  polygonOffset: true,
  polygonOffsetFactor: -2,
  polygonOffsetUnits: -12,
  depthWrite: false,
})
const up = new T.Vector3(0, 1, 0)
const forward = new T.Vector3(0, 0, 1)
const matrix = new T.Matrix4()

function ownerOf(earth: Earth, hit: T.Intersection) {
  if (hit.instanceId !== undefined) return hit.object.userData.owners[hit.instanceId] as string
  for (const layer of earth.map.layers) {
    if (!(layer instanceof FeatureLayer)) continue
    const feature = layer.pickIntersection(hit)?.feature
    if (!feature) continue
    const id = feature.id ?? JSON.stringify(feature.geometry.coordinates).slice(0, 70)
    return layer.group.name + '/' + id
  }
  // The base terrain has no feature IDs. Clean it in local patches.
  const { lat, lon } = earth.location(hit.point.x, hit.point.z)
  return 'grass/' + lat.toFixed(3) + '/' + lon.toFixed(3)
}

// Trim large terrain and city buffers to nearby triangles before projecting.
// DecalGeometry otherwise allocates several objects per vertex across a tile.
function nearby(mesh: T.Mesh, position: T.Vector3, size: number) {
  const { geometry: g } = mesh
  const pos = g.getAttribute('position')
  if (!g.index || pos.count < 300) return mesh
  const point = mesh.worldToLocal(position.clone())
  const small = new T.BufferGeometry()
  const indices = []
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3(),
    box = new T.Box3()
  for (let i = 0; i < g.index.count; i += 3) {
    const u = g.index.getX(i),
      v = g.index.getX(i + 1),
      w = g.index.getX(i + 2)
    a.fromBufferAttribute(pos, u)
    b.fromBufferAttribute(pos, v)
    c.fromBufferAttribute(pos, w)
    box.makeEmpty().expandByPoint(a).expandByPoint(b).expandByPoint(c)
    if (box.distanceToPoint(point) < size) indices.push(u, v, w)
  }
  small.setAttribute('position', pos)
  small.setIndex(indices)
  const proxy = new T.Mesh(small, material)
  proxy.matrixWorld.copy(mesh.matrixWorld)
  return proxy
}

function markPosition(earth: Earth, mark: Mark) {
  const { x, y: z } = earth.project(mark)
  // V1 stored absolute heights on the softer terrain. Rebase those marks
  // locally without rewriting the saved artwork or requiring a migration.
  const shift = mark.relief === relief ? 0 : (earth.ground(x, z) ?? 0) * (1 - (mark.relief ?? 0.52) / relief)
  return new T.Vector3(x, mark.y + shift, z)
}

function project(earth: Earth, mark: Mark) {
  const center = markPosition(earth, mark)
  const normal = new T.Vector3().fromArray(mark.normal)
  const turn = new T.Quaternion().setFromAxisAngle(normal, mark.rotation)
  const align = new T.Quaternion().setFromUnitVectors(forward, normal)
  const angles = new T.Euler().setFromQuaternion(turn.multiply(align))
  const span = new T.Vector3(mark.size, mark.size, Math.max(0.7, mark.size * 0.69))
  const points: number[] = [],
    uvs: number[] = [],
    colors: number[] = []
  const color = new T.Color(mark.pattern === 3 ? 0xffffff : mark.color)
  if (mark.pattern === trailStyle.Train) color.multiplyScalar(1.24)
  function add(mesh: T.Mesh) {
    const decal = new DecalGeometry(nearby(mesh, center, mark.size), center, angles, span)
    const { position, uv } = decal.attributes
    for (let i = 0; i < position.count; i++) {
      points.push(position.getX(i), position.getY(i), position.getZ(i))
      uvs.push(((mark.pattern % 4) + uv.getX(i)) / 4, (3 - Math.floor(mark.pattern / 4) + uv.getY(i)) / 4)
      colors.push(color.r, color.g, color.b)
    }
    decal.dispose()
  }
  const sphere = new T.Sphere()
  earth.group.traverse((o) => {
    if (!(o instanceof T.Mesh)) return
    if (o instanceof T.InstancedMesh) {
      const proxy = new T.Mesh(o.geometry, material)
      const owners = o.userData.owners
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere()
      for (let i = 0; i < o.count; i++) {
        if (owners[i] !== mark.owner) continue
        o.getMatrixAt(i, proxy.matrixWorld)
        proxy.matrixWorld.premultiply(o.matrixWorld)
        sphere.copy(o.geometry.boundingSphere!).applyMatrix4(proxy.matrixWorld)
        if (sphere.distanceToPoint(center) < mark.size) add(proxy)
      }
    } else if (mark.owner.startsWith('buildings/') && o.name.startsWith('buildings ')) add(o)
    else if (mark.owner.startsWith('roads/') && o.name.startsWith('roads deck')) add(o)
    else if (o.parent === earth.map.terrain && /^(grass|water|roads)\//.test(mark.owner)) add(o)
  })
  return { points, uvs, colors }
}

let audio: AudioContext | undefined
function chime() {
  if (!settings.sound) return
  audio ??= new AudioContext()
  void audio.resume()
  const now = audio.currentTime
  for (let i = 0; i < 3; i++) {
    const tone = audio.createOscillator(),
      volume = audio.createGain()
    tone.frequency.value = [523, 784, 1046][i]
    const start = now + i * 0.054
    volume.gain.setValueAtTime(0, start)
    volume.gain.linearRampToValueAtTime(0.046, start + 0.017)
    volume.gain.exponentialRampToValueAtTime(0.0001, start + 0.25)
    tone.connect(volume).connect(audio.destination)
    tone.start(start)
    tone.stop(start + 0.26)
  }
}

export class Paint {
  private marks = read<Mark[]>('paint', [])
  private mesh = new T.Mesh(new T.BufferGeometry(), material)
  private cached = new Map<Mark, ReturnType<typeof project>>()
  private casts: Cast[] = []
  private sparks = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshBasicMaterial(), 320)
  private history: { added?: Mark[]; removed: { index: number; mark: Mark }[] }[] = []
  private trail?: Mark[]
  private lastPoint = new T.Vector3()
  private interval = 0
  private earth!: Earth
  private ray = new T.Raycaster()
  constructor(
    scene: T.Scene,
    private player: T.Group,
    private tip: T.Object3D,
  ) {
    this.mesh.renderOrder = 2
    this.ray.far = 86
    this.sparks.count = 0
    this.sparks.frustumCulled = false
    scene.add(this.mesh, this.sparks)
    get('undo').onclick = () => this.undo()
  }
  private nearby(mark: Mark) {
    const p = this.earth.project(mark)
    return (p.x - this.player.position.x) ** 2 + (p.y - this.player.position.z) ** 2 < 125 ** 2
  }
  bind(earth: Earth) {
    if (this.earth !== earth) {
      this.history = []
      this.stopTrail()
      this.casts = []
    }
    this.earth = earth
    this.cached.clear()
    this.rebuild()
  }
  private masked = new Set<string>()
  syncTrees() {
    // Do not leave paint hanging in the air when a tree moves out of view.
    if (
      [...this.masked].some((id) => !this.earth.hiddenTrees.has(id)) ||
      this.marks.some((mark) => this.earth.hiddenTrees.has(mark.owner) && !this.masked.has(mark.owner))
    )
      this.rebuild()
  }
  private rebuild() {
    this.masked.clear()
    const pos: number[] = [],
      uv: number[] = [],
      color: number[] = []
    for (const mark of this.marks) {
      if (!this.nearby(mark)) continue
      if (this.earth.hiddenTrees.has(mark.owner)) {
        this.masked.add(mark.owner)
        continue
      }
      if (this.casts.some((c) => c.mark === mark && c.age < 0.32)) continue
      if (!this.cached.has(mark)) this.cached.set(mark, project(this.earth, mark))
      const data = this.cached.get(mark)!
      pos.push(...data.points)
      uv.push(...data.uvs)
      color.push(...data.colors)
    }
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geometry.setAttribute('color', new T.Float32BufferAttribute(color, 3))
    this.mesh.geometry.dispose()
    this.mesh.geometry = geometry
    get('undo').disabled = !this.history.length && !this.marks.some((m) => this.nearby(m))
  }
  private undo() {
    if (!this.earth) return
    this.stopTrail()
    const action = this.history.pop()
    if (action) {
      if (action.added) {
        const added = new Set(action.added)
        this.marks = this.marks.filter((mark) => !added.has(mark))
      }
      for (const { index, mark } of action.removed) this.marks.splice(index, 0, mark)
    } else {
      const last = this.marks.findLastIndex((mark) => this.nearby(mark))
      if (last < 0) return
      this.marks.splice(last, 1)
    }
    this.casts = this.casts.filter((c) => this.marks.includes(c.mark))
    this.commit()
    tell('Undone', 1000)
  }
  private commit() {
    save('paint', this.marks)
    const live = new Set(this.marks)
    for (const key of this.cached.keys()) if (!live.has(key)) this.cached.delete(key)
    this.rebuild()
  }
  stopTrail() {
    this.trail = undefined
    this.interval = 0
  }
  // One continuous ride is one undo action. Long runs are split into
  // manageable stretches so the history also stays useful after exploring.
  private append(mark: Mark, continuous: boolean) {
    if (continuous) {
      if (!this.trail || this.trail.length >= 120 || this.trail[0]?.color !== mark.color) {
        this.trail = []
        this.history.push({ added: this.trail, removed: [] })
      }
      this.trail.push(mark)
    } else this.history.push({ added: [mark], removed: [] })
    mark.relief = relief
    this.marks.push(mark)
  }
  drive(mode: Mode, heading: number, dt: number, powered: boolean) {
    // Undo during coasting must not start a new stroke.
    if (mode === 'Walk' || (!this.trail && !powered)) return
    const pos = this.player.position
    const { color, size } = settings
    const ahead = new T.Vector3(-Math.sin(heading), 0, -Math.cos(heading))
    if (mode === 'Plane') {
      this.interval -= dt
      if (this.interval > 0) return
      this.interval = 0.115
      const side = (this.trail?.length ?? 0) % 2 ? 1 : -1
      const offset = new T.Vector3(Math.cos(heading), 0, -Math.sin(heading)).multiplyScalar(side)
      // The source follows each wing through a bank or roll. Keep the
      // spray aimed down so even an inverted pass can paint the street.
      const start = this.player.localToWorld(new T.Vector3(-side * 1.77, 0.83, 0.89))
      const aim = ahead.addScaledVector(offset, Math.random() * 0.13)
      aim.y = -0.61 - Math.random() * 0.3
      this.ray.set(start, aim.normalize())
      const hit = this.ray.intersectObject(this.earth.group).find((h) => h.face)
      if (hit) this.splash(hit, ownerOf(this.earth, hit), start, true)
      return
    }
    const width =
      mode === 'Train'
        ? size + 3
        : mode === 'Jet Ski'
          ? size + 1.6
          : mode === 'Boat'
            ? size + 1
            : mode === 'Car'
              ? size * 0.65 + 1.4
              : 2
    const spacing =
      width * { Train: 0.48, Car: 0.33, Boat: 0.47, 'Jet Ski': 0.4, Scooter: 0.79, Bike: 0.65 }[mode]
    if (this.trail && pos.distanceTo(this.lastPoint) < spacing) return
    this.lastPoint.copy(pos)
    const point = pos.clone().addScaledVector(ahead, -0.64)
    const y = this.earth.floor(point.x, point.z) ?? pos.y
    this.append(
      {
        ...this.earth.location(point.x, point.z),
        y,
        owner: 'roads/trail',
        normal: [0, 1, 0],
        pattern: trailStyle[mode],
        color,
        size: width,
        rotation: heading,
      },
      true,
    )
    this.commit()
    if (mode === 'Train' && this.trail && this.trail.length % 2 === 0) {
      // Wash the nearest scenery on alternate sides as the train passes.
      const sign = this.trail.length % 4 ? 1 : -1
      const origin = pos.clone().addScaledVector(up, 1.62)
      this.ray.set(
        origin,
        new T.Vector3(sign * Math.cos(heading), 0.06, -sign * Math.sin(heading)).normalize(),
      )
      const hit = this.ray.intersectObject(this.earth.group).find((h) => h.face && h.distance < 11)
      if (hit) this.splash(hit, ownerOf(this.earth, hit), origin, true, 9)
    }
  }
  click(x: number, y: number, camera: T.Camera) {
    this.stopTrail()
    this.ray.setFromCamera(new T.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera)
    const hits = this.ray.intersectObject(this.earth.group)
    const first = hits.find((h) => h.face)
    if (!first) {
      tell('Try a closer spot')
      return
    }
    // Maps draw streets directly on top of the terrain.
    const hit =
      hits.find((h) => h.face && h.distance - first.distance < 0.015 && h.object.name.startsWith('roads')) ??
      first
    const owner = ownerOf(this.earth, hit)
    if (settings.tool !== 'brush') {
      const matches = this.marks
        .map((mark, index) => ({ index, mark, d: markPosition(this.earth, mark).distanceTo(hit.point) }))
        .filter(({ mark, d }) =>
          settings.tool === 'restore'
            ? (mark.owner === owner || (mark.owner === 'roads/trail' && d < mark.size)) && d < 150
            : d <= mark.size * 0.55,
        )
      if (!matches.length) {
        tell('Tap a painted spot')
        return
      }
      const removed = settings.tool === 'restore' ? matches : [matches.at(-1)!]
      this.history.push({ removed })
      this.marks = this.marks.filter((m) => !removed.some((r) => r.mark === m))
      if (settings.tool === 'restore') tool('brush')
      this.commit()
      return
    }
    this.splash(hit, owner, this.tip.getWorldPosition(new T.Vector3()), false)
  }
  private splash(
    hit: T.Intersection,
    owner: string,
    from: T.Vector3,
    continuous: boolean,
    pattern = settings.pattern,
  ) {
    matrix.copy(hit.object.matrixWorld)
    if (hit.object instanceof T.InstancedMesh && hit.instanceId !== undefined) {
      const transform = new T.Matrix4()
      hit.object.getMatrixAt(hit.instanceId, transform)
      matrix.multiply(transform)
    }
    const normal = hit.face!.normal.clone().applyNormalMatrix(new T.Matrix3().getNormalMatrix(matrix))
    const { color, size } = settings
    const mark = {
      ...this.earth.location(hit.point.x, hit.point.z),
      y: hit.point.y,
      normal: normal.toArray(),
      owner,
      color,
      pattern,
      size,
      rotation: pattern === 0 ? Math.random() * 6.28 : (Math.random() - 0.5) * 0.3,
    }
    this.append(mark, continuous)
    this.casts.push({ mark, age: 0, from, to: hit.point })
    this.commit()
    if (!continuous) chime()
  }
  animate(dt: number) {
    const mesh = this.sparks
    const color = new T.Color(),
      point = new T.Vector3()
    const dot = (p: T.Vector3, s: number) => {
      if (mesh.count >= mesh.instanceMatrix.count) return
      mesh.setMatrixAt(mesh.count, matrix.makeScale(s, s, s).setPosition(p))
      mesh.setColorAt(mesh.count++, color)
    }
    let swing = 0,
      land = false
    mesh.count = 0
    for (const cast of this.casts) {
      const { from, to, mark } = cast
      const flying = cast.age < 0.32
      const t = (cast.age += dt) / 0.32
      swing = Math.max(swing, Math.sin(Math.min(1, t) * Math.PI))
      color.set(mark.color)
      if (t < 1) {
        for (let i = 0; i < 9; i++) {
          const u = Math.max(0, t - i * 0.024)
          point.lerpVectors(from, to, u).addScaledVector(up, Math.sin(u * Math.PI) * 1.13)
          dot(point, (1 - i / 10) * (0.08 + 0.08 * u))
        }
      } else {
        if (flying) land = true
        const u = (t - 1) / 1.45
        for (let i = 0; i < 22; i++) {
          const a = i * 2.4
          point
            .set(Math.sin(a), Math.cos(a) + 0.5 - u, Math.sin(i * 3.9))
            .multiplyScalar(mark.size * 0.49 * u)
            .add(to)
          color.set(i % 4 ? mark.color : '#fff2a1')
          dot(point, (1 - u) * 0.125)
        }
      }
    }
    this.casts = this.casts.filter((c) => c.age < 0.78)
    if (land) this.rebuild()
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    return swing
  }
}
