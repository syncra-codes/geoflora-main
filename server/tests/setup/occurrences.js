// Stand-ins for GBIF and iNaturalist, answering in their shapes. No test calls the real services.
const json = body => new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } })

// data: { match, rows, datasets } for GBIF and { taxa, rows } for iNaturalist, keyed by name or id.
export function fakeServices({ gbif = {}, inaturalist = {}, down = [], titles, onCall } = {}) {
  const calls = []
  const fetch = async (address, options) => {
    const url = new URL(address)
    const query = Object.fromEntries(url.searchParams)
    calls.push({ url, query, options })
    onCall?.()
    if (down.includes(url.hostname)) return new Response('unavailable', { status: 503 })
    if (url.pathname.startsWith('/v1/dataset/')) {
      if (titles === 'refused') return new Response('unavailable', { status: 503 })
      if (titles === 'silent') {
        return new Promise((_, reject) => options.signal.addEventListener('abort', () => reject(options.signal.reason)))
      }
    }
    if (url.pathname === '/v1/species/match') return json(gbif.match?.[query.name] ?? { matchType: 'NONE' })
    if (url.pathname === '/v1/occurrence/search') {
      const all = gbif.rows?.[query.taxonKey] ?? []
      const from = Number(query.offset ?? 0)
      const to = from + Number(query.limit)
      return json({ results: all.slice(from, to), endOfRecords: to >= all.length })
    }
    if (url.pathname.startsWith('/v1/dataset/')) return json({ title: gbif.datasets?.[url.pathname.split('/').pop()] })
    if (url.pathname === '/v1/taxa') return json({ results: inaturalist.taxa?.[query.q] ?? [] })
    if (url.pathname === '/v1/observations') {
      const below = Number(query.id_below ?? Infinity)
      const all = (inaturalist.rows?.[query.taxon_id] ?? []).filter(row => row.id < below).sort((a, b) => b.id - a.id)
      return json({ results: all.slice(0, Number(query.per_page)) })
    }
    throw new Error(`Unexpected call: ${url}`)
  }
  return { fetch, calls }
}

export const gbifMatch = (usageKey, more) => ({ usageKey, matchType: 'EXACT', rank: 'SPECIES', ...more })

export const gbifRow = (id, changes) => ({
  gbifID: String(id), datasetKey: 'herbarium-1', species: 'Vitex negundo', stateProvince: 'West Square',
  locality: 'Near the river', decimalLatitude: 14.5, decimalLongitude: 120.5, coordinateUncertaintyInMeters: 30,
  year: 2022, license: 'http://creativecommons.org/licenses/by/4.0/legalcode', basisOfRecord: 'PRESERVED_SPECIMEN',
  recordedBy: 'Juan Observer', rightsHolder: 'Juan Observer', ...changes,
})

export const taxon = (id, name, more) =>
  ({ id, name, matched_term: name, rank: 'species', iconic_taxon_name: 'Plantae', ...more })

export const inatRow = (id, changes) => ({
  id, observed_on: '2023-05-01', taxon: { name: 'Vitex negundo' }, place_guess: 'Behind the school',
  geojson: { type: 'Point', coordinates: [120.7, 14.7] }, positional_accuracy: 12, license_code: 'cc-by',
  obscured: false, geoprivacy: null, taxon_geoprivacy: null, user: { login: 'juan_observer', name: 'Juan Observer' },
  ...changes,
})
