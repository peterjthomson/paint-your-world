import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { get } from './controls'
import { home, type Place } from './earth'
import { read, save } from './storage'

type Result = {
  geometry: { coordinates: [number, number] }
  properties: {
    name?: string
    city?: string
    street?: string
    housenumber?: string
    state?: string
    country?: string
  }
}

const station: Place = {
  lat: -41.27682,
  lon: 174.78198,
  name: 'Wellington Railway Station',
  area: 'Wellington, New Zealand',
}
const geocoder = import.meta.env.VITE_PHOTON_URL || 'https://photon.komoot.io/api/'
const tiles = import.meta.env.VITE_MAP_TILES || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
const atlas = get<HTMLDialogElement>('atlas')
const input = get<HTMLInputElement>('search-place')
const form = get<HTMLFormElement>('search')
const results = get('results')
const go = get('go')
const chosen = get('destination').querySelector('span')!
const recent = read<Place[]>('recent', [])
const icon = L.icon({ iconUrl: '/fox.svg', iconSize: [44, 44], iconAnchor: [22, 22], className: 'fox-pin' })
const coords = ({ lat, lon }: Place): L.LatLngTuple => [lat, lon]

export function setupMap(
  current: () => Place,
  travel: (p: Place, saved?: boolean, rail?: boolean) => Promise<void>,
) {
  let map: L.Map
  let marker: L.Marker
  let destination: Place | undefined
  let pin: L.CircleMarker | undefined
  let request: AbortController | undefined
  function show() {
    input.value = ''
    results.replaceChildren()
    destination = undefined
    go.disabled = true
    chosen.textContent = 'Pick a place on the map'
    pin?.remove()
    atlas.showModal()
    if (!map) {
      map = L.map('map', {
        zoomControl: true,
        attributionControl: true,
        minZoom: 2,
        maxZoom: 19,
        maxBounds: [
          [-85, -180],
          [85, 180],
        ],
      })
      L.tileLayer(tiles, {
        attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
        maxZoom: 19,
      }).addTo(map)
      marker = L.marker(coords(current()), { icon, alt: 'You are here' }).addTo(map)
      map.on('click', ({ latlng }) => {
        select(
          {
            lat: latlng.lat,
            lon: latlng.lng,
            name: 'Map pin',
            area: latlng.lat.toFixed(4) + ', ' + latlng.lng.toFixed(4),
          },
          false,
        )
      })
    }
    map.invalidateSize()
    marker.setLatLng(coords(current()))
    map.setView(coords(current()), 16, { animate: false })
    get('places').replaceChildren()
    for (const place of recent) {
      const button = document.createElement('button')
      button.textContent = place.name
      button.title = place.area
      button.onclick = () => select(place)
      get('places').append(button)
    }
    input.focus({ preventScroll: true })
  }
  function select(place: Place, pan = true) {
    if (Math.abs(place.lat) > 85 || Math.abs(place.lon) > 180) return
    destination = place
    chosen.textContent = place === station ? 'Ride the train in Wellington' : place.name + ' · ' + place.area
    go.disabled = false
    results.replaceChildren()
    pin?.remove()
    pin = L.circleMarker(coords(place), {
      radius: 10,
      color: 'white',
      weight: 4,
      fillColor: '#ef5854',
      fillOpacity: 1,
    }).addTo(map)
    if (pan) map.setView(coords(place), 16, { animate: false })
  }
  function result(place: Place) {
    const b = document.createElement('button')
    const sub = document.createElement('small')
    sub.textContent = place.area
    b.textContent = place.name
    b.append(sub)
    b.onclick = () => select(place)
    results.append(b)
  }
  form.onsubmit = async (e) => {
    e.preventDefault()
    const q = input.value.trim()
    request?.abort()
    results.replaceChildren()
    if (!q) return
    const match = [home, ...recent].find((p) => p.name.toLowerCase() === q.toLowerCase())
    if (match) result(match)
    if (match === home) return
    const requestNow = new AbortController()
    request = requestNow
    const status = document.createElement('div')
    status.textContent = 'Searching…'
    results.append(status)
    try {
      const url = new URL(geocoder, location.href)
      url.search = new URLSearchParams({ q, limit: '5', lang: 'en' }).toString()
      const response = await fetch(url, {
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(10500)]),
      })
      if (!response.ok) throw Error()
      const data: { features: Result[] } = await response.json()
      if (requestNow.signal.aborted) return
      status.remove()
      for (const { geometry, properties: p } of data.features) {
        const [lon, lat] = geometry.coordinates
        if (Math.abs(lat) > 85 || Math.abs(lon) > 180) continue
        const name = p.name || [p.housenumber, p.street].filter(Boolean).join(' ') || q
        const area = [...new Set([p.city, p.state, p.country])]
          .filter((text) => text && text !== name)
          .join(', ')
        result({ lat, lon, name, area: area || 'Earth' })
      }
      if (!results.childElementCount) results.textContent = 'No luck. Try a nearby town or tap the map.'
    } catch {
      if (!requestNow.signal.aborted)
        status.textContent = 'Search is unavailable. Pick a spot on the map instead.'
    }
  }
  input.oninput = () => {
    request?.abort()
    results.replaceChildren()
  }
  atlas.onclose = () => request?.abort()
  get('here').onclick = () => {
    select(current())
    pin?.remove()
  }
  get('railTrip').onclick = () => select(station)
  get('home').onclick = () => select(home)
  go.onclick = () => {
    if (!destination) return
    const previous = current()
    recent.unshift(previous)
    const unique = recent
      .filter(
        (p, i) =>
          p.name !== home.name && recent.findIndex((q) => q.name === p.name && q.area === p.area) === i,
      )
      .slice(0, 4)
    recent.splice(0, recent.length, ...unique)
    save('recent', recent)
    atlas.close()
    void travel(
      destination,
      destination === home || destination === station || recent.includes(destination),
      destination === station,
    )
  }
  get('place').onclick = get('mapButton').onclick = show
  show()
}
