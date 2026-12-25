import { GroundShade, painted } from './pigment'
import { withWater } from './sky'
import * as T from 'three'
import {
  Buildings,
  Roads,
  Water,
  Map as Terrain,
  Utils,
  type RoadFeature,
  type TileContext,
  readBuildings,
  readRoads,
  readWater,
  ROAD_WIDTHS,
  type BuildingFeature,
  type TileRequest,
} from 'three-map-terrain'
import { facade, lawn, paving, trackBed } from './art'
import { altitude, elevation, vector } from './tiles'
import { Neighbours } from './neighbours'
import { Horizon } from './horizon'
import { life, keep } from './life'
import { flagstones } from './garden'
import { Batch, landscape } from './landscape'
import { model } from './architecture'
import { parkSurface } from './parks'
import { District, Grid, cell, districts, point, remodel, solid, storey, type Cell, type Plot } from './plot'

export type Point = { lat: number; lon: number }
export type Place = Point & { name: string; area: string }
export const home: Place = {
  name: 'Devonport',
  area: 'Auckland, New Zealand',
  lat: -36.830185,
  lon: 174.798927,
}
export const harbour: Place = {
  name: 'Waitematā Harbour',
  area: 'Auckland, New Zealand',
  lat: -36.8355,
  lon: 174.799,
}
const zoom = 16
const noLoad = { loadTile: false }
async function features(x: number, y: number) {
  const tile = { x, y, z: 14 }
  const data = await vector(14, x, y)
  const poi = data?.layer('poi')
  const shops =
    poi?.features.flatMap((f) => {
      const category = String(f.properties.class)
      const label: House['shop'] =
        category === 'library' || f.properties.subclass === 'books'
          ? 'books'
          : category === 'shop' || category === 'grocery'
            ? 'market'
            : ['cafe', 'restaurant', 'fast_food', 'bakery', 'ice_cream'].includes(category)
              ? 'cafe'
              : undefined
      if (!label || f.type !== 1) return []
      const [u, v] = f.geometry[0]
      return [
        { label, lon: Utils.tile2lon(x + u / poi.extent, 14), lat: Utils.tile2lat(y + v / poi.extent, 14) },
      ]
    }) ?? []
  return {
    shops,
    buildings: data ? readBuildings(data, tile) : [],
    roads: data ? readRoads(data, tile) : [],
    water: data ? readWater(data, tile) : [],
  }
}

const featureCache = new Map<string, ReturnType<typeof features>>()
function getTile(x: number, y: number) {
  const id = x + '-' + y
  if (!featureCache.has(id)) {
    if (featureCache.size >= 10) featureCache.delete(featureCache.keys().next().value!)
    featureCache.set(
      id,
      features(x, y).catch((error) => {
        featureCache.delete(id)
        throw error
      }),
    )
  }
  return featureCache.get(id)!
}

const isPath = (f: RoadFeature) => f.kind === 'path' || f.kind === 'track' || f.kind === 'service'
function footpaths(ctx: TileContext<RoadFeature>) {
  const color = new T.Color('white')
  for (const { features, rect: clip } of ctx.sources)
    for (const f of features) {
      if (f.tunnel || f.bridge || ['rail', 'motorway', 'trunk'].includes(f.kind)) continue
      const width = f.width ?? ROAD_WIDTHS[f.kind]
      const lines = f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates
      ctx.feature(f, () => {
        for (const line of lines) {
          const points = line.flatMap((p) => ctx.toLocal(p))
          if (isPath(f)) {
            ctx.drapeLine('walk', points, width, { color, clip })
            continue
          }
          ctx.drapeLine('walk', points, width + 0.32, { color, clip })
          if (f.kind === 'minor') ctx.drapeLine('setts', points, width, { color, clip })
          // A zebra crossing near the start of long neighbourhood blocks.
          for (let i = 2; i < points.length; i += 2) {
            const x = points[i - 2],
              y = points[i - 1],
              dx = points[i] - x,
              dy = points[i + 1] - y
            const d = Math.hypot(dx, dy)
            if (d < 0.1) continue
            for (const side of [-1, 1]) {
              const offset = side * (width / 2 + 2.16)
              const a = x - (dy * offset) / d,
                b = y + (dx * offset) / d
              ctx.drapeLine('walk', [a, b, a + dx, b + dy], 1.74, { color, clip })
            }
            if (d < 42 || f.kind === 'minor') continue
            const px = x + (dx * 9) / d,
              py = y + (dy * 9) / d
            for (let j = -width / 2 + 0.44; j < width / 2 - 0.16; j += 0.79) {
              const a = px - (dy * j) / d,
                b = py + (dx * j) / d
              ctx.drapeLine(
                'crossing',
                [a - (1.38 * dx) / d, b - (1.38 * dy) / d, a + (1.38 * dx) / d, b + (1.38 * dy) / d],
                0.42,
                { color, clip, caps: false },
              )
            }
          }
        }
      })
    }
}

export interface Street {
  a: T.Vector2
  b: T.Vector2
  width: number
  path: boolean
}
export interface House {
  id: string
  bounds: T.Box2
  center: T.Vector2
  points: T.Vector2[]
  angle: number
  width: number
  depth: number
  height: number
  small: boolean
  ridge?: { y: number; slope: number }
  turret?: number
  extra?: number
  style?: number
  shop?: 'cafe' | 'market' | 'books'
}
export function nearest(p: T.Vector2, roads: Street[]) {
  let distance = Infinity,
    road: Street | undefined
  const point = new T.Vector2(),
    delta = new T.Vector2(),
    check = new T.Vector2()
  for (const segment of roads) {
    const { a, b } = segment
    delta.subVectors(b, a)
    const t = T.MathUtils.clamp(check.subVectors(p, a).dot(delta) / (delta.lengthSq() || 1), 0, 1)
    check.copy(a).addScaledVector(delta, t)
    const d = check.distanceTo(p)
    if (d < distance) {
      distance = d
      point.copy(check)
      road = segment
    }
  }
  return { distance, point, road }
}

const buildingId = (f: BuildingFeature) => f.id?.toString() || f.geometry.coordinates[0][0].toString()
function levels(id: string) {
  for (const d of districts) {
    const change = d.design.changes.get(id)
    if (change) return change.floors
  }
  return 0
}
function describe(f: BuildingFeature, points: T.Vector2[], roads: Street[]): House {
  const bounds = new T.Box2().setFromPoints(points)
  const center = bounds.getCenter(new T.Vector2())
  const size = bounds.getSize(new T.Vector2())
  const h = f.height ?? 5
  const small =
    h <= 8 && size.length() < 36 && bounds.max.x > bounds.min.x && bounds.max.y > bounds.min.y && !f.minHeight
  let angle = 0,
    longest = 0
  for (let i = 0; i < points.length; i++) {
    const side = points[i].clone().sub(points[(i + 1) % points.length])
    if (side.lengthSq() > longest) {
      longest = side.lengthSq()
      angle = Math.atan2(side.x, side.y)
    }
  }
  if (small) {
    const { point, road } = nearest(center, roads)
    if (road) {
      point.sub(center)
      angle += (Math.round(((Math.atan2(point.x, point.y) - angle) * 2) / Math.PI) * Math.PI) / 2
    }
  }
  const oriented = new T.Box2().setFromPoints(points.map((p) => p.clone().rotateAround(center, angle)))
  const { x: w, y: d } = oriented.getSize(new T.Vector2())
  return {
    id: buildingId(f),
    center,
    bounds,
    points,
    angle,
    width: Math.min(w * 0.91, 14),
    depth: Math.min(d * 0.92, 18),
    height: h,
    small,
  }
}

function contains(poly: T.Vector2[], p: T.Vector2) {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i],
      b = poly[j]
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside
  }
  return inside
}

type WaterArea = { outline: T.Vector2[]; holes: T.Vector2[][]; pool: boolean }

export class Earth {
  group = new T.Group()
  horizon = new Horizon()
  neighbours = new Neighbours()
  map: Terrain
  streets: Street[] = []
  tracks: Street[] = []
  houses: House[] = []
  private water: WaterArea[] = []
  hiddenTrees = new Set<string>()
  clearSight?: ReturnType<typeof landscape>['clearSight']
  private decor = new T.Group()
  private fineFoliage: T.Object3D[] = []
  private showDetails = true
  // Keep the canopy volumes. Individual petals and blades are smaller
  // than a pixel at cruise height. Use separate thresholds on descent.
  foliageDetail(height: number) {
    const visible = height <= (this.showDetails ? 94 : 78)
    if (visible === this.showDetails) return
    this.showDetails = visible
    for (const item of this.fineFoliage) item.visible = visible
  }
  private additions = new T.Group()
  private parkBases = new Map<Cell, number>()
  private originals: House[] = []
  private grids: Grid[] = []
  private buildings: Buildings
  gridAt(p: T.Vector2) {
    const near = this.grids.slice().sort((a, b) => p.distanceTo(a.origin) - p.distanceTo(b.origin))[0]
    if (near && near.origin.distanceTo(p) < 240) return near
    const house = this.houses
      .filter((h) => h.small)
      .sort((a, b) => p.distanceTo(a.center) - p.distanceTo(b.center))[0]
    const district = new District(this.location(p.x, p.y), house?.angle ?? 0)
    districts.push(district)
    const grid = new Grid(district, p.clone())
    this.grids.push(grid)
    return grid
  }
  // Pick the actual roof or wall first, so a tall building never edits the
  // street behind it. Ignore tree canopies, parked cars and garden props.
  pickStructure(ray: T.Raycaster) {
    const parts = this.decor.children.filter((o) =>
      ['boards', 'tile', 'gable', 'spire', 'round'].includes(o.name),
    )
    const additions = this.additions.children.filter((o) =>
      [
        'boards',
        'tile',
        'gable',
        'spire',
        'round',
        'box',
        'leaf',
        'flower',
        'rounded',
        'stone',
        'tip',
        'ball',
      ].includes(o.name),
    )
    const hit = ray.intersectObjects([...parts, ...additions], false)[0]
    const big = this.buildings.pick(ray)
    if (big && (!hit || big.point.distanceTo(ray.ray.origin) < hit.distance)) {
      const house = this.houses.find((h) => h.id === buildingId(big.feature))
      if (house) return { house, point: big.point }
    }
    if (hit) {
      const id: string = hit.object.userData.owners[hit.instanceId!]
      return { house: this.houses.find((h) => h.id === id), point: hit.point, id }
    }
  }
  private clearAdditions() {
    for (const mesh of this.additions.children) if (mesh instanceof T.InstancedMesh) mesh.dispose()
    this.additions.clear()
    this.parkBases.clear()
  }
  private drawAdditions(at: T.Vector2) {
    this.clearAdditions()
    for (const grid of this.grids) {
      const { district, origin } = grid
      const nearby: Plot = new Map()
      for (const [key, c] of district.design.plot)
        if (grid.world(point(key)).distanceTo(at) < 145) nearby.set(key, c)
      if (!nearby.size) continue
      const meshes = model(
        new Batch(),
        nearby,
        (x, z) => {
          const p = grid.world({ x, z })
          let base = this.ground(p.x, p.y) ?? 0
          const tile = cell(nearby, x, z)
          if (tile?.feature) {
            // Terrace each tile on sloping ground. Reuse its exact level for
            // footsteps so the walking surface and the visible mat agree.
            for (const dx of [-0.5, 0.5])
              for (const dz of [-0.5, 0.5]) {
                const edge = grid.world({ x: x + dx, z: z + dz })
                base = Math.max(base, this.ground(edge.x, edge.y) ?? base)
              }
            this.parkBases.set(tile, base)
          }
          return base
        },
        'build/' + district.anchor.lat + ',' + district.anchor.lon + '/',
      )
      for (const m of meshes) {
        m.rotation.y = district.angle
        m.position.set(origin.x, 0, origin.y)
        this.additions.add(m)
      }
    }
    this.additions.updateMatrixWorld(true)
  }
  private revised() {
    return this.originals.map((h) => {
      for (const g of this.grids) {
        const change = g.district.design.changes.get(h.id)
        if (change) return remodel(h, change)
      }
      return h
    })
  }
  rebuild() {
    const next = this.revised()
    let cottages = false,
      tall = false
    next.forEach((h, i) => {
      const before = this.houses[i]
      if (
        before.height === h.height &&
        before.width === h.width &&
        before.depth === h.depth &&
        before.turret === h.turret &&
        before.style === h.style &&
        h.center.equals(before.center)
      )
        return
      if (h.small) cottages = true
      else tall = true
    })
    this.houses = next
    if (tall) this.buildings.invalidate()
    this.drawAdditions(this.anchor)
    if (cottages) this.decorate(this.anchor)
  }
  private decorate(at: T.Vector2) {
    this.clearDecor()
    const { meshes, lights, clearSight } = landscape(this, at)
    this.clearSight = clearSight
    this.decor.add(lights, ...meshes)
    this.fineFoliage = meshes.filter((mesh) => ['crown', 'blades', 'flower'].includes(mesh.name))
    for (const item of this.fineFoliage) item.visible = this.showDetails
    this.refreshHome()
    this.group.updateMatrixWorld(true)
  }
  refreshHome() {
    this.decor.traverse((o) => {
      if (!(o instanceof T.InstancedMesh)) return
      if (o.userData.bunting) o.visible = !!life.bunting
      for (const [i, key] of o.userData.colours) {
        o.setColorAt(i, new T.Color(life.colours[key as keyof typeof life.colours]))
        o.instanceColor!.needsUpdate = true
      }
    })
  }
  pickHouse(x: number, y: number, camera: T.Camera) {
    const ray = new T.Raycaster()
    ray.far = 75
    ray.setFromCamera(new T.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera)
    for (const hit of ray.intersectObject(this.decor)) {
      const id = hit.object.userData.owners[hit.instanceId!]
      const house = this.houses.find((h) => h.id === id)
      if (house) return house
    }
  }
  readonly shade = new GroundShade()
  private mats: T.Material[] = []
  private maps: T.Texture[] = []
  private anchor = new T.Vector2()
  private width: number
  private busy = false
  private disposed = false
  private crossings = new T.Raycaster()
  private roads: Roads
  constructor(public place: Place) {
    this.width = Utils.tileWidth(place.lat, zoom)
    const grass = lawn(this.width),
      roadMap = paving(true),
      stone = paving(),
      windows = facade()
    const sleepers = trackBed()
    this.maps = [this.shade.map, grass, stone, roadMap, windows, sleepers]
    const street = new T.MeshLambertMaterial({
      map: roadMap,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -5,
    })
    const setts = street.clone()
    setts.map = flagstones()
    this.maps.push(setts.map)
    const path = new T.MeshLambertMaterial({
      map: stone,
      polygonOffset: true,
      polygonOffsetFactor: -0.5,
      polygonOffsetUnits: -2,
    })
    const stripe = new T.MeshLambertMaterial({
      color: 0xfff8de,
      polygonOffset: true,
      polygonOffsetFactor: -1.45,
      polygonOffsetUnits: -8,
    })
    const rail = new T.MeshLambertMaterial({
      map: sleepers,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -6,
    })
    const wall = new T.MeshLambertMaterial({ map: windows })
    const roof = new T.MeshLambertMaterial({ color: 0x8c7173 })
    const ocean = withWater(
      new T.MeshLambertMaterial({
        color: 0x47a9c4,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -2,
      }),
    )
    for (const lane of [street, setts, path, rail]) painted(lane, this.shade)
    painted(wall)
    painted(roof)
    this.mats = [ocean, path, stripe, street, setts, rail, wall, roof]
    this.map = new Terrain({
      location: place,
      options: { zoom, nTiles: 1, zScale: 1, tileSegments: 64, tileSize: this.width },
      elevation: {
        maxZoom: 14,
        load: ({ x, y, z }) => elevation(z, x, y),
        encoding: altitude,
      },
      material: {
        lights: true,
        fog: true,
        create: () => painted(new T.MeshLambertMaterial({ map: grass }), this.shade),
      },
    })
    this.map.terrain.rotation.x = -Math.PI / 2
    this.group.add(this.map.terrain, this.decor, this.additions)
    const tile = ({ x, y }: TileRequest) => getTile(x, y)
    this.roads = this.map.addLayer(
      new Roads({
        source: { maxZoom: 14, load: async (req) => (await tile(req)).roads },
        material: (part) =>
          part === 'setts'
            ? setts
            : part === 'walk'
              ? path
              : part === 'crossing'
                ? stripe
                : part === 'rails'
                  ? rail
                  : part === 'lines'
                    ? undefined
                    : street,
        build: (ctx, draw) => {
          footpaths(ctx)
          draw(ctx.allFeatures.filter((f) => f.bridge || (!isPath(f) && f.kind !== 'minor')))
        },
      }),
    )
    this.map.addLayer(
      new Water({
        source: { maxZoom: 14, load: async (req) => (await tile(req)).water },
        material: (part) => (part === 'water' ? ocean : undefined),
      }),
    )
    this.buildings = this.map.addLayer(
      new Buildings({
        source: { maxZoom: 14, load: async (req) => (await tile(req)).buildings },
        material: (part) => (part === 'walls' ? wall : part === 'edges' ? undefined : roof),
        clip: false,
        build: (ctx, draw) =>
          draw(
            ctx.allFeatures
              .filter((f) => {
                if (f.geometry.type !== 'Polygon') return true
                const points = f.geometry.coordinates[0].map(([lon, lat]) => this.project({ lon, lat }))
                return !describe(f, points, []).small
              })
              .map((f) => {
                const extra = levels(buildingId(f))
                return extra ? { ...f, height: (f.height ?? 6) + extra * storey } : f
              }),
          ),
      }),
    )
  }
  project({ lat, lon }: Point) {
    const { x, y } = this.map.getPosition({ lat, lon, alt: 0 }, noLoad)
    return new T.Vector2(x, -y)
  }
  location(x: number, z: number) {
    const { lat, lon } = this.map.getLocation({ x, y: -z, z: 0 })
    return { lat, lon }
  }
  ground(x: number, z: number) {
    return this.map.getTerrainPositionSync(this.location(x, z), noLoad)?.z
  }
  floor(x: number, z: number) {
    const ground = this.ground(x, z)
    if (ground === undefined) return
    const decks = this.roads.group.children.filter((child) => child.name.startsWith('roads deck'))
    if (decks.length) {
      this.crossings.set(new T.Vector3(x, ground + 80, z), new T.Vector3(0, -1, 0))
      return this.crossings.intersectObjects(decks, false)[0]?.point.y ?? ground
    }
    return ground
  }
  inWater(p: T.Vector2, navigable = false) {
    return this.water.some(
      ({ outline, holes, pool }) =>
        !(navigable && pool) && contains(outline, p) && !holes.some((hole) => contains(hole, p)),
    )
  }
  openWater(p: T.Vector2, floor = this.floor(p.x, p.y)) {
    if (floor === undefined || !this.inWater(p, true)) return false
    // A bridge over mapped water still has a walkable deck.
    return floor - (this.ground(p.x, p.y) ?? floor) < 0.35
  }
  parkAt(p: T.Vector2) {
    if (!this.parkBases.size) return
    for (const grid of this.grids) {
      if (!grid.district.design.plot.size) continue
      const pos = grid.local(p)
      const tile = cell(grid.district.design.plot, pos.x, pos.z)
      if (!tile?.feature) continue
      const base = this.parkBases.get(tile)
      if (base === undefined) continue
      const center = grid.world(pos)
      const offset = p.clone().sub(center).rotateAround(new T.Vector2(), grid.district.angle)
      const surface = parkSurface(tile.feature, offset.x, offset.y)
      surface.height += base
      return surface
    }
  }
  roofAt(p: T.Vector2) {
    const h = this.obstacle(p)
    if (!h) return
    if ('ridge' in h && h.ridge) {
      const x = (p.x - h.center.x) * Math.cos(h.angle) - (p.y - h.center.y) * Math.sin(h.angle)
      return h.ridge.y - Math.abs(x) * h.ridge.slope
    }
    return (this.ground(p.x, p.y) ?? 0) + h.height
  }
  obstacle(p: T.Vector2) {
    for (const g of this.grids) {
      if (!g.district.design.plot.size) continue
      const { x, z } = g.local(p),
        c = cell(g.district.design.plot, x, z)
      if (c && solid(c)) return { height: c.height * storey + (c.kind === 'Tower' ? 4 : 1) }
    }
    const h = this.mapped(p)
    return h?.turret !== undefined ? { height: h.height + 10 } : h
  }
  mapped(p: T.Vector2) {
    return this.houses.find((h) => {
      if (!h.small) return h.bounds.containsPoint(p) && contains(h.points, p)
      if (h.center.distanceToSquared(p) > (h.width * h.width + h.depth * h.depth) * 0.33 + 4) return false
      const dx = p.x - h.center.x,
        dz = p.y - h.center.y
      const c = Math.cos(h.angle),
        s = Math.sin(h.angle)
      return Math.abs(dx * c - dz * s) < h.width / 2 + 0.38 && Math.abs(dx * s + dz * c) < h.depth / 2 + 0.38
    })
  }
  blocked(p: T.Vector2) {
    return !!this.obstacle(p)
  }
  landing(p: T.Vector2) {
    if (!this.blocked(p)) return p
    for (let r = 1; r <= 100; r++)
      for (let a = 0; a < 6.28; a += 0.31) {
        const alt = p.clone().add(new T.Vector2(Math.cos(a) * r, Math.sin(a) * r))
        if (!this.blocked(alt) && this.ground(alt.x, alt.y) !== undefined) return alt
      }
    return p
  }
  private readFeatures(data: Awaited<ReturnType<typeof features>>[], at: T.Vector2) {
    const v = ([lon, lat]: readonly number[]) => this.project({ lon, lat })
    const roads: Street[] = [],
      tracks: Street[] = []
    const houses: House[] = []
    const water: WaterArea[] = []
    const local = (p: T.Vector2) => Math.abs(p.x - at.x) < 200 && Math.abs(p.y - at.y) < 200
    for (const tile of data) {
      for (const f of tile.roads) {
        if (f.tunnel) continue
        const lines = f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates
        for (const line of lines)
          for (let i = 1; i < line.length; i++) {
            const a = v(line[i - 1]),
              b = v(line[i])
            if (new T.Box2().setFromPoints([a, b]).distanceToPoint(at) > 210) continue
            const target = f.kind === 'rail' ? tracks : roads
            target.push({
              a,
              b,
              width: f.width ?? ROAD_WIDTHS[f.kind],
              path: isPath(f),
            })
          }
      }
      for (const f of tile.water) {
        const polygons =
          f.geometry.type === 'Polygon'
            ? [f.geometry.coordinates]
            : f.geometry.type === 'MultiPolygon'
              ? f.geometry.coordinates
              : []
        for (const [outline, ...holes] of polygons) {
          water.push({
            outline: outline.map(v),
            holes: holes.map((ring) => ring.map(v)),
            pool: f.kind === 'swimming_pool',
          })
        }
      }
    }
    const main = roads.filter((s) => !s.path)
    for (const tile of data)
      for (const f of tile.buildings) {
        if (f.geometry.type !== 'Polygon') continue
        const points = f.geometry.coordinates[0].map(v)
        if (!points.length) continue
        const near = points.some(local)
        if (near || new T.Box2().setFromPoints(points).distanceToPoint(at) < 200)
          houses.push(describe(f, points, main))
      }
    for (const tile of data)
      for (const shop of tile.shops) {
        const p = this.project(shop)
        if (at.distanceTo(p) > 128) continue
        const house = houses.find((h) => h.bounds.containsPoint(p) && contains(h.points, p))
        if (house && !house.shop) house.shop = shop.label
      }
    this.water = water.filter((poly) => new T.Box2().setFromPoints(poly.outline).distanceToPoint(at) < 200)
    this.tracks = tracks
    this.streets = roads
    this.originals = houses
    this.grids = districts
      .map((d) => new Grid(d, this.project(d.anchor)))
      .filter((g) => g.origin.distanceTo(at) < 520)
    this.houses = this.revised()
    const village = this.project(home)
    if (!life.homeId && at.distanceTo(village) < 35) {
      const available = houses.filter((h) => h.small && !h.shop && h.width > 6 && h.depth > 5)
      available.sort((a, b) => a.center.distanceTo(village) - b.center.distanceTo(village))
      if (available.length) {
        life.homeId = available[0].id
        keep()
      }
    }
  }
  async load(at = this.project(this.place)) {
    const location = this.location(at.x, at.y)
    const { x, y } = Utils.position2tileFraction(location.lat, location.lon, zoom)
    const reach = 160 / this.width
    const wanted = new Set<string>()
    const sources = new Map<string, ReturnType<typeof features>>()
    const tiles = []
    for (let i = Math.floor(x - reach); i <= x + reach; i++)
      for (let j = Math.floor(y - reach); j <= y + reach; j++) {
        const id = Utils.getTileKey(zoom, i, j)
        wanted.add(id)
        sources.set((i >> 2) + ',' + (j >> 2), getTile(i >> 2, j >> 2))
        tiles.push({ i, j, id })
      }
    const data = await Promise.all(sources.values())
    if (this.disposed) return
    // Terrain is fetched first so a slow or failed tile cannot replace the
    // street and collision data under the player while they are walking.
    await Promise.all(tiles.map(({ i, j }) => this.map.addTileSegment(i, j)))
    if (this.disposed) return
    for (const { id, i, j } of tiles)
      if (!this.map.tileCache[id]?.loaded) {
        this.map.removeTileSegment(i, j)
        throw new Error('Terrain unavailable')
      }
    this.readFeatures(data, at)
    await this.map.whenReady()
    if (this.disposed) return
    for (const tile of Object.values(this.map.tileCache)) {
      if (!wanted.has(tile.key())) this.map.removeTileSegment(tile.x, tile.y)
    }
    this.map.terrain.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.receiveShadow = true
        o.castShadow = o.name.startsWith('buildings')
      }
    })
    this.anchor.copy(at)
    this.drawAdditions(at)
    this.decorate(at)
    this.horizon.update(this, at)
    this.neighbours.routes(this, at)
  }
  stream(p: T.Vector3, refresh: () => void, failed: () => void) {
    const at = new T.Vector2(p.x, p.z)
    if (this.busy || this.anchor.distanceTo(at) < 38) return
    this.busy = true
    this.load(at)
      .then(
        () => {
          if (!this.disposed) refresh()
        },
        () => {
          failed()
          return new Promise((resolve) => setTimeout(resolve, 10000))
        },
      )
      .finally(() => {
        this.busy = false
      })
  }
  private clearDecor() {
    this.decor.traverse((o) => {
      if (o instanceof T.InstancedMesh) o.dispose()
      if (o instanceof T.Points) o.geometry.dispose()
    })
    this.fineFoliage = []
    this.decor.clear()
    this.hiddenTrees.clear()
    this.clearSight = undefined
  }
  dispose() {
    this.disposed = true
    this.horizon.dispose()
    this.neighbours.dispose()
    this.group.removeFromParent()
    this.clearAdditions()
    this.clearDecor()
    this.map.clean()
    for (const layer of this.map.layers.slice()) this.map.removeLayer(layer)
    for (const resource of [...this.mats, ...this.maps]) resource.dispose()
  }
}
