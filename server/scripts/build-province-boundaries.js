// Cuts the Luzon provinces out of Natural Earth's admin-1 file. Run only when the boundaries change:
//   node scripts/build-province-boundaries.js <path to ne_10m_admin_1_states_provinces.geojson>
// Source (public domain), version 5.1.2: https://github.com/nvkelso/natural-earth-vector
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const [sourcePath] = process.argv.slice(2)
if (!sourcePath) throw new Error('Pass the path to the Natural Earth admin-1 GeoJSON file.')

const read = path => JSON.parse(readFileSync(path, 'utf8'))
// The public map already lists the provinces, so codes and names come from it.
const map = read(new URL('../../public-site/public/luzon-province-records.json', import.meta.url))
const source = read(sourcePath)

// MongoDB refuses a ring that repeats a point.
const clean = ring => ring.filter((point, i) => i === 0 || point[0] !== ring[i - 1][0] || point[1] !== ring[i - 1][1])

const features = map.provinces.map(({ id, name }) => {
  const parts = source.features.filter(({ properties }) => properties.adm0_a3 === 'PHL' && properties.iso_3166_2 === id)
  if (!parts.length) throw new Error(`Natural Earth has no shape for ${id} ${name}.`)
  const polygons = parts.flatMap(({ geometry }) => (geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates))
  const aliases = [...new Set(parts.map(part => part.properties.name))].filter(alias => alias && alias !== name)
  return {
    type: 'Feature',
    properties: { code: id, name, islandGroup: 'Luzon', aliases },
    geometry: { type: 'MultiPolygon', coordinates: polygons.map(polygon => polygon.map(clean)) },
  }
})

const target = new URL('../data/', import.meta.url)
mkdirSync(target, { recursive: true })
writeFileSync(new URL('luzon-provinces.geojson', target), `${JSON.stringify({ type: 'FeatureCollection', features })}\n`)
console.log(`Wrote ${features.length} provinces.`)
