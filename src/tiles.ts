import { ElevationSource, VectorTiles, decodeTerrarium, type TileRequest } from 'three-map-terrain'

// The starter area includes the harbour, the city skyline and the adjoining suburbs.
const bundled = new Set([
  '12-4036-2498',
  '12-4036-2499',
  '12-4036-2500',
  '12-4037-2498',
  '12-4037-2499',
  '12-4037-2500',
  '14-16146-9996',
  '14-16146-9997',
  '14-16147-9996',
  '14-16145-9998',
  '14-16146-9998',
  '14-16147-9998',
])
function path(z: number, x: number, y: number) {
  const id = [z, x, y].join('-')
  if (id === '14-16147-9997') return '/data/devonport'
  if (bundled.has(id)) return '/data/harbour/' + id
}
const local = new VectorTiles({ url: (z, x, y) => path(z, x, y) + '.pbf' })
const online = new VectorTiles({ api: 'openfreemap' })
const heights = new ElevationSource({
  url: (z, x, y) => {
    const file = path(z, x, y)
    return file ? file + '.png' : `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`
  },
})

// Share in-flight downloads between the horizon, terrain segments and collision data.
// One cancelled consumer must not cancel a neighbouring segment's data.
function cache<T>(load: (tile: TileRequest) => Promise<T>) {
  const entries = new Map<string, Promise<T>>()
  return (z: number, x: number, y: number) => {
    const key = [z, x, y].join('/')
    const hit = entries.get(key)
    if (hit) {
      entries.delete(key)
      entries.set(key, hit)
      return hit
    }
    if (entries.size >= 16) entries.delete(entries.keys().next().value!)
    const request = load({ x, y, z, signal: AbortSignal.timeout(15000) }).catch((error) => {
      if (entries.get(key) === request) entries.delete(key)
      throw error
    })
    entries.set(key, request)
    return request
  }
}

export const vector = cache((tile) => (path(tile.z, tile.x, tile.y) ? local : online).load(tile))
export const elevation = cache((tile) => heights.load(tile))
export const relief = 0.88
export const altitude = (r: number, g: number, b: number) => decodeTerrarium(r, g, b) * relief
