import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { get } from './controls'
import { harbour, home, type Place } from './earth'
import { makeGlobe } from './globe'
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

const village: Place = { name: 'Village shops', area: 'Devonport, Auckland', lat: -36.83053, lon: 174.79769 }
const summit: Place = {
  name: 'Takarunga / Mount Victoria',
  area: 'Devonport, Auckland',
  lat: -36.826467,
  lon: 174.798923,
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
const favourites = read<Place[]>('favourites', [])
const bookmark = get('bookmark')
const same = (a: Place, b: Place) => Math.abs(a.lat - b.lat) < 0.00001 && Math.abs(a.lon - b.lon) < 0.00001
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
  const globe = makeGlobe(get<HTMLCanvasElement>('globe'), (p) =>
    select(p, true, p.name === 'Globe pin' ? 6 : 16),
  )
  function showGlobe(active: boolean) {
    get('globeTab').setAttribute('aria-pressed', String(active))
    get('mapTab').setAttribute('aria-pressed', String(!active))
    get('world').hidden = !active
    get('map').hidden = active
    if (active) globe([current(), ...favourites, home, station, ...recent])
    else {
      if (!map) setupStreets()
      map.invalidateSize()
      marker.setLatLng(coords(current()))
      if (!destination) map.setView(coords(current()), 16, { animate: false })
    }
  }
  function refreshStars() {
    const saved = favourites.some((p) => same(p, destination ?? current()))
    bookmark.setAttribute('aria-pressed', String(saved))
    bookmark.title = saved ? 'Remove saved place' : 'Save place'
    bookmark.setAttribute('aria-label', bookmark.title)
    get('favourites').replaceChildren()
    for (const p of favourites) {
      const button = document.createElement('button')
      button.textContent = '★ ' + (p.name.endsWith(' pin') ? p.area : p.name)
      button.title = p.area
      button.onclick = () => select(p)
      get('favourites').append(button)
    }
  }
  bookmark.onclick = () => {
    const place = destination ?? current()
    const index = favourites.findIndex((p) => same(p, place))
    if (index < 0) favourites.unshift(place)
    else favourites.splice(index, 1)
    save('favourites', favourites)
    refreshStars()
    if (!get('world').hidden) showGlobe(true)
  }
  get('globeTab').onclick = () => showGlobe(true)
  get('mapTab').onclick = () => showGlobe(false)
  function show() {
    input.value = ''
    results.replaceChildren()
    destination = undefined
    go.disabled = true
    chosen.textContent = current().name + ' · You are here'
    pin?.remove()
    atlas.showModal()
    showGlobe(true)
    refreshStars()
    get('places').replaceChildren()
    for (const place of recent) {
      const button = document.createElement('button')
      button.textContent = place.name
      button.title = place.area
      button.onclick = () => select(place)
      get('places').append(button)
    }
    if (matchMedia('(pointer:fine)').matches) input.focus({ preventScroll: true })
    else get('globeTab').focus()
  }
  function setupStreets() {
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
  function select(place: Place, pan = true, zoom = 16) {
    if (Math.abs(place.lat) > 85 || Math.abs(place.lon) > 180) return
    request?.abort()
    destination = place
    showGlobe(false)
    refreshStars()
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
    if (pan) map.setView(coords(place), zoom, { animate: false })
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
    const pair = q.split(',').map((n) => n.trim())
    if (pair.length === 2 && pair.every((n) => n !== '' && Number.isFinite(Number(n)))) {
      const [lat, lon] = pair.map(Number)
      if (Math.abs(lat) <= 85 && Math.abs(lon) <= 180) select({ lat, lon, name: 'Map pin', area: q })
      else results.textContent = 'Use latitude between −85 and 85 and longitude between −180 and 180.'
      return
    }
    const match = [home, ...favourites, ...recent].find((p) => p.name.toLowerCase() === q.toLowerCase())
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
  get('harbour').onclick = () => select(harbour)
  get('railTrip').onclick = () => select(station)
  get('home').onclick = () => select(home)
  get('village').onclick = () => select(village)
  get('summit').onclick = () => select(summit)
  go.onclick = () => {
    if (!destination) return
    const exact =
      destination === home ||
      destination === harbour ||
      destination === summit ||
      destination === station ||
      recent.includes(destination) ||
      favourites.includes(destination)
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
    void travel(destination, exact, destination === station)
  }
  get('place').onclick = get('mapButton').onclick = show
  show()
}
