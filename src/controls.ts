import * as T from 'three'
import {
  createElement,
  TrainFront,
  Store,
  Mountain,
  Earth,
  Map as MapIcon,
  Star,
  Settings,
  Share2,
  Clapperboard,
  Rocket,
  BookOpen,
  ChevronRight,
  Volume2,
  VolumeX,
  MapPin,
  Undo2,
  Eraser,
  ChevronUp,
  ChevronsUp,
  MousePointerClick,
  Mouse,
  Check,
  X,
  Search,
  House,
  LocateFixed,
  ArrowRight,
  BrushCleaning,
  Camera,
  Sun,
  Wind,
  Zap,
  Rotate3D,
  Waves,
  Heart,
  PawPrint,
  ShoppingBag,
  Castle,
} from 'lucide'

export const get = <E extends HTMLElement = HTMLButtonElement>(id: string) => document.getElementById(id) as E
export const game = get<HTMLCanvasElement>('game')
export const icons = {
  train: TrainFront,
  store: Store,
  mountain: Mountain,
  globe: Earth,
  map: MapIcon,
  star: Star,
  pin: MapPin,
  muted: VolumeX,
  settings: Settings,
  share: Share2,
  stories: Clapperboard,
  rocket: Rocket,
  book: BookOpen,
  next: ChevronRight,
  undo: Undo2,
  eraser: Eraser,
  up: ChevronUp,
  jump: ChevronsUp,
  click: MousePointerClick,
  mouse: Mouse,
  check: Check,
  close: X,
  search: Search,
  home: House,
  here: LocateFixed,
  go: ArrowRight,
  clean: BrushCleaning,
  camera: Camera,
  sun: Sun,
  drift: Wind,
  boost: Zap,
  roll: Rotate3D,
  sea: Waves,
  heart: Heart,
  me: PawPrint,
  shop: ShoppingBag,
  build: Castle,
}
for (const element of document.querySelectorAll<HTMLElement>('[data-icon]')) {
  element.replaceWith(createElement(icons[element.dataset.icon as keyof typeof icons]))
}

const colors = {
  Coral: '#ff5656',
  Tangerine: '#ff9129',
  Sunshine: '#ffcf23',
  Mint: '#2dcc88',
  Ocean: '#30adfa',
  Grape: '#9b6bf6',
  Berry: '#f562b0',
}
export const settings = { color: colors.Coral, pattern: 0, size: 3.5, tool: 'trail', sound: false }

let timer: number
export function tell(message: string, ms = 2600) {
  clearTimeout(timer)
  get('notice').textContent = message
  if (ms) timer = window.setTimeout(() => (get('notice').textContent = ''), ms)
}
export function tool(selected: string) {
  settings.tool = selected
  get('erase').setAttribute('aria-pressed', String(selected !== 'trail'))
  get('options').hidden = true
  get('pattern').setAttribute('aria-expanded', 'false')
}
get('erase').onclick = () => tool(settings.tool === 'erase' ? 'trail' : 'erase')
get('restore').onclick = () => {
  tool('restore')
  tell('Tap an object to clean it')
}
get('pattern').onclick = () => {
  const menu = get('options')
  menu.hidden = !menu.hidden
  get('pattern').setAttribute('aria-expanded', String(!menu.hidden))
}
const preferences = get<HTMLDialogElement>('settings')
get('settingsButton').onclick = () => preferences.showModal()
get('sound').onclick = () => {
  settings.sound = !settings.sound
  const sound = get('sound')
  sound.firstElementChild!.replaceWith(createElement(settings.sound ? Volume2 : VolumeX))
  sound.setAttribute('aria-checked', String(settings.sound))
  get('soundState').textContent = settings.sound ? 'On' : 'Off'
}
get('help').onclick = () => get<HTMLDialogElement>('guide').showModal()
for (const b of document.querySelectorAll<HTMLButtonElement>('.close'))
  b.onclick = () => b.closest('dialog')!.close()
get('play').onclick = () => {
  get<HTMLDialogElement>('guide').close()
  preferences.close()
}

export function transportMenu(open: boolean) {
  get('toggleRide').setAttribute('aria-expanded', String(open))
}
get('toggleRide').onclick = () => transportMenu(get('toggleRide').getAttribute('aria-expanded') !== 'true')
document.addEventListener('pointerdown', (e) => {
  if (!get('transport').contains(e.target as Node)) transportMenu(false)
})

for (const [name, color] of Object.entries(colors)) {
  const button = document.createElement('button')
  button.className = 'swatch'
  button.title = name
  button.setAttribute('aria-label', name)
  button.setAttribute('aria-pressed', String(color === settings.color))
  button.style.setProperty('--color', color)
  button.append(createElement(Check))
  button.onclick = () => {
    settings.color = color
    tool('trail')
    for (const b of get('palette').children) b.setAttribute('aria-pressed', String(b === button))
    get('palette').dispatchEvent(new Event('change'))
  }
  get('palette').append(button)
}

export const view = { yaw: 0, pitch: 0.273, distance: 6.5 }
let dragging = false
let changedLook = false
export function manualLook() {
  const looking = dragging || changedLook
  changedLook = false
  return looking
}
export function lift() {
  return Number(keys.has('KeyE') || keys.has('PageUp')) - Number(keys.has('KeyQ') || keys.has('PageDown'))
}
const stick = new T.Vector2()
const keys = new Set<string>()
const held = new Map<number, string>()
export function boosting() {
  return keys.has('ShiftLeft') || keys.has('ShiftRight') || Array.from(held.values()).includes('boost')
}
export function drifting() {
  return keys.has('KeyX') || Array.from(held.values()).includes('drift')
}
export function steering() {
  const pressed = (...codes: string[]) => Number(codes.some((c) => keys.has(c)))
  const x = pressed('KeyD', 'ArrowRight') - pressed('KeyA', 'ArrowLeft') + stick.x
  const z = pressed('KeyS', 'ArrowDown') - pressed('KeyW', 'ArrowUp') + stick.y
  return new T.Vector2(x, z).clampScalar(-1, 1)
}
export function movement() {
  const speed = keys.has('ShiftLeft') || keys.has('ShiftRight') ? 6.4 : 3.15
  return steering().clampLength(0, 1).multiplyScalar(speed)
}
export function controls(
  click: (x: number, y: number) => void,
  escape: () => void,
  slide: (x: number, y: number, dx: number, dy: number, start: boolean) => void,
) {
  let drag: { id: number; x: number; y: number; yaw: number; pitch: number; moved: boolean } | undefined
  game.onpointerdown = (e) => {
    if (!get('options').hidden) {
      tool(settings.tool)
      return
    }
    if (drag) return
    game.setPointerCapture(e.pointerId)
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw: view.yaw, pitch: view.pitch, moved: false }
  }
  game.oncontextmenu = (e) => e.preventDefault()
  game.onpointermove = (e) => {
    if (drag?.id !== e.pointerId) return
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y
    if (!drag.moved && Math.hypot(dx, dy) < 5) return
    const start = !drag.moved
    drag.moved = true
    if (document.body.dataset.studio) {
      slide(drag.x, drag.y, dx, dy, start)
      return
    }
    dragging = changedLook = true
    view.yaw = drag.yaw + dx * 0.006
    view.pitch = T.MathUtils.clamp(drag.pitch - dy * 0.004, -0.075, 1.23)
    game.style.cursor = 'grabbing'
  }
  game.onpointerup = (e) => {
    if (drag?.id !== e.pointerId) return
    if (!drag.moved && e.button === 0) click(e.clientX, e.clientY)
    dragging = false
    drag = undefined
    game.style.cursor = ''
  }
  game.onlostpointercapture = (e) => {
    if (drag?.id !== e.pointerId) return
    drag = undefined
    dragging = false
    game.style.cursor = ''
  }
  game.onwheel = (e) => {
    if (document.body.dataset.studio) return
    view.distance = T.MathUtils.clamp(view.distance + e.deltaY * 0.005, 3.8, 17)
  }
  for (const id of ['boost', 'drift']) {
    const button = get(id)
    button.onpointerdown = (e) => {
      button.setPointerCapture(e.pointerId)
      held.set(e.pointerId, id)
    }
    button.onlostpointercapture = (e) => held.delete(e.pointerId)
    button.oncontextmenu = (e) => e.preventDefault()
  }
  const touch = get('touch')
  touch.onpointerdown = (e) => {
    touch.setPointerCapture(e.pointerId)
    position(e)
  }
  function position(e: PointerEvent) {
    const b = touch.getBoundingClientRect()
    stick
      .set(e.clientX - b.x - b.width / 2, e.clientY - b.y - b.height / 2)
      .divideScalar(32)
      .clampLength(0, 1)
    touch.firstElementChild!.setAttribute(
      'style',
      `transform: translate(${stick.x * 26}px,${stick.y * 26}px)`,
    )
  }
  touch.onpointermove = (e) => {
    if (touch.hasPointerCapture(e.pointerId)) position(e)
  }
  touch.onlostpointercapture = () => {
    stick.set(0, 0)
    touch.firstElementChild!.removeAttribute('style')
  }
  window.onkeydown = (e) => {
    if (document.querySelector('dialog[open]')) return
    if (document.body.dataset.studio) {
      if (e.code === 'Escape' && !e.repeat) escape()
      if (document.body.dataset.studio === 'room' || document.body.dataset.studio === 'build')
        keys.add(e.code)
      return
    }
    if (e.code === 'KeyE' && !get('doorAction').hidden) {
      if (!e.repeat) get('doorAction').click()
      return
    }
    if (e.metaKey || e.ctrlKey || e.altKey) {
      if (e.code === 'KeyZ') {
        e.preventDefault()
        get('undo').click()
      }
      return
    }
    if (e.code === 'Escape' && get('toggleRide').getAttribute('aria-expanded') === 'true') {
      transportMenu(false)
      get('toggleRide').focus()
      return
    }
    keys.add(e.code)
    if (e.code === 'Space') {
      e.preventDefault()
      if (!e.repeat && !document.body.matches('[data-transfer="skydive"]')) {
        if (!get('jump').hidden) get('jump').click()
        else if (!get('flow').hidden) get('flow').click()
      }
      return
    }
    if (e.code === 'PageUp' || e.code === 'PageDown') e.preventDefault()
    if (e.repeat) return
    if (/^Digit[0-9]$/.test(e.code) || e.code === 'KeyU')
      (
        get('modes').children[
          e.code === 'KeyU' ? 10 : (Number(e.code.slice(-1)) || 10) - 1
        ] as HTMLButtonElement
      )?.click()
    if (e.code === 'KeyC' && !get('cruise').hidden) get('cruise').click()
    if (e.code === 'KeyV' && !get('pilot').hidden) get('pilot').click()
    if (e.code === 'KeyR' && !get('roll').hidden) get('roll').click()
    if (e.code === 'KeyL') get('light').click()
    if (e.code === 'KeyM') get('minimap').click()
    if (e.code === 'KeyZ') get('undo').click()
    if (e.code === 'KeyB' || e.code === 'Escape') tool('trail')
    if (e.code === 'KeyE' && !get('tools').hidden && get('cruise').hidden) get('erase').click()
    if (e.code === 'KeyH') get('help').click()
  }
  window.onkeyup = (e) => keys.delete(e.code)
  window.onblur = () => {
    held.clear()
    stick.set(0, 0)
    keys.clear()
    dragging = false
    drag = undefined
    game.style.cursor = ''
  }
}
