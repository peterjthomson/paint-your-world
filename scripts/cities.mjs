// Run with Node to refresh the offline map index. Natural Earth, public domain.
// https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-populated-places/
import { writeFile } from 'node:fs/promises'
const source =
  'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_10m_populated_places_simple.geojson'
const response = await fetch(source)
if (!response.ok) throw Error('Natural Earth download failed')
const { features } = await response.json()
const rows = features
  .sort((a, b) => b.properties.pop_max - a.properties.pop_max)
  .map(
    ({
      properties: place,
      geometry: {
        coordinates: [lon, lat],
      },
    }) => [place.name, place.adm0name, lat.toFixed(5), lon.toFixed(5)].join('\t'),
  )
await writeFile(new URL('../src/cities.tsv', import.meta.url), rows.join('\n') + '\n')
