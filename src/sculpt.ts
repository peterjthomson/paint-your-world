import * as T from 'three'
import { dice } from './art'

export const cream = '#fff1d4',
  ink = '#361e21',
  gold = '#efad45'
export const colour = (hex: string, value = 1) => new T.Color(hex).multiplyScalar(value)
export const shade = (hex: string, value: number) => '#' + colour(hex, value).getHexString()
export const smooth = T.MathUtils.smoothstep
const sphere = new T.SphereGeometry(1, 24, 16)
const paints = new Map<string, T.Material>()
const shared = new Set<T.Material>()
export type Finish = string | T.Material

export function joint(parent: T.Object3D, x = 0, y = 0, z = 0) {
  const pivot = new T.Group()
  pivot.position.set(x, y, z)
  parent.add(pivot)
  return pivot
}
export function part(parent: T.Object3D, geometry: T.BufferGeometry, finish: Finish, x = 0, y = 0, z = 0) {
  if (typeof finish === 'string') {
    if (!paints.has(finish)) {
      const paint = new T.MeshStandardMaterial({ color: finish, roughness: 0.74 })
      paints.set(finish, paint)
      shared.add(paint)
    }
    finish = paints.get(finish)!
  }
  const piece = new T.Mesh(geometry, finish)
  piece.position.set(x, y, z)
  piece.castShadow = piece.receiveShadow = true
  parent.add(piece)
  return piece
}
export function oval(
  parent: T.Object3D,
  finish: Finish,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) {
  const mesh = part(parent, sphere, finish, x, y, z)
  mesh.scale.set(w, h, d)
  return mesh
}

export function disposeModel(root: T.Object3D) {
  root.removeFromParent()
  const disposable = new Set<T.Material>()
  root.traverse((m) => {
    if (m instanceof T.Sprite) disposable.add(m.material)
    if (!(m instanceof T.Mesh || m instanceof T.Points)) return
    if (m.geometry !== sphere) m.geometry.dispose()
    if (!shared.has(m.material)) disposable.add(m.material)
  })
  for (const m of disposable) m.dispose()
}

// Interpolate a cross-section without losing control of the silhouette between rings.
export function spline(a: number, b: number, c: number, d: number, t: number) {
  return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
}
export function profile(rings: number[][], value: number) {
  const k = Math.min(value, rings.length - 1)
  const i = Math.min(rings.length - 2, Math.floor(k)),
    t = k - i
  const [a, b, c, d] = [
    rings[Math.max(0, i - 1)],
    rings[i],
    rings[i + 1],
    rings[Math.min(i + 2, rings.length - 1)],
  ]
  return b.map((v, j) => spline(a[j], v, c[j], d[j], t))
}

type Sample = (u: number, v: number) => [number, number, number, T.Color?, number?, number?]
// A grid with independent texture coordinates, smooth normals across the back seam,
// and an optional colour per vertex. U runs around a cross-section, V along it.
export function surface(cols: number, rows: number, sample: Sample, closed = true) {
  const positions = [],
    uvs = [],
    colors = [],
    indices = []
  for (let i = 0; i <= rows; i++)
    for (let j = 0; j <= cols; j++) {
      const u = j / cols,
        v = i / rows
      const [x, y, z, tint, tx = u, ty = v] = sample(u, v)
      positions.push(x, y, z)
      uvs.push(tx, ty)
      if (tint) colors.push(tint.r, tint.g, tint.b)
      if (i === rows || j === cols) continue
      const a = i * (cols + 1) + j,
        b = a + cols + 1
      indices.push(a, a + 1, b, b, a + 1, b + 1)
    }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
  if (colors.length) geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  if (closed) {
    const n = geo.attributes.normal
    for (let i = 0; i <= rows; i++) {
      const j = i * (cols + 1),
        k = j + cols
      const v = new T.Vector3(n.getX(j) + n.getX(k), n.getY(j) + n.getY(k), n.getZ(j) + n.getZ(k)).normalize()
      n.setXYZ(j, v.x, v.y, v.z)
      n.setXYZ(k, v.x, v.y, v.z)
    }
  }
  return geo
}

export type CrossSection = [y: number, width: number, depth: number, z?: number]
export function loft(group: T.Object3D, finish: Finish, rings: CrossSection[], folds = 0) {
  const sections = rings.map(([y, w, d, z = 0]) => [y, w, d, z])
  const max = rings.length - 1
  const geo = surface(folds ? 64 : 32, max * 3, (u, v) => {
    const [y, w, d, z] = profile(sections, v * max)
    const a = (u - 0.5) * Math.PI * 2
    const fold = 1 + folds * (Math.sin(a * 11 + v * 0.7) + Math.sin(a * 6 - v) * 0.64) * (1 - v)
    return [
      w * Math.sin(a) * fold,
      y,
      z + d * Math.cos(a) * fold,
      undefined,
      u,
      (y - rings[0][0]) / (rings[max][0] - rings[0][0]),
    ]
  })
  return part(group, geo, finish)
}

export type Knot = [number, number, number, number]
// Sweep a tapered curve through 3D points, interpolating colour along its length.
export function sweep(
  group: T.Object3D,
  finish: Finish,
  knots: Knot[],
  flatten = 1,
  tints?: string[],
  sides = 10,
) {
  const spine = new T.CatmullRomCurve3(
    knots.map(([x, y, z]) => new T.Vector3(x, y, z)),
    false,
    'catmullrom',
  )
  const n = (knots.length - 1) * 4
  const { normals, binormals } = spine.computeFrenetFrames(n, false)
  const geo = surface(sides, n, (u, v) => {
    const i = Math.round(v * n)
    const p = spine.getPoint(v)
    const a = u * 2 * Math.PI
    const r = Math.max(0.0001, profile(knots, v * (knots.length - 1))[3])
    const off = normals[i]
      .clone()
      .multiplyScalar(Math.cos(a) * r)
      .addScaledVector(binormals[i], Math.sin(a) * r)
    off.z *= flatten
    p.add(off)
    const k = Math.min(knots.length - 2, Math.floor(i / 4))
    const color = tints ? colour(tints[k]).lerp(colour(tints[k + 1]), i / 4 - k) : undefined
    return [p.x, p.y, p.z, color]
  })
  return part(group, geo, finish)
}

// Fine, forward-scattered light on the outline makes individual tips legible in shade.
function furMaterial(fibres: boolean) {
  const m = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.96,
    side: fibres ? T.DoubleSide : T.FrontSide,
  })
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      vec3 N=normal*faceDirection;
      vec3 V=isOrthographic?vec3(0.,0.,1.):normalize(vViewPosition);
      float edge=pow(1.0-clamp(dot(N,V),0.0,1.0),3.0);
      float warm=clamp(0.32+0.7*N.x+0.72*N.y,0.0,1.0);
      vec3 rim=mix(vec3(.14,.23,.32),vec3(1.0,.62,.29),warm);
      if (!isOrthographic) outgoingLight += diffuseColor.rgb * (.082 + .067*N.y);
      outgoingLight+=edge*rim*(.37+.68*sqrt(diffuseColor.rgb));
      #include <opaque_fragment>`,
    )
  }
  shared.add(m)
  return m
}
export const furSurface = furMaterial(false)
const fibres = furMaterial(true)
const vector = new T.Vector3()

// Sample the skin triangles by area. Each lock is a tapered ribbon rooted in
// the skin and combed in the local tangent plane. Smooth skin normals keep
// their lighting stable even when the silhouette breaks up into fine strands.
type Groom = (p: T.Vector3, n: T.Vector3, direction: T.Vector3) => number
export function groom(skin: T.Mesh, count: number, comb: Groom) {
  if (!count) return
  const rand = dice(35751)
  const { position, normal, color } = skin.geometry.attributes
  const index = skin.geometry.index!.array
  const area = new Float32Array(index.length / 3)
  const p = new T.Vector3(),
    n = new T.Vector3(),
    dir = new T.Vector3(),
    across = new T.Vector3()
  let sum = 0
  for (let i = 0; i < index.length; i += 3) {
    p.fromBufferAttribute(position, index[i])
    n.fromBufferAttribute(position, index[i + 1]).sub(p)
    dir.fromBufferAttribute(position, index[i + 2]).sub(p)
    area[i / 3] = sum += n.cross(dir).length()
  }
  const vertices: number[] = [],
    normals: number[] = [],
    colors: number[] = []
  const tint = new T.Vector3()
  let k = 0
  for (let i = 0; i < count; i++) {
    const sample = (sum * (i + rand())) / count
    while (k < area.length - 1 && area[k] < sample) k++
    const u = Math.sqrt(rand()),
      v = u * rand()
    p.setScalar(0)
    n.setScalar(0)
    tint.setScalar(0)
    for (let j = 0; j < 3; j++) {
      const id = index[k * 3 + j],
        weight = j === 0 ? 1 - u : j === 1 ? v : u - v
      p.addScaledVector(vector.fromBufferAttribute(position, id), weight)
      n.addScaledVector(vector.fromBufferAttribute(normal, id), weight)
      tint.addScaledVector(vector.fromBufferAttribute(color, id), weight)
    }
    n.normalize()
    const length = comb(p, n, dir) * (0.61 + 0.64 * rand())
    if (length <= 0) continue
    dir.addScaledVector(n, -dir.dot(n)).normalize()
    across.crossVectors(dir, n).normalize()
    dir
      .addScaledVector(across, (rand() - 0.5) * 0.42)
      .addScaledVector(n, 0.14 + rand() * 0.24)
      .normalize()
    const width = Math.min(0.009, length * (0.038 + 0.073 * rand()))
    n.addScaledVector(across, (rand() - 0.5) * 0.24).normalize()
    tint.multiplyScalar(0.69 + rand() * 0.58)
    for (const s of [-1, 1, 0]) {
      const tip = s === 0
      vector
        .copy(p)
        .addScaledVector(across, s * width)
        .addScaledVector(tip ? dir : n, tip ? length : -0.0004)
      vertices.push(vector.x, vector.y, vector.z)
      normals.push(n.x, n.y, n.z)
      const value = tip ? 1.17 : 0.84
      colors.push(tint.x * value, tint.y * value, tint.z * value)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  const coat = part(skin, geo, fibres)
  coat.receiveShadow = true
  coat.castShadow = false
}
