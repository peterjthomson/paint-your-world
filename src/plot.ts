import * as T from 'three'
import type { House, Point as Location } from './earth'

export const tools = [
  'House',
  'Tower',
  'Wall',
  'Path',
  'Tree',
  'Planters',
  'Garden',
  'Playground',
  'Height',
  'Erase',
  'Orbit',
] as const
export type Tool = (typeof tools)[number]
type Kind = Exclude<Tool, 'Height' | 'Erase' | 'Orbit'> | 'Gate'
export const finishes = [
  { name: 'Poppy', roof: '#c95135', wall: '#ffe2ac', trim: '#29766e' },
  { name: 'Lagoon', roof: '#257574', wall: '#ffedcb', trim: '#b95b39' },
  { name: 'Blueberry', roof: '#435382', wall: '#f5cfad', trim: '#525277' },
  { name: 'Honey', roof: '#d7872e', wall: '#fff0ce', trim: '#316364' },
  { name: 'Heather', roof: '#925079', wall: '#ffdbcd', trim: '#6b4361' },
]
const planters = ['Veggies & flowers', 'Flowers & veggies'] as const
export const features = {
  Planters: planters,
  Garden: ['Rose arch', 'Fountain', 'Bench', planters[0]],
  Playground: ['Slide', 'Swings', 'Seesaw', 'Trampoline'],
} as const
type Outdoor = keyof typeof features
export type Feature = (typeof features)[Outdoor][number]
export function outdoor(kind: string): kind is Outdoor {
  return kind === 'Planters' || kind === 'Garden' || kind === 'Playground'
}
export type Cell = { kind: Kind; height: number; style: number; feature?: Feature }
export type Plot = Map<string, Cell>
export type Point = { x: number; z: number }
export const unit = 3.2,
  storey = 2.9,
  maxHeight = 8
export const index = (x: number, z: number) => x + ',' + z
export function point(key: string) {
  const [x, z] = key.split(',').map(Number)
  return { x, z }
}
export const cell = (p: Plot, x: number, z: number) => p.get(index(x, z)) ?? null
export const solid = (c: Cell | null) => c?.kind === 'House' || c?.kind === 'Tower' || c?.kind === 'Wall'
export const road = (c: Cell | null) => c?.kind === 'Path' || c?.kind === 'Gate'
export const directions = [
  [0, 1],
  [1, 0],
  [0, -1],
  [-1, 0],
]
export function place(plot: Plot, pos: Point, tool: Tool, style: number, rise = 1, start?: Point) {
  if (tool === 'Orbit') return
  const i = index(pos.x, pos.z),
    old = plot.get(i) ?? null
  if (tool === 'Erase') {
    plot.delete(i)
    return
  }
  if (tool === 'Height') {
    if (old && (solid(old) || old.kind === 'Gate'))
      plot.set(i, { ...old, height: Math.max(1, Math.min(maxHeight, old.height + rise)) })
    return
  }
  if (outdoor(tool)) {
    if (solid(old) || road(old)) return
    const options: readonly Feature[] = features[tool]
    let variant = 0
    if (tool === 'Planters' && (start || old?.kind !== tool)) {
      // Each tile has two beds. Reverse the pair in alternate rows, including
      // when separate strokes meet or the player starts on a negative grid row.
      variant = Math.abs(pos.z) % 2
    } else if (start) {
      // Lay out a mixed court from the corner the player started on.
      // Every 2 by 2 patch offers all four features, even if dragged backwards.
      const dx = Math.abs(pos.x - start.x),
        dz = Math.abs(pos.z - start.z)
      variant = (dx % 2) + 2 * (dz % 2) + 2 * Math.floor(dx / 2) + Math.floor(dz / 2)
    } else if (old?.kind === tool && old.feature) {
      const recolour = style >= 0 && style !== old.style
      variant = options.indexOf(old.feature) + (recolour ? 0 : 1)
    }
    plot.set(i, {
      kind: tool,
      height: 1,
      style: style >= 0 ? style : old?.kind === tool ? old.style : 0,
      feature: options[variant % options.length],
    })
    return
  }
  // Crossing a wall and a path creates a passage in either drawing order.
  const gate =
    (tool === 'Wall' && road(old)) || (tool === 'Path' && (old?.kind === 'Wall' || old?.kind === 'Gate'))
  const kind = gate ? 'Gate' : tool
  const height = old && (old.kind === kind || gate) ? old.height : kind === 'Tower' ? 2 : 1
  plot.set(i, { kind, height, style })
}

// Fill intermediate cells even on fast pointer moves. A cardinal chain
// keeps paths and walls continuous at bends.
export function stroke(from: Point, to: Point, rect: boolean) {
  const points: Point[] = []
  if (rect) {
    for (let z = Math.min(from.z, to.z); z <= Math.max(from.z, to.z); z++)
      for (let x = Math.min(from.x, to.x); x <= Math.max(from.x, to.x); x++) points.push({ x, z })
  } else {
    let { x, z } = from
    const dx = Math.abs(x - to.x),
      dz = Math.abs(z - to.z)
    points.push({ x, z })
    while (x !== to.x || z !== to.z) {
      if ((0.5 + Math.abs(from.x - x)) * dz < (0.5 + Math.abs(from.z - z)) * dx) x += Math.sign(to.x - x)
      else z += Math.sign(to.z - z)
      points.push({ x, z })
    }
  }
  return points
}

// Greedily cover matching voxels with rectangles. The largest area wins,
// so a row of cottages can grow into a hall with a single continuous roof.
export function roofs(plot: Plot) {
  const used = new Set<string>()
  const runs = []
  const ordered = Array.from(plot.keys(), point).sort((a, b) => a.z - b.z || a.x - b.x)
  for (const { x, z } of ordered) {
    const i = index(x, z),
      c = plot.get(i)
    if (c?.kind !== 'House' || used.has(i)) continue
    const matches = (u: number, v: number) => {
      const n = cell(plot, u, v)
      return n?.kind === 'House' && n.height === c.height && n.style === c.style && !used.has(index(u, v))
    }
    let w = 1,
      d = 1,
      span = Infinity
    for (let v = z; matches(x, v); v++) {
      let width = 1
      while (width < span && matches(x + width, v)) width++
      span = width
      if (span * (v - z + 1) > w * d) {
        w = span
        d = v - z + 1
      }
    }
    for (let j = z; j < z + d; j++) for (let k = x; k < x + w; k++) used.add(index(k, j))
    runs.push({ x, z, w, d, ...c })
  }
  return runs
}

// Offsets are metres in the building's own axes. The other three walls
// stay fixed when one wall is pulled out from its mapped position.
export type Addition = {
  floors: number
  left: number
  right: number
  front: number
  back: number
  style?: number
  turret?: number
}
export const original: Addition = { floors: 0, left: 0, right: 0, front: 0, back: 0 }
export type Design = { changes: Map<string, Addition>; plot: Plot }
export function copyDesign(d: Design): Design {
  return { changes: new Map(d.changes), plot: new Map(d.plot) }
}
export function remodel(h: House, change: Addition) {
  const { left, right, front, back, floors, style } = change
  const offset = new T.Vector2((right - left) / 2, (front - back) / 2).rotateAround(new T.Vector2(), -h.angle)
  return {
    ...h,
    center: h.center.clone().add(offset),
    width: h.width + left + right,
    depth: h.depth + front + back,
    height: h.height + floors * storey,
    extra: floors,
    style,
    turret: change.turret,
  }
}
export function extend(h: House, before: Addition, drag: T.Vector2) {
  const delta = drag.clone().rotateAround(new T.Vector2(), h.angle)
  const horizontal = Math.abs(delta.x) > Math.abs(delta.y)
  const wall = horizontal ? (delta.x < 0 ? 'left' : 'right') : delta.y < 0 ? 'back' : 'front'
  const units = Math.round(Math.abs(horizontal ? delta.x : delta.y) / (unit / 2))
  const next = { ...before }
  next[wall] = Math.min(16, before[wall] + (units * unit) / 2)
  return next
}
export function raise(before: Addition, by: number) {
  return { ...before, floors: T.MathUtils.clamp(before.floors + by, 0, maxHeight) }
}

// Edits live for this play session. Geographic origins let a new terrain
// tile or a return trip reproject the same work.
export class District {
  design: Design = { changes: new Map(), plot: new Map() }
  undo: Design[] = []
  redo: Design[] = []
  constructor(
    readonly anchor: Location,
    readonly angle: number,
  ) {}
  commit(before: Design) {
    const same = <A>(a: Map<string, A>, b: Map<string, A>) =>
      a.size === b.size && Array.from(a).every(([k, v]) => JSON.stringify(v) === JSON.stringify(b.get(k)))
    if (same(before.plot, this.design.plot) && same(before.changes, this.design.changes)) return false
    this.undo.push(before)
    if (this.undo.length > 60) this.undo.shift()
    this.redo = []
    return true
  }
  step(redo: boolean) {
    const next = (redo ? this.redo : this.undo).pop()
    if (!next) return
    ;(redo ? this.undo : this.redo).push(this.design)
    this.design = next
  }
}
export const districts: District[] = []
export class Grid {
  constructor(
    readonly district: District,
    readonly origin: T.Vector2,
  ) {}
  world({ x, z }: Point) {
    return new T.Vector2(x * unit, z * unit)
      .rotateAround(new T.Vector2(), -this.district.angle)
      .add(this.origin)
  }
  local(v: T.Vector2) {
    const p = v.clone().sub(this.origin).rotateAround(new T.Vector2(), this.district.angle).divideScalar(unit)
    return { x: Math.round(p.x), z: Math.round(p.y) }
  }
}
