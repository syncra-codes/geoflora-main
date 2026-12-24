// A flat projection for drawing Luzon: degrees of longitude shortened to match latitude at its middle.
const ringsOf = geometry => (geometry.type === 'Polygon' ? geometry.coordinates : geometry.coordinates.flat())

export function frame({ features }, width = 600) {
  let west = Infinity
  let east = -Infinity
  let south = Infinity
  let north = -Infinity
  for (const feature of features) {
    for (const ring of ringsOf(feature.geometry)) {
      for (const [lng, lat] of ring) {
        west = Math.min(west, lng)
        east = Math.max(east, lng)
        south = Math.min(south, lat)
        north = Math.max(north, lat)
      }
    }
  }
  const stretch = Math.cos((south + north) / 2 * Math.PI / 180)
  const scale = width / ((east - west) * stretch)
  const project = ([lng, lat]) => [(lng - west) * stretch * scale, (north - lat) * scale]
  const unproject = ([x, y]) => [x / (stretch * scale) + west, north - y / scale]
  const line = ring => `M${ring.map(point => project(point).map(value => value.toFixed(1)).join(' ')).join('L')}Z`

  return {
    width,
    height: (north - south) * scale,
    project,
    unproject,
    paths: features.map(feature => ({
      code: feature.properties.code,
      name: feature.properties.name,
      d: ringsOf(feature.geometry).map(line).join(''),
    })),
  }
}
