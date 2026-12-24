// Writes the province outlines the screens draw, from the server's boundary file, rounded to
// about 100 m. Run again if that file changes: node client/scripts/build-luzon-outlines.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const source = new URL('../../server/data/luzon-provinces.geojson', import.meta.url)
const target = new URL('../src/assets/geo/luzon-provinces.json', import.meta.url)

const round = value => (Array.isArray(value) ? value.map(round) : Math.round(value * 1000) / 1000)
const { features } = JSON.parse(readFileSync(source, 'utf8'))

mkdirSync(new URL('./', target), { recursive: true })
writeFileSync(target, JSON.stringify({
  features: features.map(({ properties, geometry }) => ({
    properties: { code: properties.code, name: properties.name },
    geometry: { type: geometry.type, coordinates: round(geometry.coordinates) },
  })),
}))
