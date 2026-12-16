import * as T from 'three'
import {
  MoonStar,
  ArrowLeft,
  Check,
  Dice5,
  Footprints,
  Grid2X2,
  Minus,
  Plus,
  Redo2,
  Scan,
  Undo2,
  RotateCcw,
  createElement,
} from 'lucide'
import { game, get, steering, tell } from './controls'
import { wingStyle } from './landscape'
import { chime } from './paint'
import type { Earth, House } from './earth'
import { sign } from './buildIcons'
import {
  cell,
  copyDesign,
  extend,
  finishes,
  original,
  outdoor,
  place,
  point,
  raise,
  remodel,
  solid,
  storey,
  stroke,
  tools,
  unit,
  type Grid,
  type Design,
  type Point,
  type Tool,
} from './plot'
import './creative.css'

// The original numeric shortcuts stay the same when the shelf grows.
const shortcuts: Partial<Record<string, Tool>> = {
  Digit1: 'House',
  Digit2: 'Tower',
  Digit3: 'Wall',
  Digit4: 'Path',
  Digit5: 'Tree',
  Digit6: 'Planters',
  Digit7: 'Height',
  Digit8: 'Erase',
  Digit9: 'Orbit',
  KeyG: 'Garden',
  KeyP: 'Playground',
}
const hints: Record<Tool, string> = {
  House: 'Tap a roof to add a floor · Drag a cottage wider or draw on open land',
  Tower: 'Tap a cottage to add a turret, or place a tower on the ground',
  Wall: 'Drag a wall across a path to leave a gate',
  Path: 'Draw up to a house for a door, or through a wall for a gate',
  Tree: 'Drag to plant a grove',
  Planters: 'Drag to alternate veggies and flowers · Tap a pair to swap sides',
  Garden: 'Tap for a rose arch · Tap again to swap · Drag for a garden',
  Playground: 'Tap for a slide · Tap again to swap · Drag for a playground',
  Height: 'Tap to raise one floor, or drag up and down',
  Erase: 'Tap a building to restore it · Drag to clear your additions',
  Orbit: 'Drag to turn · Pinch or scroll to zoom · Two fingers or Shift to pan',
}
function panel(parent: HTMLElement, cls: string) {
  const el = document.createElement('div')
  el.className = 'panel ' + cls
  parent.append(el)
  return el
}
function button(parent: HTMLElement, name: string, action: () => void, icon?: typeof Plus, caption = false) {
  const el = document.createElement('button')
  el.title = name
  el.setAttribute('aria-label', name)
  if (icon) el.append(createElement(icon))
  if (caption) el.append(document.createTextNode(name))
  el.onclick = action
  parent.append(el)
  return el
}
const pos = (e: PointerEvent) => new T.Vector2(e.clientX, e.clientY)
const clamp = T.MathUtils.clamp
type Gesture = {
  start: T.Vector2
  kind: Tool | 'Pan'
  before: Design
  house?: House
  wing?: { style: number; height: number }
  first: Point
  last: Point
  yaw: number
  pitch: number
  target: T.Vector3
  moved: boolean
}

export class Creative {
  private earth!: Earth
  private grid!: Grid
  private player!: T.Vector3
  private camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 7800)
  readonly target = new T.Vector3()
  private yaw = 0.53
  private pitch = 0.79
  private zoom = 1
  private get district() {
    return this.grid.district
  }
  private get design() {
    return this.district.design
  }
  private marker = new T.Mesh(
    new T.BoxGeometry(1, 1, 1),
    new T.MeshBasicMaterial({ transparent: true, opacity: 0.25, depthWrite: false }),
  )
  private dirty = false
  private hintUntil = 0
  private style = -1
  private tool: Tool = 'House'
  private pointers = new Map<number, T.Vector2>()
  private gesture?: Gesture
  private pinch?: {
    distance: number
    anchor: T.Vector3
    zoom: number
  }
  private ray = new T.Raycaster()
  private ui = document.createElement('section')
  private shelf = panel(this.ui, 'buildShelf')
  private hint = panel(this.ui, 'buildHint')
  private palette = panel(this.ui, 'buildColours')
  private history = panel(this.ui, 'buildHistory')
  private back = button(this.history, 'Undo', () => this.historyStep(false), Undo2)
  private forward = button(this.history, 'Redo', () => this.historyStep(true), Redo2)
  private actions = panel(this.ui, 'buildActions')
  private heading = document.createElement('strong')
  private input?: AbortController
  constructor(close: () => void) {
    this.ui.id = 'creative'
    this.hint.setAttribute('role', 'status')
    this.ui.setAttribute('aria-label', 'Creative mode')
    document.body.append(this.ui)
    const title = panel(this.ui, 'buildTitle')
    button(title, 'Back to the street', close, ArrowLeft)
    title.append(this.heading)
    button(this.ui, 'Explore', close, Footprints, true).className = 'buildWalk panel'
    button(this.actions, 'Surprise me', () => this.remix(false), Dice5, true)
    button(this.actions, 'Reset area', () => this.remix(true), RotateCcw, true)
    const camera = panel(this.ui, 'buildCamera')
    button(camera, 'Zoom in', () => this.scale(1.24), Plus)
    button(camera, 'Zoom out', () => this.scale(1 / 1.24), Minus)
    button(
      camera,
      'Top view',
      () => {
        this.pitch = 1.56
        this.yaw = this.grid.district.angle
      },
      Grid2X2,
    )
    button(camera, 'Change light', () => get('light').click(), MoonStar)
    button(camera, 'Find me', () => this.fit(), Scan)
    for (const tool of tools) {
      const name = tool === 'House' ? 'Extend' : tool
      const el = button(this.shelf, name, () => this.select(tool))
      el.innerHTML = sign(tool) + name
      if (tool === 'Height') el.className = 'editStart'
      if (tool === 'Playground') el.className = 'playTool'
    }
    for (const [i, style] of finishes.entries()) {
      const swatch = button(
        this.palette,
        style.name + ' roof',
        () => {
          this.style = i === this.style ? -1 : i
          this.sync()
        },
        Check,
      )
      swatch.style.background = style.roof
    }
    this.marker.visible = false
    this.marker.add(
      new T.LineSegments(
        new T.EdgesGeometry(this.marker.geometry),
        new T.LineBasicMaterial({ color: '#fff6bf' }),
      ),
    )
  }
  open(earth: Earth, player: T.Vector3) {
    this.earth = earth
    this.player = player
    this.grid = earth.gridAt(new T.Vector2(player.x, player.z))
    earth.group.add(this.marker)
    this.heading.textContent = earth.place.name
    this.style = -1
    this.ui.hidden = false
    this.select('House')
    this.fit()
    this.renderCamera()
    this.input = new AbortController()
    const opts = { capture: true, signal: this.input.signal }
    // Capture the shared canvas only while building. Street
    // painting, ride zoom and wardrobe gestures never see these events.
    game.addEventListener('pointerdown', this.down, opts)
    game.addEventListener('pointermove', this.move, opts)
    game.addEventListener('pointerup', this.up, opts)
    game.addEventListener('pointercancel', this.cancel, opts)
    game.addEventListener('lostpointercapture', this.lost, opts)
    game.addEventListener(
      'pointerleave',
      () => {
        this.marker.visible = false
      },
      opts,
    )
    game.addEventListener(
      'wheel',
      (e) => {
        e.stopImmediatePropagation()
        e.preventDefault()
        this.scale(Math.exp(-e.deltaY * 0.0015), new T.Vector2(e.clientX, e.clientY))
      },
      { ...opts, passive: false },
    )
    window.addEventListener(
      'keydown',
      (e) => {
        if (e.altKey) return
        if (e.code === 'KeyZ' || (e.code === 'KeyY' && (e.ctrlKey || e.metaKey))) {
          e.preventDefault()
          this.historyStep(e.shiftKey || e.code === 'KeyY')
        } else if (!e.metaKey && !e.ctrlKey) {
          if (e.code === 'KeyQ') this.yaw -= 0.18
          if (e.code === 'KeyE') this.yaw += 0.18
          if (e.code === 'Equal') this.scale(1.19)
          if (e.code === 'Minus') this.scale(0.84)
          const shortcut = shortcuts[e.code]
          if (shortcut) this.select(shortcut)
        }
      },
      opts,
    )
    // Do not capture blur on buttons. A toolbar button loses focus just
    // after the next pointerdown, while the new stroke is already underway.
    window.addEventListener(
      'blur',
      () => {
        this.abortStroke()
        this.sync()
      },
      { signal: this.input.signal },
    )
  }
  leave() {
    this.abortStroke()
    this.flush()
    this.marker.removeFromParent()
    this.input?.abort()
    this.ui.hidden = true
    game.style.cursor = ''
  }
  private sync() {
    this.hintUntil = 0
    this.back.disabled = !this.district.undo.length
    this.forward.disabled = !this.district.redo.length
    this.palette.hidden = this.tool !== 'House' && this.tool !== 'Tower' && !outdoor(this.tool)
    this.hint.textContent =
      this.tool === 'House' && this.style >= 0
        ? 'Tap a cottage roof to recolour it · Tap the swatch again to grow'
        : hints[this.tool]
    for (const [i, item] of Array.from(this.shelf.children).entries())
      item.setAttribute('aria-pressed', String(tools[i] === this.tool))
    for (const [i, item] of Array.from(this.palette.children).entries()) {
      const label = finishes[i].name + ' ' + (outdoor(this.tool) ? this.tool.toLowerCase() : 'roof')
      item.setAttribute('title', label)
      item.setAttribute('aria-label', label)
      item.setAttribute('aria-pressed', String(this.style === i))
    }
    this.marker.visible = false
    game.style.cursor = this.tool === 'Orbit' ? 'grab' : 'crosshair'
  }
  private select(tool: Tool) {
    this.abortStroke()
    this.tool = tool
    if (tool === 'House' || outdoor(tool)) this.style = -1
    this.sync()
  }
  private remix(reset: boolean) {
    this.abortStroke()
    const before = this.design
    this.district.design = copyDesign(before)
    const center = new T.Vector2(this.target.x, this.target.z)
    const nearby = this.earth.houses
      .filter((h) => h.center.distanceTo(center) < (reset ? 60 : 32))
      .sort((a, b) => a.center.distanceTo(center) - b.center.distanceTo(center))
    if (reset) {
      for (const h of nearby) this.design.changes.delete(h.id)
      for (const key of before.plot.keys())
        if (this.grid.world(point(key)).distanceTo(center) < 60) this.design.plot.delete(key)
    } else {
      for (const h of nearby.slice(0, 6)) {
        const edit = before.changes.get(h.id) ?? original
        this.design.changes.set(h.id, {
          ...edit,
          floors: 1 + Math.floor(Math.random() * 3),
          style: h.small ? Math.floor(Math.random() * finishes.length) : undefined,
          turret: h.small && h.width > 6 && Math.random() < 0.3 ? 2 : edit.turret,
        })
      }
      if (!nearby.length) tell('Move the view closer to some buildings')
    }
    this.commit(before)
  }
  private historyStep(redo: boolean) {
    this.abortStroke()
    this.district.step(redo)
    this.dirty = true
    this.sync()
  }
  private commit(before: Design) {
    if (this.district.commit(before)) chime()
    this.dirty = true
    this.sync()
  }
  private flush() {
    if (!this.dirty) return
    this.earth.rebuild()
    this.dirty = false
  }
  private fit() {
    this.pitch = 0.79
    this.yaw = 0.46
    this.zoom = 1
    this.target.copy(this.player)
    this.renderCamera()
  }
  private scale(by: number, mouse?: T.Vector2) {
    const anchor = mouse ? this.plane(mouse) : undefined
    this.zoom = clamp(this.zoom * by, 0.55, 5)
    this.renderCamera()
    if (anchor && mouse) this.target.add(anchor.sub(this.plane(mouse)))
  }
  private renderCamera() {
    const aspect = innerWidth / innerHeight
    const h = Math.max(29, 23 / aspect) / this.zoom
    const cam = this.camera
    Object.assign(cam, { left: -h * aspect, right: h * aspect, top: h, bottom: -h })
    this.target.x = clamp(this.target.x, this.player.x - 66, this.player.x + 66)
    this.target.z = clamp(this.target.z, this.player.z - 66, this.player.z + 66)
    this.target.y = (this.earth.ground(this.target.x, this.target.z) ?? this.player.y) + 2.8
    cam.position
      .set(
        Math.sin(this.yaw) * Math.cos(this.pitch),
        Math.sin(this.pitch),
        Math.cos(this.yaw) * Math.cos(this.pitch),
      )
      .multiplyScalar(260)
      .add(this.target)
    cam.lookAt(this.target)
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
  }
  private plane(v: T.Vector2) {
    this.ray.setFromCamera(
      new T.Vector2((2 * v.x) / innerWidth - 1, 1 - (2 * v.y) / innerHeight),
      this.camera,
    )
    const ray = this.ray.ray
    return ray.at((this.target.y - ray.origin.y) / ray.direction.y, new T.Vector3())
  }
  private pick(v: T.Vector2) {
    this.plane(v)
    const hit = this.earth.pickStructure(this.ray)
    const ground =
      hit?.point ??
      this.ray.intersectObjects(
        Object.values(this.earth.map.tileCache).map((t) => t.mesh),
        false,
      )[0]?.point
    if (!ground) return
    const p = new T.Vector2(ground.x, ground.z)
    if (p.distanceTo(new T.Vector2(this.player.x, this.player.z)) > 104) return
    const key = hit?.id?.split('/').at(-1)
    const local = this.grid.local(p)
    const pos =
      hit?.id?.startsWith('build/') && key && !cell(this.design.plot, local.x, local.z) ? point(key) : local
    return { pos, house: hit?.house ?? this.earth.mapped(p) }
  }
  private highlight(pos: Point, house?: House) {
    const p = house?.center ?? this.grid.world(pos)
    const c = cell(this.design.plot, pos.x, pos.z)
    const height = house
      ? house.height + (house.turret !== undefined ? 10 : house.small ? 2.25 : 0.25)
      : c && (solid(c) || c.kind === 'Gate')
        ? c.height * storey + 0.55
        : 0.32
    const m = this.marker
    m.visible = true
    m.scale.set(house ? house.width + 0.3 : unit, height, house ? house.depth + 0.3 : unit)
    if (house && !house.small) {
      const bounds = house.bounds.getSize(new T.Vector2())
      m.scale.set(bounds.x + 0.1, height, bounds.y + 0.1)
    }
    m.rotation.y = house ? (house.small ? house.angle : 0) : this.district.angle
    m.position.set(p.x, (this.earth.ground(p.x, p.y) ?? 0) + height * 0.5 + 0.09, p.y)
    m.material.color.set(this.tool === 'Erase' ? '#ff604d' : '#86ffdc')
  }
  private draw(g: Gesture, v: T.Vector2) {
    const { kind, before, first, house } = g
    if (kind === 'Pan' || kind === 'Orbit') return
    const delta = this.plane(v).sub(this.plane(g.start))
    const amount = g.moved ? Math.round((g.start.y - v.y) / Math.max(21, innerHeight * 0.049)) : 1
    if (house) {
      const prior = before.changes.get(house.id) ?? original
      let change = prior
      if (kind === 'Erase') change = original
      else if (kind === 'Tower' && house.small)
        change = { ...prior, turret: this.style >= 0 ? this.style : 2 }
      else if (kind === 'Height' || kind === 'House') {
        if (kind === 'House' && house.small && g.moved) {
          change = extend(house, prior, new T.Vector2(delta.x, delta.z))
          // Never trap the player inside an expanding wall.
          const growth = {
            ...original,
            left: change.left - prior.left,
            right: change.right - prior.right,
            front: change.front - prior.front,
            back: change.back - prior.back,
          }
          const next = remodel(house, growth)
          const check = new T.Vector2(this.player.x, this.player.z)
            .sub(next.center)
            .rotateAround(new T.Vector2(), house.angle)
          if (Math.abs(check.x) < next.width / 2 + 0.6 && Math.abs(check.y) < next.depth / 2 + 0.6)
            change = prior
        } else if (house.small && kind === 'House' && this.style >= 0)
          change = { ...prior, style: this.style }
        else change = raise(prior, amount)
      } else {
        this.hint.textContent = outdoor(kind)
          ? 'Choose open land beside this building'
          : 'Choose Extend or Height to edit this building'
        return
      }
      if (change === original) this.design.changes.delete(house.id)
      else this.design.changes.set(house.id, change)
      this.hint.textContent =
        kind === 'Erase'
          ? 'Original building'
          : kind === 'Tower'
            ? 'Corner turret'
            : kind === 'House' && !g.moved && house.small && this.style >= 0
              ? finishes[this.style].name + ' roof'
              : kind === 'House' && g.moved && house.small
                ? 'Extension · ' + (change.front + change.back + change.left + change.right).toFixed(1) + ' m'
                : change.floors
                  ? (house.small ? 'Cottage' : 'Building') +
                    ' · +' +
                    change.floors +
                    (change.floors === 1 ? ' floor' : ' floors')
                  : 'Original height'
      this.dirty = true
      return
    }
    if (kind === 'Height') {
      this.district.design = copyDesign(before)
      place(this.design.plot, first, kind, 0, amount)
      this.dirty = true
      this.highlight(first)
      return
    }
    const d = new T.Vector2(delta.x, delta.z)
      .rotateAround(new T.Vector2(), this.district.angle)
      .divideScalar(unit)
    const next = {
      x: first.x + clamp(Math.round(d.x), -16, 16),
      z: first.z + clamp(Math.round(d.y), -16, 16),
    }
    if (g.moved && g.last.x === next.x && g.last.z === next.z) return
    const rectangle = kind === 'House' || outdoor(kind)
    if (rectangle) this.district.design = copyDesign(before)
    const existing = cell(before.plot, first.x, first.z)
    if (
      kind === 'House' &&
      !g.moved &&
      this.style < 0 &&
      (existing?.kind === 'House' || existing?.kind === 'Tower')
    ) {
      place(this.design.plot, first, 'Height', existing.style)
      this.dirty = true
      this.highlight(first)
      return
    }
    const under = this.grid.local(new T.Vector2(this.player.x, this.player.z))
    const area = next.x !== first.x || next.z !== first.z
    let placed = 0
    for (const pos of stroke(rectangle ? first : g.last, next, rectangle)) {
      const p = this.grid.world(pos)
      if (kind !== 'Erase') {
        if (this.earth.mapped(p) || this.earth.inWater(p) || this.earth.ground(p.x, p.y) === undefined)
          continue
        if (pos.x === under.x && pos.z === under.z && ['House', 'Tower', 'Wall', 'Tree'].includes(kind))
          continue
      }
      const old = cell(before.plot, pos.x, pos.z)
      if (outdoor(kind)) {
        place(this.design.plot, pos, kind, this.style, 1, area ? first : undefined)
        if (cell(this.design.plot, pos.x, pos.z)?.kind === kind) placed++
        continue
      }
      place(this.design.plot, pos, kind, this.style >= 0 ? this.style : (g.wing?.style ?? 0))
      if (rectangle && g.wing && old?.kind !== 'House')
        place(this.design.plot, pos, 'Height', 0, g.wing.height - 1)
    }
    if (outdoor(kind)) {
      const feature = cell(this.design.plot, first.x, first.z)?.feature
      this.hint.textContent = !placed
        ? 'Choose open land away from buildings and paths'
        : area
          ? kind + ' · ' + placed + (placed === 1 ? ' tile' : ' tiles')
          : feature === 'Trampoline'
            ? 'Trampoline · Jump on the mat for extra height'
            : feature + ' · Tap again to swap'
    }
    this.dirty = true
    g.last = next
    this.highlight(next)
  }
  private down = (e: PointerEvent) => {
    e.stopImmediatePropagation()
    game.setPointerCapture(e.pointerId)
    const start = pos(e)
    this.pointers.set(e.pointerId, start)
    if (this.pointers.size > 1) {
      this.rollback()
      const [a, b] = this.pointers.values()
      const center = a.clone().lerp(b, 0.5)
      this.pinch = { distance: Math.max(1, a.distanceTo(b)), anchor: this.plane(center), zoom: this.zoom }
      return
    }
    this.flush()
    this.renderCamera()
    const hit = this.pick(start)
    const kind = e.button === 1 || e.shiftKey ? 'Pan' : e.button === 2 || !hit ? 'Orbit' : this.tool
    const first = hit?.pos ?? { x: 0, z: 0 }
    let wing
    if (kind === 'House' && !hit?.house) {
      const p = this.grid.world(first)
      const neighbour = this.earth.houses
        .filter((h) => h.small && h.bounds.distanceToPoint(p) < unit)
        .sort((a, b) => a.bounds.distanceToPoint(p) - b.bounds.distanceToPoint(p))[0]
      if (neighbour) wing = wingStyle(neighbour)
    }
    this.gesture = {
      wing,
      start,
      kind,
      before: this.design,
      first,
      last: first,
      house: hit?.house,
      yaw: this.yaw,
      pitch: this.pitch,
      target: this.target.clone(),
      moved: false,
    }
    this.marker.visible = false
    this.hintUntil = 0
    if (kind === 'Pan' || kind === 'Orbit') return
    this.district.design = copyDesign(this.design)
    if (!hit?.house) this.draw(this.gesture, start)
  }
  private move = (e: PointerEvent) => {
    e.stopImmediatePropagation()
    const v = pos(e)
    if (!this.pointers.has(e.pointerId)) {
      if (!this.pointers.size && this.tool !== 'Orbit') {
        const hit = this.pick(v)
        if (hit) this.highlight(hit.pos, hit.house)
        else this.marker.visible = false
      }
      return
    }
    this.pointers.set(e.pointerId, v)
    if (this.pinch && this.pointers.size === 2) {
      const [a, b] = this.pointers.values(),
        initial = this.pinch
      this.zoom = clamp((initial.zoom * a.distanceTo(b)) / initial.distance, 0.55, 5)
      this.renderCamera()
      this.target.add(initial.anchor.clone().sub(this.plane(a.clone().lerp(b, 0.5))))
      return
    }
    const drag = this.gesture
    if (!drag) return
    const delta = v.clone().sub(drag.start)
    if (delta.length() < 6 && !drag.moved) return
    drag.moved = true
    if (drag.kind === 'Orbit') {
      this.yaw = drag.yaw - delta.x * 0.008
      this.pitch = clamp(drag.pitch + delta.y * 0.006, 0.37, 1.56)
    } else if (drag.kind === 'Pan')
      this.target.copy(drag.target).add(this.plane(drag.start).sub(this.plane(v)))
    else this.draw(drag, v)
  }
  private up = (e: PointerEvent) => {
    e.stopImmediatePropagation()
    this.pointers.delete(e.pointerId)
    if (!this.pointers.size) this.pinch = undefined
    const g = this.gesture
    if (!g) return
    this.gesture = undefined
    if (g.kind === 'Pan' || g.kind === 'Orbit') return
    if (g.kind === 'Height' && !g.house && !cell(g.before.plot, g.first.x, g.first.z))
      tell('Tap a roof or wall')
    if (g.house && !g.moved) this.draw(g, g.start)
    const feedback = this.hint.textContent
    this.commit(g.before)
    if (g.house || outdoor(g.kind)) {
      this.hint.textContent = feedback
      this.hintUntil = performance.now() + 1850
    }
  }
  private rollback() {
    if (this.gesture && this.gesture.before !== this.design) {
      this.district.design = this.gesture.before
      this.dirty = true
    }
    this.gesture = undefined
    this.marker.visible = false
  }
  private abortStroke() {
    this.rollback()
    this.pointers.clear()
    this.pinch = undefined
  }
  private cancel = (e: PointerEvent) => {
    e.stopImmediatePropagation()
    this.abortStroke()
    this.sync()
  }
  private lost = (e: PointerEvent) => {
    if (this.pointers.has(e.pointerId)) this.cancel(e)
  }
  frame(dt: number) {
    if (this.hintUntil && performance.now() > this.hintUntil && !this.gesture) this.sync()
    this.flush()
    const dir = steering().clampLength(0, 1).rotateAround(new T.Vector2(), -this.yaw)
    if (dir.lengthSq() && !this.gesture) {
      this.target.x += (dir.x * dt * 23) / this.zoom
      this.target.z += (dir.y * dt * 23) / this.zoom
    }
    this.renderCamera()
    return this.camera
  }
}
