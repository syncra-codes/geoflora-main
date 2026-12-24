// The Verifier's side of review, over the API: what waits, what each item holds and the decisions.
import { toDraft } from './plants.service.js'
import { sourceOption } from './sources.service.js'

const PATH = '/portal/verifier'
const KINDS = { entry: 'entries', record: 'records', sighting: 'sightings' }
const DAY = 24 * 60 * 60 * 1000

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
    async entry(id) {
      const plant = await api.request(`${PATH}/entries/${id}`)
      return {
        id: plant.id,
        name: plant.tagalogName || plant.englishName,
        status: plant.status,
        returnedByRole: plant.returnedByRole,
        draft: toDraft(plant),
        sources: plant.sources.map(sourceOption),
        imageUrl: plant.imageUrl,
        changed: plant.changedSections,
        reviews: plant.reviews,
        comments: plant.comments,
      }
    },
    record: id => api.request(`${PATH}/records/${id}`),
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
    sighting: id => api.request(`${PATH}/sightings/${id}`),
    // The catalog entry a sighting is compared with.
    referencePlant: id => api.request(`${PATH}/reference/plants/${id}`),
    counts: async () => (await api.request(`${PATH}/sightings/counts`)).data,
    plantCounts: plantId => api.request(`${PATH}/sightings/counts/${plantId}`),
    duplicates: async id => (await api.request(`${PATH}/records/${id}/duplicates`)).data,
    decide: (kind, id, decision, { checks, reason } = {}) => post(`${KINDS[kind]}/${id}/decision`,
      { decision, ...(checks && { checks }), ...(reason !== undefined && { reason: reason.trim() }) }),
    undo: reviewId => post(`decisions/${reviewId}/undo`),
    comment: (kind, id, body) => post(`${KINDS[kind]}/${id}/comments`, { body: body.trim() }),
  }
}
