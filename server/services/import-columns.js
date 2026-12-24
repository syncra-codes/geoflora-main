// What each accepted kind of file calls its columns. Only the columns named here are read, so an
// observer's name or address in any other column is never kept.
const SOURCE_TYPES = ['GBIF', 'iNaturalist']

const template = {
  label: 'Excel bulk import',
  required: ['plant', 'latitude', 'longitude'],
  read(cell) {
    const type = cell('source type')
    const plantName = cell('plant')
    return {
      plantName,
      names: [plantName],
      provinceName: cell('province'),
      municipality: cell('municipality'),
      barangay: cell('barangay'),
      latitude: cell('latitude'),
      longitude: cell('longitude'),
      sourceType: SOURCE_TYPES.find(known => known.toLowerCase() === type.toLowerCase()) ?? 'Excel',
      sourceLabel: cell('source') || type,
      year: cell('year'),
      confidence: cell('confidence'),
    }
  },
}

const gbif = {
  label: 'GBIF export',
  required: ['decimallatitude', 'decimallongitude', 'scientificname'],
  // The province column of an export may hold a region or another spelling.
  looseProvince: true,
  read(cell) {
    const key = cell('datasetkey')
    const title = cell('datasetname')
    const names = [cell('species'), cell('scientificname')].filter(Boolean)
    return {
      plantName: names[0] ?? '',
      names,
      provinceName: cell('stateprovince'),
      municipality: cell('municipality'),
      namedPlace: cell('locality'),
      latitude: cell('decimallatitude'),
      longitude: cell('decimallongitude'),
      // GBIF says here when a holder or observer blurred the point.
      hidden: /coordinat/i.test(`${cell('informationwithheld')} ${cell('datageneralizations')}`),
      sourceType: 'GBIF',
      sourceLabel: title || 'GBIF',
      year: cell('year'),
      datasetKey: key,
      datasetTitle: title,
      datasetUrl: key && `https://www.gbif.org/dataset/${encodeURIComponent(key)}`,
      license: cell('license'),
      uncertainty: cell('coordinateuncertaintyinmeters'),
    }
  },
}

const inaturalist = {
  label: 'iNaturalist export',
  required: ['scientific_name', 'latitude', 'longitude'],
  looseProvince: true,
  read(cell) {
    const id = cell('id')
    const name = cell('scientific_name')
    const hidden = cell('coordinates_obscured').toLowerCase() === 'true'
      || [cell('geoprivacy'), cell('taxon_geoprivacy')].some(value => /^(obscured|private)$/i.test(value))
    return {
      plantName: name,
      names: [name],
      provinceName: cell('place_state_name'),
      namedPlace: cell('place_guess'),
      latitude: cell('latitude'),
      longitude: cell('longitude'),
      hidden,
      sourceType: 'iNaturalist',
      sourceLabel: 'iNaturalist',
      year: cell('observed_on').replace(/^(\d{4})-.*$/, '$1'),
      datasetTitle: 'iNaturalist',
      // The observation page credits whoever made it, without their name being copied here.
      datasetUrl: /^\d+$/.test(id) ? `https://www.inaturalist.org/observations/${id}` : '',
      license: cell('license'),
      uncertainty: cell('positional_accuracy'),
    }
  },
}

const PROFILES = [gbif, inaturalist, template]

// The kind of file these headings belong to, with a reader for its rows. Nothing if none fits.
export function columnsFor(header) {
  const at = new Map(header.map((name, index) => [name.toLowerCase(), index]))
  const profile = PROFILES.find(({ required }) => required.every(name => at.has(name)))
  // Cut short, so that thousands of long cells still fit in one batch.
  return profile && {
    ...profile,
    read: cells => profile.read(name => (cells[at.get(name)] ?? '').slice(0, 300)),
  }
}
