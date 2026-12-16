import * as T from 'three'
import { get } from './controls'
import type { Earth } from './earth'
import type { Rides } from './rides'

const radar = get<HTMLCanvasElement>('radar').getContext('2d')!
const compass = get<HTMLCanvasElement>('compass').getContext('2d')!
const readout = get('readout')
const bearings = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
let last = 0
const previous = new T.Vector3()
export function navigate(world: Earth, p: T.Vector3, yaw: number, rides: Rides, time: number) {
  const degrees = T.MathUtils.radToDeg(-yaw)
  if (time - last < 0.05) return
  compass.setTransform(2, 0, 0, 2, 0, 0)
  compass.clearRect(0, 0, 260, 45)
  compass.textAlign = 'center'
  compass.shadowColor = '#122f46'
  compass.shadowBlur = 5
  compass.font = '900 13px Nunito'
  for (let i = Math.ceil((degrees - 65) / 5); i * 5 < degrees + 65; i++) {
    const x = 130 + (i * 5 - degrees) * 2
    const label = i % 9 === 0 ? bearings[T.MathUtils.euclideanModulo(i / 9, 8)] : undefined
    compass.globalAlpha = Math.min(1, x / 40, (260 - x) / 40)
    compass.fillStyle = label === 'N' ? '#ffe394' : '#fff'
    if (label) compass.fillText(label, x, 14)
    compass.fillRect(x - 0.7, 19, label ? 2 : 1.25, label ? 9 : 4)
  }
  compass.globalAlpha = 1
  compass.fillStyle = '#ffe081'
  compass.beginPath()
  compass.moveTo(130, 27)
  compass.lineTo(136, 35)
  compass.lineTo(124, 35)
  compass.fill()
  if (time - last < 0.1) return
  last = time
  const radius =
    rides.mode === 'Plane' ? Math.max(170, rides.altitude * 4.5) : rides.mode === 'Walk' ? 83 : 127
  const scale = 128 / radius
  radar.setTransform(1, 0, 0, 1, 0, 0)
  radar.fillStyle = '#a1c282'
  radar.fillRect(0, 0, 256, 256)
  radar.translate(128, 128)
  radar.save()
  radar.scale(scale, scale)
  radar.translate(-p.x, -p.z)
  world.horizon.drawMap(radar)
  if (radius < 250) {
    radar.lineCap = 'round'
    for (const road of world.streets) {
      radar.beginPath()
      radar.moveTo(road.a.x, road.a.y)
      radar.lineTo(road.b.x, road.b.y)
      radar.lineWidth = road.width
      radar.strokeStyle = road.path ? '#f6edd9aa' : '#fff8e9'
      radar.stroke()
    }
  }
  radar.restore()
  radar.fillStyle = '#1d3c4b'
  radar.beginPath()
  radar.arc(0, -104, 20, 0, Math.PI * 2)
  radar.fill()
  radar.textAlign = 'center'
  radar.font = '1000 25px Nunito'
  radar.fillStyle = '#fff'
  radar.fillText('N', 0, -95)
  radar.rotate(-yaw)
  radar.beginPath()
  radar.moveTo(0, -33)
  radar.lineTo(21, 22)
  radar.lineTo(0, 14)
  radar.lineTo(-21, 22)
  radar.closePath()
  radar.fillStyle = '#e34f33'
  radar.lineJoin = 'round'
  radar.lineWidth = 6
  radar.strokeStyle = 'white'
  radar.shadowColor = '#3c435c'
  radar.shadowBlur = 8
  radar.stroke()
  radar.fill()
  radar.shadowBlur = 0
  readout.hidden = rides.mode === 'Walk' && !rides.transfer.dropping
  const moved = Math.hypot(p.x - previous.x, p.z - previous.z)
  if (!readout.hidden)
    readout.textContent =
      Math.round(rides.velocity * 3.6) +
      ' km/h' +
      (rides.mode === 'Submarine' && !rides.transfer.dropping
        ? '  ·  ' + Math.round(rides.depth) + ' m deep'
        : rides.mode === 'Plane' || rides.transfer.dropping
          ? '  ·  ' + Math.round(rides.altitude) + ' m'
          : '')
  if (rides.mode !== 'Walk' || (moved > 0.08 && moved < 30)) get('tips').classList.add('learned')
  previous.copy(p)
}
