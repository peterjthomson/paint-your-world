import * as T from 'three'
import {
  createElement,
  X,
  ShoppingBag,
  Footprints,
  DoorOpen,
  Armchair,
  RotateCw,
  ZoomIn,
  ZoomOut,
  Check,
  Package,
  Shirt,
  House,
  Undo2,
  PartyPopper,
} from 'lucide'
import { avatar } from './avatar'
import { Room } from './room'
import type { Wildlife } from './wildlife'
import {
  animals,
  life,
  items,
  catalogue,
  fits,
  keep,
  type Item,
  type Animal,
  type Placeable,
  type Look,
  type Layout,
} from './life'
import { get, tell, steering } from './controls'
import { chime } from './paint'
import type { House as Cottage } from './earth'
import './studio.css'
import { Creative } from './creative'

const drawer = get('drawer'),
  actions = get('roomActions'),
  title = get('roomTitle')
const colours = {
  Rose: '#cc4945',
  Honey: '#ea9f33',
  Fern: '#718c4c',
  Lagoon: '#147975',
  Ocean: '#395a86',
  Plum: '#935694',
  Petal: '#ee91a9',
  Cream: '#f5d5a6',
}
const cloth = {
  Indigo: '#263f70',
  Teal: '#188682',
  Cherry: '#b92e41',
  Buttercup: '#eea132',
  Rose: '#f58ca5',
  Pine: '#456958',
  Sky: '#5088cc',
  Iris: '#845da8',
  Cloud: '#fff1d9',
}
function node<K extends keyof HTMLElementTagNameMap>(parent: HTMLElement, tag: K, cls = '', text = '') {
  const el = document.createElement(tag)
  el.className = cls
  el.textContent = text
  parent.append(el)
  return el
}
function button(parent: HTMLElement, label: string, action: () => void, icon?: typeof X, cls = '') {
  const b = node(parent, 'button', cls, label)
  b.type = 'button'
  if (icon) b.prepend(createElement(icon))
  b.onclick = action
  return b
}
function coins(parent: HTMLElement, n: number) {
  const badge = node(parent, 'span', 'price')
  node(badge, 'span', 'coin', '★')
  node(badge, 'b', '', String(n))
}
function palette(
  parent: HTMLElement,
  name: string,
  list: Record<string, string>,
  value: string,
  choose: (color: string) => void,
) {
  node(parent, 'h3', '', name)
  const row = node(parent, 'div', 'colourRow')
  for (const [key, color] of Object.entries(list)) {
    const b = button(row, '', () => choose(color), value === color ? Check : undefined)
    b.setAttribute('aria-label', name + ' ' + key)
    b.setAttribute('aria-pressed', String(value === color))
    b.style.background = color
  }
}
function available() {
  if (drawer.hidden) return { width: innerWidth, height: innerHeight }
  const b = drawer.getBoundingClientRect()
  return b.width > innerWidth * 0.83
    ? { width: innerWidth, height: b.top }
    : { width: b.left, height: innerHeight }
}

type Screen = 'build' | 'street' | 'home' | 'room' | 'visitor' | 'me' | 'shop' | 'decorate'
export class Studio {
  screen: Screen = 'street'
  private room?: Room
  builder?: Creative
  private visitor?: string
  private selection?: Item
  private preview?: Placeable
  private seat?: Item
  private previous: Screen = 'street'
  private undo: Layout[] = []
  private original?: Look
  private colours?: typeof life.colours
  private originalFlags = false
  private icons = new Map<string, string>()
  private angle = 0
  private zoom = false
  private closeUp = 0
  private startAngle = 0
  private grabbed?: Placeable
  private beforeSeat = new T.Vector3()
  private hasSteps = false
  saveProgress() {
    if (this.hasSteps && !this.original && !this.colours) {
      keep()
      this.hasSteps = false
    }
  }
  constructor(
    private renderer: T.WebGLRenderer,
    private wildlife: Wildlife,
    private change: () => void,
    private refresh: () => void,
    ready: () => boolean,
    world: () => { earth: import('./earth').Earth; player: T.Vector3 },
    private finishBuilding: () => void,
  ) {
    get('build').onclick = () => {
      if (!ready() || this.screen !== 'street') return
      this.builder ??= new Creative(() => this.escape())
      this.open('build')
      const { earth, player } = world()
      this.builder.open(earth, player)
    }
    get('me').onclick = () => {
      if (ready()) this.dress()
    }
    get('wallet').onclick = get('shop').onclick = () => {
      if (ready()) this.shop()
    }
    this.badge()
    this.balance()
  }
  private balance() {
    get('wallet').querySelector('b')!.textContent = String(life.coins)
    get('wallet').setAttribute('aria-label', life.coins + ' Starbucks')
  }
  explore(metres: number) {
    this.hasSteps = true
    life.walked += metres
    if (life.walked < 25) return
    life.coins += 10
    life.walked -= 25
    keep()
    this.balance()
    chime()
    tell('+10 Starbucks for exploring!', 1800)
  }
  private open(screen: Screen) {
    const scroll = screen === this.screen ? drawer.querySelector('.choices')?.scrollTop : 0
    this.screen = screen
    const street = screen === 'street',
      free = screen === 'visitor' || screen === 'room'
    if (street) {
      this.seat = undefined
      this.room?.reset()
      delete document.body.dataset.studio
    } else document.body.dataset.studio = screen
    get('studio').hidden = street
    drawer.hidden = street || free || screen === 'build'
    title.hidden = actions.hidden = !free
    for (const el of [drawer, title, actions]) el.replaceChildren()
    if (!street && screen !== 'home' && screen !== 'build') {
      this.room ??= new Room()
      this.room.show(
        screen === 'visitor' ? this.visitor : undefined,
        screen === 'decorate',
        this.selection,
        this.preview,
      )
    }
    if (scroll)
      queueMicrotask(() => {
        const list = drawer.querySelector('.choices')
        if (list) list.scrollTop = scroll
      })
    tell('')
  }
  private panel(name: string, icon: typeof X) {
    const header = node(drawer, 'div', 'drawerHead')
    const heading = node(header, 'h2', '', name)
    heading.prepend(createElement(icon))
    button(header, '', () => this.escape(), X, 'cancel').setAttribute('aria-label', 'Close')
    return node(drawer, 'div', 'choices')
  }
  private footer() {
    return node(drawer, 'div', 'steps')
  }
  private badge() {
    get('place').querySelector('img')!.src = this.icon('Player')
  }
  private thumbnail(parent: HTMLElement, id: Item | Animal | 'Crown') {
    const image = node(parent, 'img')
    image.src = this.icon(id)
    image.alt = ''
    parent.prepend(image)
  }
  private icon(id: Item | Animal | 'Crown' | 'Player') {
    // Render thumbnails from the actual models once, sharing the game context.
    const player = id === 'Player'
    if (player || !this.icons.has(id)) {
      const isAnimal = id in animals,
        outfit = id === 'Crown'
      const scene = new T.Scene()
      const a = player
        ? avatar(life.look, 0)
        : isAnimal || outfit
          ? avatar(
              {
                ...life.look,
                animal: isAnimal ? (id as Animal) : 'Cat',
                fur: isAnimal ? animals[id as Animal] : animals.Cat,
                hat: outfit ? 'Crown' : 'None',
              },
              0,
            )
          : null
      const subject = a ? a.body : this.room!.thumbnailModel(id as Item)
      const parent = subject.parent,
        visible = subject.visible
      subject.visible = true
      const light = new T.DirectionalLight(0xffe1b0, 2.59)
      light.position.set(3, 6, 4)
      scene.add(subject, light, new T.HemisphereLight(0xffffff, 0xffdddd, 2.06))
      if (a) a.update(0, 0, 0, 'Walk', 0, 0)
      const bounds = new T.Box3().setFromObject(subject)
      const center = a ? new T.Vector3(0, 1.808, 0) : bounds.getCenter(new T.Vector3())
      const rad = a ? 0.731 : Math.max(...bounds.getSize(new T.Vector3()).toArray()) * 0.624
      const cam = new T.OrthographicCamera(-rad, rad, rad, -rad, 0.1, 30)
      cam.position.copy(center).add(a ? new T.Vector3(-1, 0.5, 8) : new T.Vector3(3, 3, 7))
      cam.lookAt(center)
      const r = this.renderer
      const old = r.getViewport(new T.Vector4())
      const size = 128 / r.getPixelRatio()
      scene.background = new T.Color(player ? '#ffdf98' : '#fcf2dc')
      r.setViewport(0, 0, size, size)
      r.render(scene, cam)
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 128
      canvas.getContext('2d')!.drawImage(r.domElement, 0, r.domElement.height - 128, 128, 128, 0, 0, 128, 128)
      this.icons.set(id, canvas.toDataURL())
      r.setViewport(old)
      if (parent) parent.add(subject)
      subject.visible = visible
      a?.dispose()
    }
    return this.icons.get(id)!
  }
  private dress() {
    if (this.screen !== 'me') {
      this.previous = this.screen
      this.original = { ...life.look }
      this.angle = -0.39
      this.zoom = false
      this.closeUp = 0
    }
    this.open('me')
    this.room!.actor.wear()
    this.room!.actor.body.position.set(0, 0, 1.25)
    const choices = this.panel('My look', Shirt)
    const look = life.look
    const choose = (parts: Partial<Look>) => {
      Object.assign(look, parts)
      this.dress()
    }
    const species = node(choices, 'h3', '', 'Animal')
    button(
      species,
      'Outfit ↓',
      () => choices.querySelectorAll('h3')[2].scrollIntoView({ block: 'start' }),
      Shirt,
      'jump',
    )
    const grid = node(choices, 'div', 'species')
    for (const animal of Object.keys(animals) as Animal[]) {
      const b = button(grid, animal, () => choose({ animal, fur: animals[animal] }))
      b.setAttribute('aria-pressed', String(animal === look.animal))
      this.thumbnail(b, animal)
    }
    palette(
      choices,
      'Fur',
      {
        Natural: animals[look.animal],
        Ginger: '#cd6936',
        Mocha: '#85442a',
        Snow: '#fffafa',
        Soot: '#473a4b',
        Blush: '#ffa2b8',
        Lilac: '#b594df',
        Blue: '#81bfce',
      },
      look.fur,
      (fur) => choose({ fur }),
    )
    for (const [key, name, values] of [
      ['outfit', 'Outfit', ['Robe', 'Coat', 'Dress', 'Sailor']],
      ['hat', 'Hat', ['None', 'Beret', ...(life.owned.includes('Crown') ? ['Crown'] : [])]],
    ] as const) {
      node(choices, 'h3', '', name)
      const row = node(choices, 'div', 'segments')
      for (const value of values)
        button(row, value, () => choose({ [key]: value })).setAttribute(
          'aria-pressed',
          String(value === look[key]),
        )
      if (key === 'outfit') palette(choices, 'Fabric', cloth, look.cloth, (cloth) => choose({ cloth }))
    }
    palette(choices, 'Shoes', { Leather: '#773e30', ...cloth }, look.shoes, (shoes) => choose({ shoes }))
    const row = this.footer()
    button(row, 'Turn', () => (this.angle += Math.PI / 2), RotateCw)
    const zoom = button(row, '', () => {
      this.zoom = !this.zoom
      updateZoom()
    })
    const updateZoom = () => {
      zoom.replaceChildren(createElement(this.zoom ? ZoomOut : ZoomIn), this.zoom ? 'Full' : 'Zoom')
    }
    updateZoom()
    button(
      row,
      'Wear it',
      () => {
        this.original = undefined
        this.change()
        this.badge()
        keep()
        chime()
        this.back()
      },
      Check,
      'primary',
    )
  }
  private shop() {
    if (this.screen !== 'shop') this.previous = this.screen
    this.open('shop')
    const choices = this.panel('Village shop', ShoppingBag)
    const balance = node(choices, 'div', 'funds')
    coins(balance, life.coins)
    node(balance, 'span', '', 'Starbucks')
    node(choices, 'p', '', 'Walk 25 m outside to earn 10 more.')
    const grid = node(choices, 'div', 'inventory')
    const stock = [...items.filter((i) => catalogue[i].price), 'Crown'] as const
    for (const i of stock) {
      const price = i === 'Crown' ? 30 : catalogue[i].price,
        owned = life.owned.includes(i)
      const card = button(grid, i, () => {
        if (life.owned.includes(i) || life.coins < price) return
        life.coins -= price
        life.owned.push(i)
        keep()
        this.balance()
        this.shop()
        chime()
        tell(i === 'Crown' ? 'Crown added to your wardrobe' : i + ' added to your furniture')
      })
      this.thumbnail(card, i)
      if (owned) node(card, 'small', '', 'Owned')
      else coins(card, price)
      card.disabled = owned || life.coins < price
      card.setAttribute('aria-label', owned ? i + ' owned' : 'Buy ' + i + ' for ' + price + ' Starbucks')
    }
    const row = this.footer()
    button(
      row,
      'Wear',
      () => {
        this.back()
        this.dress()
      },
      Shirt,
    )
    button(
      row,
      this.previous === 'street' ? 'Go home' : 'Decorate',
      () => {
        if (this.previous === 'street') {
          this.back()
          get('myHome').click()
        } else this.decorate()
      },
      Armchair,
      'primary',
    )
  }
  home() {
    if (!this.colours) {
      this.colours = { ...life.colours }
      this.originalFlags = !!life.bunting
    }
    this.open('home')
    const choices = this.panel('My cottage', House)
    node(choices, 'p', '', 'Choose colours for your home in Devonport.')
    for (const part of ['Roof', 'Door', 'Walls'] as const) {
      palette(choices, part, colours, life.colours[part], (color) => {
        life.colours[part] = color
        this.refresh()
        this.home()
      })
    }
    const bought = life.owned.includes('Bunting')
    const flags = button(
      choices,
      life.bunting ? 'Party flags on' : 'Party flags',
      () => {
        life.bunting = !life.bunting
        this.refresh()
        this.home()
      },
      PartyPopper,
      'flags',
    )
    flags.setAttribute('aria-pressed', String(!!life.bunting))
    if (!bought) {
      flags.setAttribute('aria-label', 'Party flags for 15 Starbucks')
      coins(flags, 15)
      flags.disabled = life.coins < 15
      if (life.bunting) node(choices, 'small', '', 'Save or go inside to buy for 15 Starbucks.')
    }
    const row = this.footer()
    button(
      row,
      'Save',
      () => {
        this.saveHouse()
        this.open('street')
      },
      Check,
    )
    button(
      row,
      'Go inside',
      () => {
        this.saveHouse()
        this.enter()
      },
      DoorOpen,
      'primary',
    )
  }
  private saveHouse() {
    if (life.bunting && !life.owned.includes('Bunting')) {
      life.owned.push('Bunting')
      life.coins -= 15
      this.balance()
    }
    this.colours = undefined
    keep()
    chime()
  }
  enter() {
    this.seat = undefined
    this.walkIn()
    this.room!.reset()
  }
  visit(h: Cottage) {
    if (h.shop) {
      this.shop()
      return
    }
    this.visitor = h.id
    this.open('visitor')
    node(title, 'b', '', 'Neighbour’s window')
    node(title, 'small', '', 'Look only · This is someone else’s home')
    button(actions, 'Back outside', () => this.escape(), Footprints)
  }
  private stand() {
    this.seat = undefined
    this.room!.actor.body.position.copy(this.beforeSeat)
    this.walkIn()
  }
  private walkIn() {
    this.selection = undefined
    this.preview = undefined
    this.open('room')
    node(title, 'b', '', 'My cottage')
    node(title, 'small', '', this.seat ? 'Move to stand up' : 'Walk around or tap your things')
    if (this.seat) button(actions, 'Stand up', () => this.stand(), Footprints)
    else {
      button(actions, 'Decorate', () => this.decorate(), Armchair)
      button(actions, 'Shop', () => this.shop(), ShoppingBag)
      button(actions, 'Me', () => this.dress(), Shirt)
    }
    button(actions, 'Outside', () => this.open('street'), DoorOpen)
  }
  private decorate(item?: Item, preview?: Placeable) {
    this.selection = item
    this.preview = preview
    this.open('decorate')
    const choices = this.panel(item ?? 'Decorate', Armchair)
    if (item && preview) {
      const valid = fits(life.layout, item, preview)
      node(
        choices,
        'p',
        valid ? '' : 'warning',
        valid ? 'Drag or tap the floor, then choose Place.' : 'Try an open spot. Keep the doorway clear.',
      )
      const adjust = node(choices, 'div', 'segments')
      button(
        adjust,
        'Turn',
        () => this.decorate(item, { ...preview, turn: (preview.turn + 1) % 4 }),
        RotateCw,
      )
      if (life.layout[item]) button(adjust, 'Put away', () => this.place(item), Package)
      const row = this.footer()
      button(row, 'Cancel', () => this.decorate())
      button(row, 'Place', () => this.place(item, preview), Check, 'primary').disabled = !valid
      return
    }
    node(choices, 'p', '', 'Pick something here or tap it in your room.')
    const grid = node(choices, 'div', 'inventory')
    for (const i of items.filter((i) => life.owned.includes(i))) {
      const card = button(grid, i, () => this.decorate(i, { ...(life.layout[i] ?? { x: 0, z: 0, turn: 0 }) }))
      this.thumbnail(card, i)
      node(card, 'small', '', life.layout[i] ? 'In room' : 'Put out')
    }
    const row = this.footer()
    button(
      row,
      'Undo',
      () => {
        life.layout = this.undo.pop()!
        keep()
        this.decorate()
      },
      Undo2,
    ).disabled = !this.undo.length
    button(row, 'Done', () => this.enter(), Check, 'primary')
  }
  private place(item: Item, p?: Placeable) {
    if (p && !fits(life.layout, item, p)) return
    this.undo.push(structuredClone(life.layout))
    if (this.undo.length > 25) this.undo.shift()
    if (p) life.layout[item] = p
    else delete life.layout[item]
    keep()
    chime()
    this.decorate()
  }
  drag(x: number, y: number, dx: number, dy: number, start: boolean) {
    if (this.screen === 'me') {
      if (start) this.startAngle = this.angle
      this.angle = this.startAngle + dx * 0.015
      return
    }
    if (this.screen !== 'decorate' || !this.room) return
    if (start) {
      if (!this.selection) this.click(x, y)
      this.grabbed = this.preview
    }
    if (!this.selection || !this.grabbed) return
    // Move relative to the grabbed point so tall items don't jump under the pointer.
    const a = this.room.pick(x, y, true),
      b = this.room.pick(x + dx, y + dy, true)
    if (!a || !b || typeof a === 'string' || typeof b === 'string') return
    const p = { ...this.grabbed, x: this.grabbed.x + b.x - a.x, z: this.grabbed.z + b.z - a.z }
    if (p.x !== this.preview?.x || p.z !== this.preview?.z) this.decorate(this.selection, p)
  }
  click(x: number, y: number) {
    if (!this.room || (this.screen !== 'decorate' && this.screen !== 'room')) return
    if (
      this.screen === 'room' &&
      !this.seat &&
      this.wildlife.tap(x, y, this.room.camera, this.room.actor.body.position, true)
    )
      return
    const hit = this.room.pick(x, y, !!this.selection)
    if (!hit) return
    if (this.screen === 'decorate') {
      if (typeof hit === 'string') this.decorate(hit, { ...life.layout[hit]! })
      else if (this.selection && this.preview)
        this.decorate(this.selection, { ...hit, turn: this.preview.turn })
      return
    }
    if (this.seat) {
      this.stand()
      return
    }
    if (typeof hit !== 'string') return
    if (hit === 'Wardrobe') {
      this.dress()
      return
    }
    if (hit === 'Lamp') {
      life.lit = !life.lit
      keep()
      this.walkIn()
      return
    }
    if (hit === 'Sofa' || hit === 'Chair' || hit === 'Bed') {
      this.seat = hit
      const { x, z, turn } = life.layout[hit]!
      const pos = this.room.actor.body
      this.beforeSeat.copy(pos.position)
      pos.rotation.y = (turn * Math.PI) / 2
      pos.position.set(x, hit === 'Bed' ? 0.54 : 0.31, z)
      pos.translateZ(hit === 'Bed' ? 0.96 : 0.32)
      this.walkIn()
    } else if (hit === 'Gramophone') {
      chime()
      tell('♪  ♫  ♪')
    } else this.decorate(hit, { ...life.layout[hit]! })
  }
  private back() {
    if (this.previous === 'street') this.open('street')
    else this.enter()
  }
  escape() {
    if (this.screen === 'build') {
      this.builder!.leave()
      this.finishBuilding()
    }
    if (this.screen === 'me' && this.original) {
      life.look = this.original
      this.room!.actor.wear()
      this.original = undefined
      this.back()
    } else if (this.screen === 'home' && this.colours) {
      life.colours = this.colours
      life.bunting = this.originalFlags
      this.colours = undefined
      this.refresh()
      this.open('street')
    } else if (this.screen === 'decorate') {
      if (this.selection) this.decorate()
      else this.enter()
    } else if (this.screen === 'shop') this.back()
    else this.open('street')
  }
  frame(time: number, dt: number) {
    const room = this.room!
    const v = steering().clampLength(0, 1)
    const walking = this.screen === 'room' && v.lengthSq() > 0
    if (walking) {
      if (this.seat) this.stand()
      room.move(v.multiplyScalar(3.5 * dt))
    }
    // Use the same transition for the portrait lens, gaze, hands and wisp.
    const dressing = this.screen === 'me'
    if (dressing) room.actor.body.rotation.y = this.angle
    this.closeUp = dressing ? T.MathUtils.damp(this.closeUp, this.zoom ? 1 : 0, 9, dt) : 0
    room.actor.update(time, dt, walking ? 3.5 : 0, 'Walk', 0, 0, !!this.seat, this.closeUp)
    const { width, height } = available()
    if (this.screen === 'room') this.wildlife.room(room.scene, room.actor.body.position, dt)
    room.render(this.renderer, width, height, dressing, this.closeUp)
  }
  houseView(camera: T.PerspectiveCamera, h: Cottage, base: number) {
    const { width, height } = available()
    const target = new T.Vector3(h.center.x, base + 3.479, h.center.y)
    const face = new T.Vector3(Math.sin(h.angle), 0, Math.cos(h.angle))
    target.addScaledVector(face, h.depth / 2)
    camera.fov = 49
    const distance = Math.max(11.6, (((h.width + 3.7) * height) / width) * 1.1)
    camera.position.copy(target).addScaledVector(face, distance)
    camera.position.y += distance * 0.276
    camera.position.x += face.z * distance * 0.146
    camera.position.z -= face.x * distance * 0.146
    camera.lookAt(target)
    camera.setViewOffset(width, height, 0, 0, innerWidth, innerHeight)
    return target
  }
}
