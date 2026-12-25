import * as T from 'three'
import { Earth, home, harbour, type Place, type House } from './earth'
import { avatar } from './avatar'
import { Studio } from './studio'
import { Wildlife } from './wildlife'
import { life } from './life'
import { navigate } from './navigation'
import { Reef } from './reef'
import { sky } from './sky'
import { Weather, skies, type Sky } from './weather'
import { glow } from './landscape'
import { FollowCamera } from './follow'
import { controls, game, get, manualLook, movement, settings, tell, view } from './controls'
import { Rides, framing, type Flight } from './rides'
import { Paint } from './paint'
import { setupPalette } from './patterns'
import { read, save } from './storage'

const scene = new T.Scene()
let reef: Reef | undefined
const mist = new T.FogExp2(0xd3e5f0, 0.0028)
scene.fog = mist
const renderer = new T.WebGLRenderer({ canvas: game, antialias: true, alpha: false })
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFShadowMap
const camera = new T.PerspectiveCamera(55, 1, 0.18, 7800)
function resize() {
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
  renderer.setPixelRatio(Math.min(1.75, devicePixelRatio))
  renderer.setSize(innerWidth, innerHeight, false)
}
window.onresize = resize
resize()
const sun = new T.DirectionalLight(0xfff0d9, 2.18)
sun.castShadow = true
Object.assign(sun.shadow.camera, { left: -23, right: 23, top: 23, bottom: -23, near: 0.5, far: 105 })
sun.shadow.mapSize.set(2048, 2048)
sun.shadow.normalBias = 0.024
sun.shadow.bias = -0.00025
sun.shadow.radius = 4.5
const ambient = new T.HemisphereLight()
scene.add(sun, sun.target, ambient)
const weather = new Weather()
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const forecast = get<HTMLSelectElement>('weather')
for (const sky of skies) forecast.add(new Option(sky, sky))
const savedSky = read<Sky>('weather', 'Changing')
let skyMode: Sky = skies.includes(savedSky) ? savedSky : 'Changing'
forecast.value = skyMode
forecast.onchange = () => {
  skyMode = skies[forecast.selectedIndex]
  save('weather', skyMode)
}
const daylight = sky(scene, sun, ambient, mist, weather)
const player = avatar()
scene.add(player.body)

setupPalette()
const paint = new Paint(scene, player.body)
const rides = new Rides(
  player.body,
  player.rider,
  paint,
  scene,
  (mode, flight) => void travel(harbour, { arrival: mode, flight }),
)
let earth: Earth,
  loading = false
const position = player.body.position
const follow = new FollowCamera()
let lastMode = rides.mode
const wildlife = new Wildlife(scene, renderer)
const studio = new Studio(
  renderer,
  wildlife,
  player.wear,
  () => earth.refreshHome(),
  () => !!earth && !loading,
  () => ({ earth, player: position }),
  () => {
    rides.foot.reset()
    // Undo can restore a building where the player has since walked.
    const here = new T.Vector2(position.x, position.z)
    if (earth.blocked(here)) {
      const safe = earth.landing(here)
      position.set(safe.x, earth.floor(safe.x, safe.y) ?? position.y, safe.y)
    }
    paint.bind(earth)
    frameCamera(performance.now() / 1000, 0, true)
  },
)
const houseCam = camera.clone()
function doorstep(h: House, distance = 0) {
  return h.center
    .clone()
    .addScaledVector(new T.Vector2(Math.sin(h.angle), Math.cos(h.angle)), h.depth / 2 + distance)
}
const cottage = () => earth.houses.find((h) => h.id === life.homeId)
get('myHome').onclick = async () => {
  if (loading || !earth) return
  if (!cottage() || earth.project(home).distanceTo(new T.Vector2(position.x, position.z)) > 34)
    await travel(home)
  const h = cottage()
  if (!h) {
    tell('Could not reach your cottage. Try again.')
    return
  }
  rides.foot.reset()
  rides.transfer.reset()
  const p = earth.landing(doorstep(h, 3.1))
  position.set(p.x, earth.floor(p.x, p.y) ?? 0, p.y)
  view.yaw = h.angle
  view.pitch = 0.18
  view.distance = 6.5
  player.body.rotation.y = h.angle + Math.PI
  frameCamera(performance.now() / 1000, 0, true)
  studio.home()
  persist()
}
function nearbyDoor() {
  const p = new T.Vector2(position.x, position.z)
  const h = earth.houses.find(
    (h) =>
      h.small &&
      h.width > 4 &&
      h.center.distanceToSquared(p) < 196 &&
      doorstep(h).distanceToSquared(p) < 4.8 ** 2,
  )
  const b = get('doorAction')
  b.hidden = !h
  if (!h) return
  const label = h.id === life.homeId ? 'Go inside' : h.shop ? 'Shop' : 'Look inside'
  if (b.textContent !== label) b.textContent = label
  b.onclick = () => (h.id === life.homeId ? studio.enter() : studio.visit(h))
}

function current(): Place {
  return earth ? { ...earth.place, ...earth.location(position.x, position.z) } : home
}
function persist() {
  if (earth) {
    studio.saveProgress()
    save('location', {
      place: current(),
      view: rides.mode === 'Walk' ? view : { ...view, distance: 6.5, pitch: 0.17 },
    })
  }
}
window.addEventListener('pagehide', persist)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) persist()
})
// Load Leaflet only when the player opens the map.
get('minimap').onclick = get('place').onclick = async () => {
  try {
    const { setupMap } = await import('./atlas')
    setupMap(current, (place) => travel(place, { arrival: 'Plane' }))
  } catch {
    tell('The map could not open. Try again.')
  }
}
type Trip =
  | { arrival: 'Walk'; view?: typeof view }
  | { arrival: 'Plane' }
  | { arrival: 'Jet Ski' | 'Submarine'; flight?: Flight }

async function travel(place: Place, trip: Trip = { arrival: 'Walk' }) {
  if (loading) return
  get('place').disabled = get('minimap').disabled = true
  loading = true
  tell('Exploring ' + place.name + '…', 0)
  const next = new Earth(place)
  try {
    await next.load()
  } catch (error) {
    console.error(error)
    next.dispose()
    loading = false
    tell('Could not reach that place. Try again soon.')
    get('place').disabled = get('minimap').disabled = false
    if (!earth && place !== home) await travel(home)
    return
  }
  earth?.dispose()
  earth = next
  scene.add(earth.group, earth.horizon.group, earth.neighbours.mesh)
  // An aircraft can start directly above the pin, even over a roof.
  const pin = earth.project(place)
  const p = trip.arrival === 'Plane' ? pin : earth.landing(pin)
  position.set(p.x, earth.floor(p.x, p.y) ?? 0, p.y)
  paint.bind(earth)
  player.body.rotation.y = 0.09
  view.yaw = 0.25
  view.pitch = 0.17
  view.distance = 6.5
  rides.bind(earth, trip.arrival === 'Plane' ? 'Plane' : 'Walk')
  if (trip.arrival === 'Walk' && trip.view) {
    Object.assign(view, trip.view)
    player.body.rotation.y = view.yaw - 0.17
  }
  weather.reset(position, position.y - rides.altitude, view.yaw)
  get('name').textContent = place.name
  get('area').textContent = place.area
  tell('')
  if (trip.arrival === 'Jet Ski' || trip.arrival === 'Submarine') {
    view.yaw = 2.16
    if (earth.inWater(p)) rides.choose(trip.arrival, trip.flight)
    else tell('Harbour water could not load')
  }
  // A cottage can be selected before the first animation frame after travel.
  // Initialise the raycasting camera before accepting input at the new stop.
  frameCamera(performance.now() / 1000, 0, true)
  camera.updateMatrixWorld()
  loading = false
  get('place').disabled = get('minimap').disabled = false
  persist()
}

get('jump').onclick = () => {
  if (!loading && rides.mode === 'Walk' && !rides.transfer.dropping && studio.screen === 'street')
    rides.foot.jump()
}
let cameraTilt = 0,
  cameraYaw = 0,
  cameraDistance = 0,
  cameraHeight = 0
function shadows(extent: number) {
  const shadow = sun.shadow.camera
  if (Math.abs(shadow.right - extent) > 1) {
    Object.assign(shadow, { left: -extent, right: extent, top: extent, bottom: -extent, far: extent * 4 })
    shadow.updateProjectionMatrix()
    sun.shadow.normalBias = extent * 0.00085
  }
}
// Scratch vectors belong to this camera and never escape a frame.
const check = new T.Vector2(),
  sight = new T.Vector2(),
  boom = new T.Vector3()
function frameCamera(time: number, dt: number, snapCamera = false) {
  const plane = rides.mode === 'Plane'
  const { pace, boost } = rides.motion
  const transfer = rides.transfer
  const drop = transfer.dropping
  const { airborne, swimming } = rides.foot
  const rush = transfer.pulse
  const targetDistance =
    (plane
      ? Math.max(view.distance, 6.7 / camera.aspect)
      : rides.mode === 'Submarine'
        ? Math.max(view.distance, 5.35 / camera.aspect)
        : view.distance) +
    Math.min(1, pace) * 0.48 +
    (boost ? 0.68 : 0) +
    rush * (transfer.diving ? -1.85 : drop ? 3.8 : 1.1) +
    (airborne ? 1.55 : 0)
  const focusHeight = drop ? 1 : swimming ? 0.74 : airborne ? 1.16 : framing[rides.mode][2]
  const pitch = Math.max(
    -0.075,
    (drop ? 0.53 + (transfer.diving ? 0.18 : 0.33) * rush : view.pitch + (airborne ? 0.27 : 0)) +
      rides.climb * 0.3 -
      Math.min(1, pace) * (plane ? 0.043 : 0.065),
  )
  if (snapCamera || drop) follow.reset(position)
  if (snapCamera) {
    cameraTilt = pitch
    cameraYaw = view.yaw
    cameraDistance = targetDistance
    cameraHeight = focusHeight
  }
  const angle = view.yaw - cameraYaw
  cameraYaw +=
    Math.atan2(Math.sin(angle), Math.cos(angle)) * (1 - Math.exp(-(rides.mode === 'Walk' ? 23 : 8) * dt))
  cameraHeight = T.MathUtils.damp(cameraHeight, focusHeight, 8, dt)
  cameraDistance = T.MathUtils.damp(cameraDistance, targetDistance, 7, dt)
  const yaw = cameraYaw + (transfer.diving ? 1.12 * rush : transfer.plunging ? -0.45 * rush : 0),
    distance = cameraDistance
  const focus = follow.focus(position, rides.mode === 'Walk' ? distance : distance * 0.6, camera.aspect, yaw)
  focus.y += cameraHeight
  const high = T.MathUtils.smoothstep(rides.altitude, 0, 95)
  mist.density = T.MathUtils.lerp(rides.mode === 'Walk' ? 0.009 : 0.0021, 0.00025, Math.sqrt(high))
  if (
    swimming ||
    rides.foot.waterLeap ||
    rides.mode === 'Jet Ski' ||
    rides.mode === 'Boat' ||
    rides.mode === 'Hovercraft' ||
    rides.mode === 'Submarine'
  )
    mist.density = 0.00031
  if (plane || drop) mist.density = Math.min(mist.density, 0.00065)
  const near = rides.pilot ? 0.21 : plane ? T.MathUtils.lerp(0.45, 1.8, high) : 0.18
  const fov =
    (rides.pilot ? 74 : plane ? 57 : rides.mode === 'Car' ? 60 : 55) +
    pace * 3 +
    (boost ? 7 : 0) +
    rush * (transfer.diving ? 9 : drop ? 17 : 10)
  if (Math.abs(camera.near - near) > 0.01 || Math.abs(camera.fov - fov) > 0.01) {
    camera.near = near
    camera.fov = T.MathUtils.damp(camera.fov, fov, 8, dt)
    camera.updateProjectionMatrix()
  }
  // Swing up over a wall if walking backwards would put it between the
  // camera and the player. Ease back down once the street opens up.
  const dx = Math.sin(yaw),
    dz = Math.cos(yaw)
  // Test from the actual character to the offset camera while they move off centre.
  const reach = distance * Math.cos(pitch)
  sight.set(focus.x + dx * reach - position.x, focus.z + dz * reach - position.z)
  const length = sight.length()
  sight.normalize()
  let tilt = -Infinity
  for (let d = 0.28; d < length + 0.3; d += 0.32) {
    check.set(position.x + sight.x * d, position.z + sight.y * d)
    if (plane || drop || airborne || rides.foot.rooftop) {
      const roof = earth.roofAt(check)
      if (roof !== undefined && roof > focus.y)
        tilt = Math.max(tilt, Math.min(1.36, Math.atan2(roof - focus.y + 1, d)))
      continue
    }
    const building = earth.obstacle(check)
    if (!building) continue
    tilt = Math.max(
      tilt,
      Math.min(Math.acos(T.MathUtils.clamp((d - 0.36) / distance, 0, 1)), Math.atan2(building.height + 3, d)),
    )
    break
  }
  cameraTilt = Math.max(tilt, T.MathUtils.damp(cameraTilt, pitch, plane ? 5 : 12, dt))
  boom.set(dx * Math.cos(cameraTilt), Math.sin(cameraTilt), dz * Math.cos(cameraTilt))
  camera.position.copy(focus).addScaledVector(boom, distance)
  if (!rides.pilot && rides.mode !== 'Submarine')
    follow.clearTerrain(earth, position, focus.y, camera.position, dt)
  camera.lookAt(focus)
  camera.rotateZ(-rides.bank * (plane ? 0.16 : 0.07) - transfer.roll)
  if (rides.pilot) rides.pilotView(camera)
  // A tree at the edge of the frame can now obscure the character.
  focus.set(position.x, focus.y, position.z)
  if (earth.clearSight?.(camera.position, focus, earth.hiddenTrees)) paint.syncTrees()
  // Keep the shadow map centred on the streets below during a climb.
  const extent = plane ? Math.min(245, 45 + rides.altitude * 1.45) : 32
  shadows(extent)
  sun.target.position.copy(position)
  sun.target.position.y -= rides.altitude
  glow.emissiveIntensity = daylight(position, extent, !rides.submerged)
  earth.foliageDetail(rides.altitude)
  earth.horizon.setVisibility(position, 2.6 / mist.density)
  navigate(earth, position, cameraYaw, rides, time)
}

controls(
  (x, y) => {
    if (!earth || loading) return
    if (studio.screen !== 'street') return studio.click(x, y)
    if (rides.transfer.dropping || rides.submerged) return
    if (rides.mode === 'Walk') {
      if (wildlife.tap(x, y, camera, position, false)) return
      const h = earth.pickHouse(x, y, camera)
      if (h?.id && h.id === life.homeId) get('myHome').click()
      else if (h) studio.visit(h)
    } else if (settings.tool !== 'trail') paint.click(x, y, camera)
  },
  () => studio.escape(),
  (...args) => studio.drag(...args),
)
let underwater = false
let previous = 0
function frame(now: number) {
  const time = now / 1000
  const delta = Math.min(0.06, time - previous)
  previous = time
  if (!earth || document.querySelector('dialog[open]')) return
  if (loading || (studio.screen !== 'street' && studio.screen !== 'room')) wildlife.pause()
  else wildlife.resume()
  if (studio.screen === 'build') {
    const editor = studio.builder!
    const lens = editor.frame(delta)
    mist.density = 0.00072
    shadows(72)
    sun.target.position.copy(editor.target)
    glow.emissiveIntensity = daylight(editor.target, 72, false)
    if (earth.clearSight?.(lens.position, editor.target, earth.hiddenTrees)) paint.syncTrees()
    renderer.render(scene, lens)
    return
  }
  if (studio.screen === 'home') {
    const h = cottage()
    if (!h) {
      studio.escape()
      return
    }
    const p = doorstep(h)
    const target = studio.houseView(houseCam, h, earth.ground(p.x, p.y) ?? 0)
    sun.target.position.copy(target)
    mist.density = 0.009
    glow.emissiveIntensity = daylight(target, 32, false)
    earth.clearSight?.(houseCam.position, target, earth.hiddenTrees)
    player.body.visible = false
    renderer.render(scene, houseCam)
    player.body.visible = true
    return
  }
  if (studio.screen !== 'street') {
    studio.frame(time, delta)
    return
  }
  const walking = rides.mode === 'Walk' && !rides.transfer.dropping
  if (!loading) {
    if (lastMode !== rides.mode) {
      follow.reset(position)
      lastMode = rides.mode
    }
    if (!rides.submerged)
      weather.step(delta, skyMode, position, position.y - rides.altitude, view.yaw, reduced.matches, earth)
    const looking = manualLook()
    if (walking) {
      const distance = rides.walk(delta, follow.walk(movement(), view.yaw), weather.updraft)
      if (distance) studio.explore(distance)
      if (rides.foot.action === 'walk') nearbyDoor()
      else get('doorAction').hidden = true
    } else rides.update(delta, time, weather)
    if (!rides.transfer.dropping) {
      const steering = Math.abs(rides.motion.turn) > 0.1 && !rides.lookingFromTrain
      view.yaw = follow.update(delta, view.yaw, {
        heading: rides.chaseHeading,
        moving: rides.velocity > 0.08 || steering,
        walking,
        steering: steering && !rides.pilot,
        looking: looking || rides.lookingFromTrain,
      })
    }
    earth.stream(
      position,
      () => paint.bind(earth),
      () => tell('Check your connection to keep exploring'),
    )
  }
  paint.animate(delta)
  player.update(
    time,
    delta,
    walking ? rides.foot.speed : 0,
    rides.mode,
    rides.motion.pace,
    rides.motion.turn,
    false,
    0,
    rides.transfer.dropping ? rides.transfer.progress : undefined,
    walking ? rides.foot : undefined,
    rides.transfer.diving,
  )
  earth.neighbours.update(earth, time)
  frameCamera(time, delta)
  if (underwater !== rides.submerged) {
    underwater = rides.submerged
    if (!reduced.matches)
      get('waterline').animate(
        [
          { opacity: 0.76, transform: 'translateY(' + (underwater ? 12 : -12) + '%)' },
          { opacity: 0, transform: 'translateY(' + (underwater ? -39 : 39) + '%)' },
        ],
        { duration: 580, easing: 'ease-out' },
      )
  }
  if (rides.submerged) {
    reef ??= new Reef()
    reef.render(renderer, player.body, camera, time, rides.depth, rides.painting)
    return
  }
  if (!loading)
    wildlife.street(
      earth,
      position,
      player.body.rotation.y,
      rides.transfer.dropping ? 'Plane' : rides.foot.swimming || rides.foot.waterLeap ? 'Boat' : rides.mode,
      delta,
    )
  renderer.render(scene, camera)
}
renderer.setAnimationLoop(frame)
const stored = read<{ place: Place; view: typeof view } | null>('location', null)
export const ready = stored ? travel(stored.place, { arrival: 'Walk', view: stored.view }) : travel(home)
