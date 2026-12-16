import { treeLine } from './alpine'
import { withWater } from './sky'
import { painted } from './pigment'
import * as T from 'three'
import { Utils, type VectorTileData, type ElevationPixels, roadKind, ROAD_WIDTHS } from 'three-map-terrain'
import { dice, facade } from './art'
import type { Earth } from './earth'
import { altitude, elevation, vector } from './tiles'

type Key = { z: number; x: number; y: number }
const key = (z: number, x: number, y: number) => [z, x, y].join('/')
const clamp = T.MathUtils.clamp

// The same top-down drawing is used for the distant ground and the moving map.
// Coordinates in a vector tile already run east and south, in the same direction
// as canvas pixels. Keep polygon holes (e.g. islands in a lake).
function groundMap(tile: Key, width: number, data: VectorTileData | null) {
  const canvas = document.createElement('canvas')
  const detailed = tile.z === 14
  const size = (canvas.width = canvas.height = detailed ? 1536 : 1024)
  const c = canvas.getContext('2d', { willReadFrequently: true })!
  c.fillStyle = '#86ab50'
  c.fillRect(0, 0, size, size)
  if (!data) return canvas
  const random = dice(tile.x * 771 + tile.y)
  const tints: Record<string, string> = {
    retail: '#cec3ae',
    commercial: '#c3b9ad',
    industrial: '#bfbcb4',
    school: '#c8c79c',
    residential: '#a9be86',
    grass: '#94be64',
    wood: '#518659',
    sand: '#ebd49c',
    wetland: '#63aa8b',
    rock: '#afa389',
    pitch: '#82be75',
  }
  for (const name of ['landuse', 'landcover', 'water', 'transportation', 'building']) {
    const layer = data.layer(name)
    if (!layer) continue
    const scale = size / layer.extent
    for (const { type, properties: p, geometry } of layer.features) {
      const kind = roadKind(p.class)
      if (name === 'transportation') {
        if (type !== 2 || !kind || p.brunnel === 'tunnel') continue
        c.lineWidth = Math.max(detailed ? 1.35 : 1, (ROAD_WIDTHS[kind] * size) / width)
        c.strokeStyle =
          kind === 'path' || kind === 'track' ? '#d2c5a5' : kind === 'rail' ? '#756964' : '#747b81'
        c.lineCap = 'round'
      } else {
        if (type !== 3) continue
        const color = name === 'water' ? '#47a9c4' : name === 'building' ? '#c3ab90' : tints[String(p.class)]
        if (!color) continue
        c.fillStyle = color
      }
      c.beginPath()
      for (const line of geometry) {
        c.moveTo(line[0] * scale, line[1] * scale)
        for (let i = 2; i < line.length; i += 2) c.lineTo(line[i] * scale, line[i + 1] * scale)
        if (type === 3) c.closePath()
      }
      if (type === 3) c.fill('evenodd')
      else c.stroke()
    }
  }
  // Small highlights give distant water a different surface from lawns.
  const pixels = c.getImageData(0, 0, size, size).data
  for (let i = 0; i < 25000; i++) {
    const x = Math.floor(random() * size),
      y = Math.floor(random() * size)
    const j = 4 * (y * size + x)
    const water = pixels[j + 2] > pixels[j] + 65
    c.fillStyle = water ? '#dbffff40' : random() < 0.5 ? '#fff9b020' : '#263e3020'
    if (water) c.fillRect(x, y, 2 + random() * 7, 0.76)
    else c.fillRect(x, y, 1 + random() * 3, 1 + random() * 3)
  }
  return canvas
}

// One terrain tile covers sixteen finer tiles. Replace complete cells only
// after their children are ready. Skirts close the tiny steps where samples
// from different elevation zooms meet.
function ground(width: number, segments: number, height: (u: number, v: number) => number) {
  const grid = new T.PlaneGeometry(width, width, segments, segments)
  grid.rotateX(-Math.PI / 2)
  grid.translate(width / 2, 0, width / 2)
  const pos = grid.attributes.position
  for (let i = 0; i < pos.count; i++) pos.setY(i, height(pos.getX(i) / width, pos.getZ(i) / width))
  grid.computeVertexNormals()
  const positions = Array.from(pos.array),
    normals = Array.from(grid.attributes.normal.array),
    uv = Array.from(grid.attributes.uv.array)
  const cells: number[][] = []
  const n = segments / 4,
    stride = segments + 1
  for (let row = 0; row < 4; row++)
    for (let col = 0; col < 4; col++) {
      const indices: number[] = []
      const start = n * (row * stride + col)
      for (let j = 0; j < n; j++)
        for (let i = 0; i < n; i++) {
          const a = start + j * stride + i,
            b = a + stride
          indices.push(a, b, a + 1, b, b + 1, a + 1)
        }
      for (const [first, step] of [
        [start, 1],
        [start + n, stride],
        [start + n * stride + n, -1],
        [start + n * stride, -stride],
      ]) {
        for (let k = 0; k <= n; k++) {
          const a = first + step * k,
            b = positions.length / 3
          positions.push(pos.getX(a), pos.getY(a) - 45, pos.getZ(a))
          normals.push(0, 1, 0)
          uv.push(grid.attributes.uv.getX(a), grid.attributes.uv.getY(a))
          if (k) indices.push(a - step, a, b, a - step, b, b - 1)
        }
      }
      cells.push(indices)
    }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  grid.dispose()
  const index = new T.BufferAttribute(new Uint32Array(cells.reduce((sum, list) => sum + list.length, 0)), 1)
  geometry.setIndex(index)
  let mask = -1
  return {
    geometry,
    cover(next: number) {
      if (mask === next) return
      mask = next
      let offset = 0
      cells.forEach((cell, i) => {
        if (next & (1 << i)) return
        index.array.set(cell, offset)
        offset += cell.length
      })
      geometry.setDrawRange(0, offset)
      index.needsUpdate = true
    },
  }
}

// One small gabled or flat silhouette per footprint. Baked vertex colours
// give the eaves, foundations and trees a little shade at flight distances.
function block(gable: boolean) {
  const geom = new T.BoxGeometry(1, 1, 1, gable ? 2 : 1)
  const p = geom.attributes.position
  const tints = []
  for (let i = 0; i < p.count; i++) {
    const top = geom.attributes.normal.getY(i) > 0
    if (gable && p.getY(i) > 0 && Math.abs(p.getX(i)) < 0.01) p.setY(i, 0.83)
    const k = top ? 0.41 : p.getY(i) > 0 ? 1 : 0.47
    if (top) geom.attributes.uv.setXY(i, 0.02, 0.42)
    tints.push(k, top && gable ? k * 0.64 : k, top ? k * (gable ? 0.61 : 1.18) : k)
  }
  geom.setAttribute('color', new T.Float32BufferAttribute(tints, 3))
  geom.computeVertexNormals()
  return geom
}
// At flight distance use a tapered trunk and three overlapping clumps
// with smooth normals. Keep all four in the same instanced draw call.
function distantTree() {
  const positions = [],
    normals = [],
    tints = []
  const trunk = new T.CylinderGeometry(0.032, 0.069, 0.58, 4, 1, true).toNonIndexed().translate(0, -0.3, 0)
  const crown = new T.IcosahedronGeometry(0.5)
  for (const [geometry, x, y, z, r] of [
    [trunk, 0, 0, 0, 1],
    [crown, -0.03, 0.173, 0, 0.79],
    [crown, 0.246, 0.025, 0.057, 0.57],
    [crown, -0.246, 0.01, -0.048, 0.61],
  ] as const) {
    const { position, normal } = geometry.attributes
    for (let i = 0; i < position.count; i++) {
      const leaf = geometry === crown
      const h = position.getY(i) * r * (leaf ? 0.79 : 1) + y
      positions.push(position.getX(i) * r + x, h, position.getZ(i) * r + z)
      if (leaf) {
        normals.push(2 * position.getX(i), 2 * position.getY(i), 2 * position.getZ(i))
        tints.push(0.74 + 1.57 * h, 0.81 + h, 0.95 - 0.36 * h)
      } else {
        normals.push(normal.getX(i), normal.getY(i), normal.getZ(i))
        tints.push(0.94, 0.31, 0.51)
      }
    }
  }
  const geometry = new T.BufferGeometry()
  for (const [name, data] of Object.entries({ position: positions, normal: normals, color: tints }))
    geometry.setAttribute(name, new T.Float32BufferAttribute(data, 3))
  return geometry
}
const shapes = [block(true), block(false), distantTree()]
const materials = shapes.map((_, i) => {
  const map = i === 2 ? null : facade()
  map?.repeat.set(i === 0 ? 3 : 6, i === 0 ? 1 : 4)
  return painted(new T.MeshLambertMaterial({ map, vertexColors: true, flatShading: i !== 2 }))
})
type Instance = { matrix: T.Matrix4; color: T.Color }
function silhouettes(
  data: VectorTileData | null,
  width: number,
  height: (u: number, v: number) => number,
  tile: Key,
  canvas: HTMLCanvasElement,
) {
  const batches: Instance[][] = [[], [], []]
  const random = dice(tile.x * 107 + tile.y)
  const homes = data?.layer('building')
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  const density = canvas.width / width
  const tones = ['#efe6d8', '#d5dbe0', '#efbe99', '#efe1bd', '#c7d7d0', '#f0d9ca']
  if (homes)
    for (const f of homes.features) {
      const h = Number(f.properties.render_height) || 5
      const bottom = Number(f.properties.render_min_height) || 0
      for (const ring of f.geometry) {
        let length = 0,
          angle = 0,
          area = 0
        for (let i = 0; i < ring.length; i += 2) {
          const j = (i + 2) % ring.length
          const dx = ring[j] - ring[i],
            dz = ring[j + 1] - ring[i + 1]
          area += ring[i] * ring[j + 1] - ring[j] * ring[i + 1]
          if (dx * dx + dz * dz > length) {
            length = dx * dx + dz * dz
            angle = Math.atan2(dx, dz)
          }
        }
        if (area <= 0) continue
        const s = Math.sin(angle),
          c = Math.cos(angle),
          unit = width / homes.extent
        let x0 = Infinity,
          x1 = -Infinity,
          z0 = Infinity,
          z1 = -Infinity
        for (let i = 0; i < ring.length; i += 2) {
          const x = (c * ring[i] - s * ring[i + 1]) * unit,
            z = (s * ring[i] + c * ring[i + 1]) * unit
          x0 = Math.min(x0, x)
          x1 = Math.max(x1, x)
          z0 = Math.min(z0, z)
          z1 = Math.max(z1, z)
        }
        const x = ((x0 + x1) * c + (z0 + z1) * s) / 2,
          z = ((z0 + z1) * c - (x0 + x1) * s) / 2
        const w = x1 - x0,
          d = z1 - z0
        if (x < 0 || x >= width || z < 0 || z >= width || (w * d < 9 && h < 55)) continue
        const base = height(x / width, z / width)
        const house = h <= 8 && Math.hypot(w, d) < 36
        const matrix = new T.Matrix4()
          .makeRotationY(angle)
          .scale(new T.Vector3(Math.max(2, w * 0.9), h - bottom + 1.9, Math.max(2, d * 0.91)))
          .setPosition(x, base + (h + bottom) / 2 - 0.95, z)
        // Bake a soft contact shadow into the distant texture. The close
        // terrain replaces it with live shadows at street level.
        if (!bottom) {
          ctx.save()
          ctx.translate((x - Math.min(h * 0.53, 25)) * density, (z - Math.min(h * 0.43, 20)) * density)
          ctx.rotate(-angle)
          ctx.fillStyle = '#2b304434'
          ctx.fillRect(-w * 0.53 * density, -d * 0.53 * density, w * density * 1.06, d * density * 1.06)
          ctx.restore()
        }
        batches[house ? 0 : 1].push({
          matrix,
          color: new T.Color(tones[Math.floor(random() * tones.length)]),
        })
      }
    }
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data
  for (let i = 0; i < 15000; i++) {
    const u = random(),
      v = random(),
      idx = 4 * (Math.floor(v * canvas.width) * canvas.width + Math.floor(u * canvas.width))
    const r = pixels[idx],
      g = pixels[idx + 1],
      b = pixels[idx + 2]
    if (g < r + 14 || g < b + 25 || (r > 115 && random() > 0.16)) continue
    if (height(u, v) > treeLine) continue
    const diameter = 5 + random() * 7
    const matrix = new T.Matrix4()
      .makeRotationY(u * 142)
      .scale(new T.Vector3(diameter, diameter * 1.24, diameter))
      .setPosition(u * width, height(u, v) + diameter * 0.54, v * width)
    ctx.fillStyle = '#203c3844'
    ctx.beginPath()
    ctx.ellipse(
      (u * width - diameter * 0.54) * density,
      (v * width - diameter * 0.41) * density,
      diameter * 0.67 * density,
      diameter * 0.5 * density,
      0.57,
      0,
      Math.PI * 2,
    )
    ctx.fill()
    batches[2].push({
      matrix,
      color: new T.Color().setHSL(0.23 + random() * 0.12, 0.36, 0.26 + random() * 0.21, T.SRGBColorSpace),
    })
  }
  return batches.map((items, i) => {
    const mesh = new T.InstancedMesh(shapes[i], materials[i], items.length)
    mesh.boundingSphere = new T.Sphere(new T.Vector3(width / 2, 0, width / 2), width * 0.78 + 500)
    return {
      mesh,
      fill(at: T.Vector2, loaded: (x: number, z: number) => boolean) {
        mesh.count = 0
        for (const { matrix, color } of items) {
          const x = matrix.elements[12],
            z = matrix.elements[14]
          const d = (at.x - x) ** 2 + (at.y - z) ** 2
          if (i === 1 ? loaded(x, z) : d < (i === 0 ? 138 : 132) ** 2) continue
          if (d > 2000 ** 2 && matrix.elements[5] < 18 && matrix.elements[13] < 90) continue
          mesh.setMatrixAt(mesh.count, matrix)
          mesh.setColorAt(mesh.count++, color)
        }
        mesh.instanceMatrix.needsUpdate = true
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      },
    }
  })
}

function region(world: Earth, tile: Key, data: VectorTileData | null, pixels: ElevationPixels | null) {
  const { x, y, z } = tile,
    scale = 2 ** (16 - z)
  const width = world.map.options.tileSize * scale
  const left = (x * scale - world.map.center.x - 0.5) * world.map.options.tileSize
  const top = (y * scale - world.map.center.y - 0.5) * world.map.options.tileSize
  const raw = (u: number, v: number) => {
    if (!pixels) return 0
    const { width: w, height: h, data: p } = pixels
    const index = 4 * (clamp(Math.round(v * h), 0, h - 1) * w + clamp(Math.round(u * w), 0, w - 1))
    return altitude(p[index], p[index + 1], p[index + 2])
  }
  // Some low-zoom relief tiles contain isolated sample spikes in the sea.
  // Use a cross median at low zoom so one bad pixel cannot form a mountain.
  const height =
    z === 14
      ? raw
      : (u: number, v: number) => {
          const d = 1 / 256
          return [raw(u, v), raw(u - d, v), raw(u + d, v), raw(u, v - d), raw(u, v + d)].sort(
            (a, b) => a - b,
          )[2]
        }
  const canvas = groundMap(tile, width, data)
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 4
  const material = withWater(new T.MeshLambertMaterial({ map: texture, side: T.DoubleSide }))
  const surface = ground(width, z === 14 ? 128 : 96, height)
  const mesh = new T.Mesh(surface.geometry, material)
  const group = new T.Group()
  group.position.set(left, 0, top)
  group.add(mesh)
  const buildings = z === 14 ? silhouettes(data, width, height, tile, canvas) : []
  for (const obj of buildings) group.add(obj.mesh)
  return {
    group,
    canvas,
    width,
    left,
    top,
    z,
    update(at: T.Vector2, has: (id: string) => boolean) {
      const covered = (i: number, j: number) =>
        z === 14
          ? !!world.map.tileCache[Utils.getTileKey(16, x * 4 + i, y * 4 + j)]?.loaded
          : has(key(14, x * 4 + i, y * 4 + j))
      let mask = 0
      for (let i = 0; i < 16; i++) if (covered(i % 4, i >> 2)) mask |= 1 << i
      surface.cover(mask)
      const local = at.clone().sub(new T.Vector2(left, top))
      for (const obj of buildings)
        obj.fill(local, (x, z) => covered(Math.floor((4 * x) / width), Math.floor((4 * z) / width)))
    },
    dispose() {
      group.removeFromParent()
      texture.dispose()
      material.dispose()
      surface.geometry.dispose()
      for (const obj of buildings) obj.mesh.dispose()
    },
  }
}

export class Horizon {
  group = new T.Group()
  private regions = new Map<string, ReturnType<typeof region>>()
  private pending = new Set<string>()
  private wanted = new Set<string>()
  private anchor = new T.Vector2()
  setVisibility(position: T.Vector3, distance: number) {
    for (const r of this.regions.values()) {
      const dx = clamp(position.x - r.left, 0, r.width) + r.left - position.x
      const dz = clamp(position.z - r.top, 0, r.width) + r.top - position.z
      r.group.visible = dx * dx + dz * dz < distance * distance
    }
  }
  private refresh() {
    for (const r of this.regions.values()) r.update(this.anchor, (id) => this.regions.has(id))
  }
  update(world: Earth, at: T.Vector2) {
    this.anchor.copy(at)
    const position = world.location(at.x, at.y)
    const tiles: Key[] = []
    for (const z of [14, 12]) {
      const { x, y } = Utils.position2tileFraction(position.lat, position.lon, z)
      const reach = z === 14 ? 0.55 : 0.69
      for (let i = Math.floor(x - reach); i <= x + reach; i++)
        for (let j = Math.floor(y - reach); j <= y + reach; j++)
          if (i >= 0 && j >= 0 && i < 2 ** z && j < 2 ** z) tiles.push({ x: i, y: j, z })
    }
    // The central Auckland high-rises are visible across the harbour.
    if (Math.abs(position.lat + 36.838) < 0.035 && Math.abs(position.lon - 174.784) < 0.045)
      tiles.push({ z: 14, x: 16145, y: 9998 })
    this.wanted = new Set(tiles.map((t) => key(t.z, t.x, t.y)))
    for (const [id, r] of this.regions)
      if (!this.wanted.has(id)) {
        r.dispose()
        this.regions.delete(id)
      }
    this.refresh()
    for (const t of tiles) {
      const id = key(t.z, t.x, t.y)
      if (this.pending.has(id) || this.regions.has(id)) continue
      this.pending.add(id)
      void this.load(world, t, id)
    }
  }
  private building = Promise.resolve()
  private async load(world: Earth, tile: Key, id: string) {
    const { z, x, y } = tile
    try {
      const [data, pixels] = await Promise.all([vector(z, x, y), elevation(z, x, y)])
      // Don't upload all the terrain and building buffers in one frame.
      this.building = this.building.then(
        () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())),
      )
      await this.building
      if (!this.wanted.has(id)) return
      const next = region(world, tile, data ?? null, pixels)
      this.regions.set(id, next)
      this.group.add(next.group)
      this.refresh()
    } catch (error) {
      // A failed horizon request should never strand the player on a loading screen.
      console.warn('Distant scenery unavailable', id, error)
    } finally {
      this.pending.delete(id)
    }
  }
  drawMap(ctx: CanvasRenderingContext2D) {
    for (const zoom of [12, 14])
      for (const r of this.regions.values())
        if (r.z === zoom) ctx.drawImage(r.canvas, r.left, r.top, r.width, r.width)
  }
  dispose() {
    this.wanted.clear()
    this.group.removeFromParent()
    for (const r of this.regions.values()) r.dispose()
    this.regions.clear()
  }
}
