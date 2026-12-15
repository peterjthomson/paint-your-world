import * as T from 'three'
import './style.css'
import { Earth, home, harbour, type Place } from './earth'
import { makeFox } from './fox'
import { navigate } from './navigation'
import { sky } from './sky'
import { glow } from './landscape'
import { controls, game, get, movement, settings, tell, view } from './controls'
import { Rides, framing } from './rides'
import { Paint } from './paint'
import { setupPalette } from './patterns'
import { read, save } from './storage'

const scene = new T.Scene()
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
sun.shadow.radius = 3
const ambient = new T.HemisphereLight()
scene.add(sun, sun.target, ambient)
const daylight = sky(scene, sun, ambient, mist)
const fox = makeFox()
scene.add(fox.body)

setupPalette()
const paint = new Paint(scene, fox.body, fox.tip)
const rides = new Rides(fox.body, fox.rider, paint, scene, () => void travel(harbour, true))
let earth: Earth,
  loading = false
const position = fox.body.position
function current(): Place {
  return earth ? { ...earth.place, ...earth.location(position.x, position.z) } : home
}
function persist() {
  if (earth)
    save('location', {
      place: current(),
      view: rides.mode === 'Walk' ? view : { ...view, distance: 6.5, pitch: 0.17 },
    })
}
window.addEventListener('pagehide', persist)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) persist()
})
// Load Leaflet only when the player opens the map.
get('mapButton').onclick = get('place').onclick = async () => {
  try {
    const { setupMap } = await import('./atlas')
    setupMap(current, travel)
  } catch {
    tell('The map could not open. Try again.')
  }
}
get('minimap').onclick = () => get('mapButton').click()
async function travel(place: Place, saved = false, rail = false, restoredView?: typeof view) {
  if (loading) return
  get('place').disabled = get('mapButton').disabled = true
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
    get('place').disabled = get('mapButton').disabled = false
    if (!earth && place !== home) await travel(home, true)
    return
  }
  earth?.dispose()
  earth = next
  scene.add(earth.group, earth.horizon.group, earth.neighbours.mesh)
  const p = earth.spawn(saved)
  position.set(p.x, earth.floor(p.x, p.y) ?? 0, p.y)
  paint.bind(earth)
  rides.bind(earth)
  fox.body.rotation.y = 0.09
  view.yaw = 0.25
  view.pitch = 0.17
  view.distance = 6.5
  if (restoredView) {
    Object.assign(view, restoredView)
    fox.body.rotation.y = view.yaw - 0.17
  }
  get('name').textContent = place.name
  get('area').textContent = place.area
  tell('')
  if (rail) rides.choose('Train')
  if (place === harbour) {
    view.yaw = 2.16
    if (earth.inWater(p)) rides.choose('Jet Ski')
    else tell('Harbour water could not load')
  }
  // A brush click can land before the first animation frame after travel.
  // Initialise the raycasting camera before accepting input at the new stop.
  frameCamera(performance.now() / 1000, 0, true)
  camera.updateMatrixWorld()
  loading = false
  get('place').disabled = get('mapButton').disabled = false
  persist()
}

function walk(delta: number) {
  const speed = movement()
  const p = new T.Vector2(position.x, position.z)
  const step = speed.clone().multiplyScalar(delta)
  for (const coord of ['x', 'y'] as const) {
    if (!step[coord]) continue
    p[coord] += step[coord]
    if (earth.blocked(p) || earth.ground(p.x, p.y) === undefined) p[coord] -= step[coord]
  }
  if (speed.lengthSq()) {
    const target = Math.atan2(speed.x, speed.y) - fox.body.rotation.y
    fox.body.rotation.y += Math.atan2(Math.sin(target), Math.cos(target)) * (1 - Math.exp(-17 * delta))
    position.set(p.x, earth.floor(p.x, p.y) ?? position.y, p.y)
  }
  return speed.length()
}
let cameraTilt = 0,
  cameraYaw = 0,
  cameraDistance = 0,
  cameraHeight = 0
function frameCamera(time: number, dt: number, snapCamera = false) {
  const plane = rides.mode === 'Plane'
  const { pace, boost } = rides.motion
  const targetDistance =
    (plane ? Math.max(view.distance, 6.7 / camera.aspect) : view.distance) +
    Math.min(1, pace) * 0.48 +
    (boost ? 0.68 : 0)
  const focusHeight = framing[rides.mode][2]
  const pitch = Math.max(-0.075, view.pitch + rides.climb * 0.3 - Math.min(1, pace) * (plane ? 0.043 : 0.065))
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
  const yaw = cameraYaw,
    distance = cameraDistance
  const focus = position.clone()
  focus.y += cameraHeight
  const high = T.MathUtils.smoothstep(rides.altitude, 0, 95)
  mist.density = T.MathUtils.lerp(rides.mode === 'Walk' ? 0.0026 : 0.0016, 0.00025, Math.sqrt(high))
  if (rides.mode === 'Jet Ski' || rides.mode === 'Boat') mist.density = 0.00031
  if (plane) mist.density = Math.min(mist.density, 0.00065)
  const near = rides.pilot ? 0.21 : plane ? T.MathUtils.lerp(0.45, 1.8, high) : 0.18
  const fov = (rides.pilot ? 74 : plane ? 57 : rides.mode === 'Car' ? 60 : 55) + pace * 3 + (boost ? 7 : 0)
  if (Math.abs(camera.near - near) > 0.01 || Math.abs(camera.fov - fov) > 0.01) {
    camera.near = near
    camera.fov = T.MathUtils.damp(camera.fov, fov, 8, dt)
    camera.updateProjectionMatrix()
  }
  // Swing up over a wall if walking backwards would put it between the
  // camera and the fox. Ease back down once the street opens up.
  const check = new T.Vector2()
  const dx = Math.sin(yaw),
    dz = Math.cos(yaw)
  let tilt = -Infinity
  for (let d = 0.28; d < distance * Math.cos(pitch) + 0.3; d += 0.32) {
    check.set(position.x + dx * d, position.z + dz * d)
    const building = earth.obstacle(check)
    if (plane) {
      const roof = (earth.ground(check.x, check.y) ?? 0) + (building ? building.height + 3 : 0)
      if (roof > focus.y) tilt = Math.max(tilt, Math.min(1.36, Math.atan2(roof - focus.y + 1, d)))
      continue
    }
    if (!building) continue
    tilt = Math.max(
      tilt,
      Math.min(Math.acos(Math.max(0, d - 0.36) / distance), Math.atan2(building.height + 3, d)),
    )
    break
  }
  cameraTilt = Math.max(tilt, T.MathUtils.damp(cameraTilt, pitch, plane ? 5 : 12, dt))
  const boom = new T.Vector3(dx * Math.cos(cameraTilt), Math.sin(cameraTilt), dz * Math.cos(cameraTilt))
  camera.position.copy(focus).addScaledVector(boom, distance)
  camera.lookAt(focus)
  camera.rotateZ(-rides.bank * (plane ? 0.16 : 0.07))
  if (rides.pilot) rides.pilotView(camera)
  if (earth.clearSight?.(camera.position, focus, earth.hiddenTrees)) paint.syncTrees()
  earth.horizon.setVisibility(position, 2.6 / mist.density)
  // Keep the shadow map centred on the streets below during a climb.
  const extent = plane ? Math.min(245, 45 + rides.altitude * 1.45) : 32
  const shadow = sun.shadow.camera
  if (Math.abs(shadow.right - extent) > 1) {
    Object.assign(shadow, { left: -extent, right: extent, top: extent, bottom: -extent, far: extent * 4 })
    shadow.updateProjectionMatrix()
    sun.shadow.normalBias = extent * 0.00085
  }
  sun.target.position.copy(position)
  sun.target.position.y -= rides.altitude
  glow.emissiveIntensity = daylight(position, time, extent)
  navigate(earth, position, yaw, rides, time)
}

controls((x, y) => {
  if (!earth || loading) return
  if (!rides.canSpray) tell('Come down for a paint run first')
  else paint.click(x, y, camera)
})
let previous = 0
function frame(now: number) {
  const time = now / 1000
  const delta = Math.min(0.06, time - previous)
  previous = time
  if (!earth || document.querySelector('dialog[open]')) return
  const walking = rides.mode === 'Walk'
  const speed = loading || !walking ? 0 : walk(delta)
  if (!loading) {
    if (!walking) rides.update(delta, time)
    earth.stream(
      position,
      () => paint.bind(earth),
      () => tell('Check your connection to keep exploring'),
    )
  }
  fox.update(
    time,
    delta,
    speed,
    paint.animate(delta),
    settings.color,
    rides.mode,
    rides.motion.pace,
    rides.motion.turn,
  )
  earth.neighbours.update(earth, time)
  frameCamera(time, delta)
  renderer.render(scene, camera)
}
renderer.setAnimationLoop(frame)
const stored = read<{ place: Place; view: typeof view } | null>('location', null)
if (stored) void travel(stored.place, true, false, stored.view)
else void travel(home, true)
