import {
  ElevationSource,
  VectorTileData,
  VectorTiles,
  decodeTerrarium,
  gunzip,
  type TileRequest,
} from 'three-map-terrain'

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
const online = new VectorTiles({ api: 'openfreemap' })
const heights = new ElevationSource({ api: 'aws' })

// The library omits credentials for public tile servers. Bundled files
// belong to the game itself and can be behind the site's sign-in.
async function localFile(url: string, signal: AbortSignal) {
  const response = await fetch(url, { signal, mode: 'same-origin', credentials: 'same-origin' })
  if (!response.ok) throw new Error(`Failed to load ${url} (${response.status})`)
  return response
}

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

export const vector = cache(async (tile) => {
  const file = path(tile.z, tile.x, tile.y)
  if (!file) return online.load(tile)
  const response = await localFile(file + '.pbf', tile.signal)
  return new VectorTileData(await gunzip(await response.arrayBuffer()))
})

export const elevation = cache(async (tile) => {
  const file = path(tile.z, tile.x, tile.y)
  if (!file) return heights.load(tile)
  const response = await localFile(file + '.png', tile.signal)
  // Each RGB triplet encodes a height. Colour correction changes the terrain.
  const bitmap = await createImageBitmap(await response.blob(), {
    colorSpaceConversion: 'none',
    premultiplyAlpha: 'none',
  })
  try {
    const canvas = document.createElement('canvas')
    canvas.width = bitmap.width
    canvas.height = bitmap.height
    const context = canvas.getContext('2d')!
    context.drawImage(bitmap, 0, 0)
    return context.getImageData(0, 0, bitmap.width, bitmap.height)
  } finally {
    bitmap.close()
  }
})
export const relief = 0.88
export const altitude = (r: number, g: number, b: number) => decodeTerrarium(r, g, b) * relief
