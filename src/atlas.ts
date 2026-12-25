import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { get } from './controls'
import { harbour, home, type Place } from './earth'
import { makeGlobe } from './globe'
import { read, save } from './storage'
import { findPlaces, suggestions, validPoint } from './search'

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

export function setupMap(current: () => Place, travel: (p: Place) => Promise<void>) {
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
  function focusSearch() {
    // Keep the on-screen keyboard closed until a touch player taps the field.
    if (matchMedia('(pointer:fine)').matches) input.focus({ preventScroll: true })
  }
  get('globeTab').onclick = () => {
    showGlobe(true)
    focusSearch()
  }
  get('mapTab').onclick = () => {
    showGlobe(false)
    focusSearch()
  }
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
    get('globeTab').focus()
    focusSearch()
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
    if (!validPoint(place.lat, place.lon)) return
    request?.abort()
    destination = place
    showGlobe(false)
    refreshStars()
    chosen.textContent = place.name + ' · ' + place.area
    input.blur()
    // The destination row owns the selection. Leave the field ready for
    // another query, even after tapping a pin or switching back to the globe.
    input.value = ''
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
  function clearSelection() {
    request?.abort()
    results.replaceChildren()
    if (!destination) return
    destination = undefined
    go.disabled = true
    pin?.remove()
    chosen.textContent = 'Pick a place on the map'
    refreshStars()
  }
  function local(q: string) {
    return suggestions(q, [...favourites, home, harbour, summit, village, station, ...recent])
  }
  function showMatches(places: Place[]) {
    const shown: Place[] = []
    const focused = results.contains(document.activeElement) ? document.activeElement?.textContent : null
    results.replaceChildren()
    for (const p of places) {
      if (shown.some((other) => same(p, other) || (p.name === other.name && p.area === other.area))) continue
      shown.push(p)
      result(p)
      if (shown.length === 6) break
    }
    // An online response can arrive while the player is navigating local hits.
    if (focused) {
      const hit = Array.from(results.querySelectorAll('button')).find((b) => b.textContent === focused)
      ;(hit ?? input).focus()
    }
  }
  function message(text: string) {
    const status = document.createElement('div')
    status.textContent = text
    results.append(status)
    return status
  }
  input.oninput = () => {
    clearSelection()
    const q = input.value.trim()
    if (q.length < 2) return
    showMatches(local(q))
    if (!results.childElementCount) message('Press Search to look up an address or place.')
  }
  // Use native buttons so Enter and Space activate the same pin as a tap.
  get('placeSearch').onkeydown = (e) => {
    if (e.isComposing || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return
    const hits = Array.from(results.querySelectorAll('button'))
    if (!hits.length) return
    e.preventDefault()
    const index = hits.findIndex((b) => b === e.target)
    const next = e.key === 'ArrowDown' ? index + 1 : index < 0 ? hits.length - 1 : index - 1
    ;(hits[next] ?? input).focus()
  }
  form.onsubmit = async (e) => {
    e.preventDefault()
    clearSelection()
    const q = input.value.trim()
    if (!q) return
    const pair = q.split(',').map((n) => n.trim())
    if (pair.length === 2 && pair.every((n) => n !== '' && Number.isFinite(Number(n)))) {
      const [lat, lon] = pair.map(Number)
      if (validPoint(lat, lon)) select({ lat, lon, name: 'Map pin', area: q })
      else message('Use latitude between −85 and 85 and longitude between −180 and 180.')
      return
    }
    if (matchMedia('(pointer:coarse)').matches) input.blur()
    else focusSearch()
    const matches = local(q)
    showMatches(matches)
    const pending = new AbortController()
    request = pending
    const status = message('Searching…')
    // A separate timeout keeps search usable on older mobile browsers.
    const timeout = window.setTimeout(() => {
      if (!pending.signal.aborted) {
        pending.abort()
        unavailable()
      }
    }, 6500)
    function unavailable() {
      if (matches.length) status.remove()
      else status.textContent = 'Online search is unavailable. Try a city, coordinates or the map.'
    }
    try {
      const online = await findPlaces(q, pending.signal)
      if (pending.signal.aborted) return
      const exact = matches.filter((p) => p.name.toLowerCase() === q.toLowerCase())
      showMatches([...exact, ...online, ...matches])
      if (!results.childElementCount) message('No matches. Try a nearby town or tap the map.')
    } catch {
      if (!pending.signal.aborted) unavailable()
    } finally {
      clearTimeout(timeout)
    }
  }
  atlas.onclose = () => {
    if (!atlas.open) request?.abort()
  }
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
    void travel(destination)
  }
  get('place').onclick = get('minimap').onclick = show
  show()
}
