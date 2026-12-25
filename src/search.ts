import cities from './cities.tsv?raw'
import type { Place } from './earth'

export function validPoint(lat: number, lon: number) {
  return Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 85 && Math.abs(lon) <= 180
}

const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[,\s]+/g, ' ')
    .trim()
function index(place: Place) {
  const name = fold(place.name),
    area = fold(place.area)
  return { place, name, area, full: name + ' ' + area }
}

// The atlas is lazy-loaded. Build the index once when it opens. Rows are
// population ordered so a short prefix finds familiar cities first.
const towns = cities
  .trim()
  .split('\n')
  .map((line) => {
    const [name, area, lat, lon] = line.split('\t')
    return index({ name, area, lat: Number(lat), lon: Number(lon) })
  })
const landmarks: Place[] = [
  { name: 'Mount Everest', area: 'Nepal, China', lat: 27.9881, lon: 86.925 },
  { name: 'Eiffel Tower', area: 'Paris, France', lat: 48.85837, lon: 2.29448 },
  { name: 'Statue of Liberty', area: 'New York, USA', lat: 40.68925, lon: -74.0445 },
  { name: 'Big Ben', area: 'London, United Kingdom', lat: 51.50073, lon: -0.12462 },
  { name: 'Sky Tower', area: 'Auckland, New Zealand', lat: -36.84846, lon: 174.76218 },
  { name: 'Queenstown', area: 'Otago, New Zealand', lat: -45.0312, lon: 168.6626 },
]

export function suggestions(query: string, stops: Place[]) {
  const q = fold(query)
  if (q.length < 2) return []
  const ranked: Place[][] = [[], [], [], []]
  function match({ place, name, area, full }: ReturnType<typeof index>) {
    const rank =
      name === q
        ? 0
        : name.startsWith(q)
          ? 1
          : name.includes(q) || full.startsWith(q)
            ? 2
            : area.startsWith(q)
              ? 3
              : -1
    if (rank < 0 || ranked[rank].length >= 6 || !validPoint(place.lat, place.lon)) return
    ranked[rank].push(place)
  }
  for (const place of [...stops, ...landmarks]) match(index(place))
  for (const entry of towns) match(entry)
  return ranked.flat()
}

type Feature = { geometry?: { coordinates?: number[] }; properties?: Record<string, unknown> }

// Accept a partial response without letting a bad feature spoil the rest.
export async function findPlaces(query: string, signal: AbortSignal) {
  const url = new URL(import.meta.env.VITE_PHOTON_URL || 'https://photon.komoot.io/api/', location.href)
  url.searchParams.set('q', query)
  url.searchParams.set('limit', '6')
  url.searchParams.set('lang', 'en')
  const response = await fetch(url, { signal })
  if (!response.ok) throw Error('Search unavailable')
  const data = await response.json()
  if (!Array.isArray(data?.features)) throw Error('Invalid search response')
  const matches: Place[] = []
  for (const feature of data.features as Feature[]) {
    const point = feature?.geometry?.coordinates
    const p = feature?.properties
    if (!p || !Array.isArray(point)) continue
    const [lon, lat] = point
    if (!validPoint(lat, lon)) continue
    const address = [p.housenumber, p.street].filter(Boolean).join(' ')
    const name = address && p.housenumber ? address : String(p.name || address || query)
    const area = [...new Set([p.city, p.state, p.country])].filter((s) => s && s !== name).join(', ')
    matches.push({ lat, lon, name, area: area || 'Earth' })
  }
  return matches
}
