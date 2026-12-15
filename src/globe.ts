import { geoDistance, geoGraticule10, geoOrthographic, geoPath } from 'd3-geo'
import { feature } from 'topojson-client'
import type { Topology, GeometryCollection } from 'topojson-specification'
import atlas from 'world-atlas/land-110m.json'
import { dice } from './art'
import type { Place } from './earth'

const topology = atlas as unknown as Topology<{ land: GeometryCollection }>
const land = feature(topology, topology.objects.land)
const graticule = geoGraticule10()
const sphere = { type: 'Sphere' } as const
const clamp = (lat: number) => Math.max(-85, Math.min(85, lat))
export function makeGlobe(canvas: HTMLCanvasElement, pick: (place: Place) => void) {
  const c = canvas.getContext('2d')!
  const projection = geoOrthographic().precision(0.3)
  const path = geoPath(projection, c)
  let centre: [number, number] = [0, 0]
  let stops: Place[] = []
  let markers: { x: number; y: number; p: Place }[] = []
  let radius = 1
  let drag: { x: number; y: number; lon: number; lat: number; moved: boolean } | undefined
  function draw() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h) return
    canvas.width = w * 2
    canvas.height = h * 2
    c.scale(2, 2)
    const x = w / 2,
      y = h / 2
    radius = Math.min(w, h) * 0.452
    projection.scale(radius).translate([x, y]).rotate([-centre[0], -centre[1]])
    const random = dice(153)
    const sky = c.createLinearGradient(0, 0, w, h)
    sky.addColorStop(0, '#133c54')
    sky.addColorStop(1, '#182039')
    c.fillStyle = sky
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#e6fbffb0'
    for (let i = 0; i < 210; i++) {
      const size = random() * 1.55
      c.fillRect(random() * w, random() * h, size, size)
    }
    const ocean = c.createLinearGradient(x - radius, y - radius, x + radius, y + radius)
    ocean.addColorStop(0, '#72ddf2')
    ocean.addColorStop(0.7, '#208dbd')
    ocean.addColorStop(1, '#14588a')
    c.fillStyle = ocean
    c.shadowColor = '#69cfe7'
    c.shadowBlur = 38
    c.beginPath()
    path(sphere)
    c.fill()
    c.shadowBlur = 0
    c.fillStyle = '#9ecf74'
    c.strokeStyle = '#d0ebac'
    c.lineWidth = 1
    c.beginPath()
    path(land)
    c.fill()
    c.stroke()
    c.lineWidth = 0.45
    c.strokeStyle = '#ffffff62'
    c.beginPath()
    path(graticule)
    c.stroke()
    const shade = c.createRadialGradient(x - radius * 0.32, y - radius * 0.32, radius * 0.1, x, y, radius)
    shade.addColorStop(0, '#fffad32b')
    shade.addColorStop(0.58, '#183e6a00')
    shade.addColorStop(0.97, '#12397377')
    shade.addColorStop(1, '#9dedff88')
    c.fillStyle = shade
    c.strokeStyle = '#87e8ff'
    c.lineWidth = 1
    c.beginPath()
    path(sphere)
    c.fill()
    c.stroke()
    markers = []
    stops.forEach((p, i) => {
      if (geoDistance(centre, [p.lon, p.lat]) > Math.PI / 2) return
      const [x, y] = projection([p.lon, p.lat])!
      if (markers.some((m) => Math.hypot(m.x - x, m.y - y) < 10)) return
      markers.push({ x, y, p })
      c.fillStyle = i === 0 ? '#ff6942' : '#ffcd44'
      c.strokeStyle = '#fff'
      c.lineWidth = 2.5
      c.beginPath()
      c.arc(x, y, i === 0 ? 6 : 4, 0, Math.PI * 2)
      c.fill()
      c.stroke()
      if (i === 0) {
        c.font = '1000 12px Nunito'
        c.lineWidth = 4
        c.strokeStyle = '#133854'
        c.fillStyle = 'white'
        c.textAlign = 'center'
        c.lineJoin = 'round'
        c.strokeText('You', x, y - 12)
        c.fillText('You', x, y - 12)
      }
    })
  }
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    drag = { x: e.clientX, y: e.clientY, lon: centre[0], lat: centre[1], moved: false }
  }
  canvas.onpointermove = (e) => {
    if (!drag || !canvas.hasPointerCapture(e.pointerId)) return
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y
    if (Math.hypot(dx, dy) < 4 && !drag.moved) return
    drag.moved = true
    centre = [
      ((((drag.lon - (dx * 75) / radius + 180) % 360) + 360) % 360) - 180,
      clamp(drag.lat + (dy * 75) / radius),
    ]
    draw()
  }
  canvas.onpointerup = (e) => {
    if (!drag || drag.moved) return
    const { left, top, width, height } = canvas.getBoundingClientRect()
    const x = e.clientX - left,
      y = e.clientY - top
    const pin = markers.find((m) => Math.hypot(m.x - x, m.y - y) < 11)
    if (pin) {
      pick(pin.p)
      return
    }
    if (Math.hypot(x - width / 2, y - height / 2) > radius) return
    const [lon, lat] = projection.invert!([x, y])!
    pick({ name: 'Globe pin', area: clamp(lat).toFixed(3) + ', ' + lon.toFixed(3), lon, lat: clamp(lat) })
  }
  canvas.onlostpointercapture = () => (drag = undefined)
  new ResizeObserver(draw).observe(canvas)
  return (locations: Place[]) => {
    stops = locations
    centre = [stops[0].lon, stops[0].lat]
    draw()
  }
}
