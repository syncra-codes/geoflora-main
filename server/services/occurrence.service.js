// Asks GBIF and iNaturalist where the chosen plants were seen. Runs only when an Admin starts an import.
import { setTimeout as sleep } from 'node:timers/promises'
import { AppError } from '../middleware/error.middleware.js'
import { Province } from '../models/index.js'
import { INATURALIST_OBSERVATION, readGbif, readInaturalist } from './import-columns.js'

const GBIF = 'https://api.gbif.org/v1'
const INATURALIST = 'https://api.inaturalist.org/v1'
// Says what kind of program is calling, without naming the project or anyone on it.
const CLIENT = 'plant-occurrence-import/1.0'
const PLANT_RANKS = ['SPECIES', 'SUBSPECIES', 'VARIETY', 'FORM']
// Garden plants and fossils do not say where a plant grows.
const NOT_WILD = ['LIVING_SPECIMEN', 'FOSSIL_SPECIMEN']
// About 2 km, the same allowance the province boundaries give the coast.
const MARGIN = 0.02
const TITLES_AT_ONCE = 5

class OutOfTime extends Error {}

// A name without its author: genus and species, and the cross of a hybrid.
const searchName = text => {
  const words = text.trim().split(/\s+/)
  return words.slice(0, /^[×x]$/i.test(words[1] ?? '') ? 3 : 2).join(' ')
}

// The names to ask about, the accepted one first.
function namesOf({ scientificName, scientificSynonyms = [] }) {
  const names = new Map()
  for (const [index, text] of [scientificName, ...scientificSynonyms].entries()) {
    const name = text && searchName(text)
    if (name && !names.has(name.toLowerCase())) names.set(name.toLowerCase(), { name, synonym: index > 0 })
  }
  return [...names.values()]
}

// The box around Luzon, taken from the province boundaries.
async function luzonBox() {
  let [south, north, west, east] = [90, -90, 180, -180]
  const stretch = shape => {
    if (typeof shape[0] !== 'number') return shape.forEach(stretch)
    const [lng, lat] = shape
    south = Math.min(south, lat - MARGIN)
    north = Math.max(north, lat + MARGIN)
    west = Math.min(west, lng - MARGIN)
    east = Math.max(east, lng + MARGIN)
  }
  for (const { boundary } of await Province.find({ islandGroup: 'Luzon' }, 'boundary').lean()) {
    stretch(boundary.coordinates)
  }
  const fixed = value => Number(value.toFixed(4))
  return { south: fixed(south), north: fixed(north), west: fixed(west), east: fixed(east) }
}

function requester({ fetch = globalThis.fetch, timeoutMs, budgetMs, now = Date.now }) {
  const deadline = now() + budgetMs
  const http = { answered: false }
  // inTime: false lets a small request through after the run's time is up.
  http.get = async (address, params, { inTime = true, waitMs = timeoutMs } = {}) => {
    if (inTime && now() >= deadline) throw new OutOfTime()
    const response = await fetch(params ? `${address}?${new URLSearchParams(params)}` : address, {
      headers: { 'User-Agent': CLIENT, Accept: 'application/json' },
      signal: AbortSignal.timeout(waitMs),
    })
    if (!response.ok) throw new Error(`${new URL(address).hostname} answered ${response.status}`)
    const body = await response.json()
    http.answered = true
    return body
  }
  return http
}

// Each search hands its rows over page by page and says whether some were left behind.
// It returns null when the service does not know the name.
function searchers(http, box, { pageSize, pauseMs, maxRowsPerName }) {
  return {
    GBIF: async (name, keep) => {
      const match = await http.get(`${GBIF}/species/match`, { name, kingdom: 'Plantae' })
      // Anything looser would search the whole genus, or another species.
      if (match.matchType !== 'EXACT' || !PLANT_RANKS.includes(match.rank)) return null

      for (let offset = 0; offset < maxRowsPerName;) {
        const { results, endOfRecords } = await http.get(`${GBIF}/occurrence/search`, {
          taxonKey: match.usageKey, country: 'PH', hasCoordinate: 'true', hasGeospatialIssue: 'false',
          occurrenceStatus: 'PRESENT', decimalLatitude: `${box.south},${box.north}`,
          decimalLongitude: `${box.west},${box.east}`, offset,
          limit: Math.min(pageSize ?? 300, maxRowsPerName - offset),
        })
        for (const row of results) {
          if (NOT_WILD.includes(row.basisOfRecord)) continue
          const fields = Object.fromEntries(Object.entries(row).map(([key, value]) => [key.toLowerCase(), value]))
          const read = readGbif(fields)
          const repeat = read.datasetUrl.startsWith(INATURALIST_OBSERVATION) && read.datasetUrl
          keep(repeat || `gbif:${row.gbifID}`, read)
        }
        offset += results.length
        if (endOfRecords || !results.length) return { more: false }
      }
      return { more: true }
    },

    iNaturalist: async (name, keep) => {
      // Their guidance is about one request a second.
      const get = async (path, params) => {
        const body = await http.get(`${INATURALIST}/${path}`, params)
        await sleep(pauseMs)
        return body
      }
      const wanted = name.toLowerCase()
      const found = (await get('taxa', { q: name, is_active: 'true', per_page: 30 })).results
        .filter(taxon => taxon.iconic_taxon_name === 'Plantae')
      // By its own name first, then as an older name iNaturalist has moved on from.
      const taxon = found.find(one => one.name.toLowerCase() === wanted)
        ?? found.find(one => one.matched_term?.toLowerCase() === wanted)
      if (!taxon) return null

      let below
      for (let taken = 0; taken < maxRowsPerName;) {
        const perPage = Math.min(pageSize ?? 200, maxRowsPerName - taken)
        const { results, total_results: total } = await get('observations', {
          taxon_id: taxon.id, quality_grade: 'research', geo: 'true', swlat: box.south, nelat: box.north,
          swlng: box.west, nelng: box.east, order_by: 'id', order: 'desc', per_page: perPage,
          ...(below && { id_below: below }),
        })
        for (const row of results) {
          const [longitude, latitude] = row.geojson?.coordinates ?? []
          const read = readInaturalist({
            id: row.id, observed_on: row.observed_on, scientific_name: row.taxon?.name ?? name,
            place_guess: row.place_guess, latitude, longitude, positional_accuracy: row.positional_accuracy,
            coordinates_obscured: row.obscured, geoprivacy: row.geoprivacy,
            taxon_geoprivacy: row.taxon_geoprivacy, license: row.license_code,
          })
          keep(read.datasetUrl, read)
        }
        taken += results.length
        if (results.length < perPage || results.length === total) return { more: false }
        below = results.at(-1).id
      }
      return { more: true }
    },
  }
}

async function askOne(source, search, plants, maxRows) {
  const items = []
  const [unknown, failed, notChecked] = [new Set(), new Set(), new Set()]
  let more = false
  for (const { plant, label, names } of plants) {
    let known = false
    let asked = 0
    for (const { name, synonym } of names) {
      if (items.length >= maxRows) {
        notChecked.add(label)
        continue
      }
      const keep = (key, read) => items.push({ key, read, match: { ids: [String(plant._id)], synonym } })
      try {
        const result = await search(name, keep)
        asked += 1
        known ||= Boolean(result)
        more ||= Boolean(result?.more)
      } catch (error) {
        if (error instanceof OutOfTime) notChecked.add(label)
        else {
          failed.add(label)
          console.error(`${source} search failed: ${error.message}`)
        }
      }
    }
    if (!known && asked === names.length) unknown.add(label)
  }
  return { items, report: { source, unknown: [...unknown], failed: [...failed], notChecked: [...notChecked], more } }
}

// GBIF does not send the dataset's title with a row, and the map has to show it. Its title service
// can be down while search works, so it gets a short wait and is left alone once it stops answering.
async function addDatasetTitles(http, items, waitMs) {
  const keys = [...new Set(items.map(item => item.read.datasetKey).filter(Boolean))]
  const titles = new Map()
  for (let at = 0; at < keys.length; at += TITLES_AT_ONCE) {
    const round = keys.slice(at, at + TITLES_AT_ONCE)
    const datasets = await Promise.all(round.map(key =>
      http.get(`${GBIF}/dataset/${encodeURIComponent(key)}`, undefined, { inTime: false, waitMs }).catch(() => null)))
    if (!datasets.some(Boolean)) break
    for (const [index, dataset] of datasets.entries()) {
      if (dataset?.title) titles.set(round[index], String(dataset.title).slice(0, 300))
    }
  }
  for (const { read } of items) {
    const title = titles.get(read.datasetKey)
    if (title) Object.assign(read, { datasetTitle: title, sourceLabel: title })
  }
}

// plants: catalog plants in the order chosen. Returns the rows to check, and how each service did.
export async function findOccurrences(plants, sources, { occurrence, importMaxRows }) {
  const named = plants.map(plant => ({
    plant,
    label: plant.tagalogName || plant.englishName || plant.scientificName,
    names: namesOf(plant),
  }))
  const searchable = named.filter(entry => entry.names.length)
  if (!searchable.length) {
    throw new AppError(400, 'VALIDATION_ERROR', 'None of the chosen plants has a scientific name to search for.')
  }

  const http = requester(occurrence)
  const search = searchers(http, await luzonBox(), occurrence)
  const order = ['GBIF', 'iNaturalist'].filter(source => sources.includes(source))
  const results = await Promise.all(
    order.map(source => askOne(source, search[source], searchable, importMaxRows)))
  if (!http.answered && results.some(result => result.report.failed.length)) {
    throw new AppError(502, 'SOURCE_UNAVAILABLE', 'The occurrence services could not be reached. Try again later.')
  }

  // GBIF republishes iNaturalist observations: when both were asked, iNaturalist's own copy stands.
  const taken = new Set(results.flatMap((result, index) =>
    order[index] === 'iNaturalist' ? result.items.map(item => item.key) : []))
  const items = []
  for (const [index, result] of results.entries()) {
    const seen = new Set(order[index] === 'iNaturalist' ? [] : taken)
    const fresh = result.items.filter(({ key }) => !seen.has(key) && seen.add(key))
    if (items.length + fresh.length > importMaxRows) result.report.more = true
    items.push(...fresh.slice(0, importMaxRows - items.length))
  }
  await addDatasetTitles(http, items, occurrence.titleTimeoutMs)

  return {
    items,
    report: {
      sources: results.map(result => result.report),
      noScientificName: named.filter(entry => !entry.names.length).map(entry => entry.label),
    },
  }
}
