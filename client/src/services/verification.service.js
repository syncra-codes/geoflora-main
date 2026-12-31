// The Verifier's side of review, over the API: what waits, what each item holds and the decisions.
import { seg } from './api.js'
import { placeName } from './gis.service.js'
import { STATUS, toDraft } from './plants.service.js'
import { sourceOption, sourceRow } from './sources.service.js'

const PATH = '/portal/verifier'
const KINDS = { entry: 'entries', record: 'records', sighting: 'sightings' }
const DAY = 24 * 60 * 60 * 1000

// One catalog entry as the read-only screens show it.
const toEntry = plant => ({
  id: plant.id,
  name: plant.tagalogName || plant.englishName,
  status: plant.status,
  returnedByRole: plant.returnedByRole,
  draft: toDraft(plant),
  sources: plant.sources.map(sourceOption),
  imageUrl: plant.imageUrl,
  changed: plant.changedSections ?? [],
  reviews: plant.reviews,
  comments: plant.comments,
})

// Search and paging for the lists, 20 rows at a time.
function listQuery({ q = '', page, ...filters }) {
  const params = new URLSearchParams()
  if (q.trim()) params.set('q', q.trim())
  for (const [name, value] of Object.entries(filters)) if (value) params.set(name, value)
  params.set('page', page)
  params.set('limit', 20)
  return params
}

const date = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Manila', month: 'short', day: 'numeric', year: 'numeric' })

export function createVerification(api, { now = () => new Date() } = {}) {
  const post = (path, body) => api.request(`${PATH}/${path}`, { method: 'POST', body })

  function waiting(since) {
    const days = Math.floor((now() - new Date(since)) / DAY)
    return days < 1 ? 'Today' : `${days} ${days === 1 ? 'day' : 'days'}`
  }

  return {
    dashboard: () => api.request(`${PATH}/dashboard`),
    async queue({ view, q = '', toxic, sourceType, sort, page }) {
      const params = new URLSearchParams({ view })
      if (q.trim()) params.set('q', q.trim())
      if (toxic !== undefined) params.set('toxic', toxic)
      if (sourceType) params.set('sourceType', sourceType)
      params.set('sort', sort)
      params.set('page', page)
      params.set('limit', 20)
      const { data, meta } = await api.request(`${PATH}/queue?${params}`)
      return {
        rows: data.map(item => ({
          type: item.type,
          id: item.id,
          name: item.name,
          scientific: item.scientificName ?? '',
          toxic: item.toxic,
          place: item.place ?? '',
          sourceType: item.sourceType ?? '',
          submitted: item.submittedAt ? date.format(new Date(item.submittedAt)) : '—',
          waiting: waiting(item.since),
        })),
        total: meta.total,
      }
    },
    entry: async id => toEntry(await api.request(`${PATH}/entries/${seg(id)}`)),
    record: id => api.request(`${PATH}/records/${seg(id)}`),
    async sightings({ q = '', page }) {
      const params = new URLSearchParams()
      if (q.trim()) params.set('q', q.trim())
      params.set('status', 'in_verifier_review')
      params.set('page', page)
      params.set('limit', 10)
      const { data, meta } = await api.request(`${PATH}/sightings?${params}`)
      return {
        rows: data.map(item => ({
          id: item.id,
          name: item.reportedPlantName,
          matched: item.matchedPlant?.name ?? '',
          province: item.province?.name ?? '',
          submitter: item.submitter,
          seen: item.dateSeen ? date.format(new Date(item.dateSeen)) : '—',
        })),
        total: meta.total,
      }
    },
    sighting: id => api.request(`${PATH}/sightings/${seg(id)}`),
    // The catalog entry a sighting is compared with.
    referencePlant: async id => toEntry(await api.request(`${PATH}/reference/plants/${seg(id)}`)),
    async referencePlants({ q, status, page }) {
      const { data, meta } = await api.request(`${PATH}/reference/plants?${listQuery({ q, status, page })}`)
      return {
        rows: data.map(plant => ({
          id: plant.id,
          name: plant.tagalogName || plant.englishName,
          scientific: plant.scientificName ?? '',
          toxic: plant.isToxic === true,
          sources: plant.sourceCount,
          status: STATUS[plant.status],
        })),
        total: meta.total,
      }
    },
    async locations({ q, page }) {
      const { data, meta } = await api.request(`${PATH}/reference/locations?${listQuery({ q, page })}`)
      return {
        rows: data.map(record => ({
          id: record.id,
          place: placeName(record),
          plant: record.plant?.tagalogName || record.plant?.englishName || 'Unknown plant',
          province: record.province?.name ?? '',
          source: record.sourceLabel ?? '',
          status: record.status,
        })),
        total: meta.total,
      }
    },
    async referenceSources({ q, page }) {
      const { data, meta } = await api.request(`${PATH}/reference/sources?${listQuery({ q, page })}`)
      return { rows: data.map(sourceRow), total: meta.total }
    },
    sourceUsage: id => api.request(`${PATH}/reference/sources/${seg(id)}/usage`),
    async names({ status, page }) {
      const { data, meta } = await api.request(`${PATH}/names?${listQuery({ status, page })}`)
      return { rows: data, total: meta.total }
    },
    decideName: (id, { option, correctedName = '', reason, link = '' }) => post(`names/${seg(id)}/decision`, {
      option, ...(correctedName.trim() && { correctedName: correctedName.trim() }),
      reason: reason.trim(), ...(link.trim() && { link: link.trim() }),
    }),
    async history({ q, decision, page }) {
      const { data, meta } = await api.request(`${PATH}/history?${listQuery({ q, decision, page })}`)
      return { rows: data, total: meta.total }
    },
    // Every matching decision, not only the page on screen.
    historyCsv({ q = '', decision }) {
      const params = new URLSearchParams()
      if (q.trim()) params.set('q', q.trim())
      if (decision) params.set('decision', decision)
      params.set('format', 'csv')
      return api.request(`${PATH}/history?${params}`, { as: 'blob' })
    },
    counts: async () => (await api.request(`${PATH}/sightings/counts`)).data,
    plantCounts: plantId => api.request(`${PATH}/sightings/counts/${seg(plantId)}`),
    duplicates: async id => (await api.request(`${PATH}/records/${seg(id)}/duplicates`)).data,
    decide: (kind, id, decision, { checks, reason } = {}) => post(`${KINDS[kind]}/${seg(id)}/decision`,
      { decision, ...(checks && { checks }), ...(reason !== undefined && { reason: reason.trim() }) }),
    undo: reviewId => post(`decisions/${seg(reviewId)}/undo`),
    comment: (kind, id, body) => post(`${KINDS[kind]}/${seg(id)}/comments`, { body: body.trim() }),
  }
}
