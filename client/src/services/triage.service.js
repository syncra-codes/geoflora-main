// Crowd sightings waiting on the Admin: the list, the match to a plant and the triage decision.
import { seg } from './api.js'

const PATH = '/portal/admin/sightings'

export const SIGHTING_STATUS = {
  submitted: 'Awaiting triage',
  returned: 'Returned',
  in_verifier_review: 'With the Verifier',
  approved: 'Verifier approved',
  kept_unverified: 'Kept unverified',
  rejected: 'Rejected',
}

const date = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Manila', month: 'short', day: 'numeric', year: 'numeric' })
export const day = value => (value ? date.format(new Date(value)) : '—')

export function createTriage(api) {
  const post = (path, body) => api.request(`${PATH}/${path}`, { method: 'POST', body })
  const decide = (id, decision, fields) => post(`${seg(id)}/triage`, { decision, ...fields })

  return {
    async list({ q = '', status, page }) {
      const params = new URLSearchParams()
      if (q.trim()) params.set('q', q.trim())
      if (status) params.set('status', status)
      params.set('page', page)
      params.set('limit', 10)
      const { data, meta } = await api.request(`${PATH}?${params}`)
      return {
        rows: data.map(sighting => ({
          id: sighting.id,
          name: sighting.reportedPlantName,
          matched: sighting.matchedPlant?.name ?? '',
          province: sighting.province?.name ?? '',
          status: sighting.status,
          submitter: sighting.submitter,
          sent: day(sighting.createdAt),
        })),
        total: meta.total,
      }
    },
    get: id => api.request(`${PATH}/${seg(id)}`),
    async plants() {
      const { data } = await api.request('/portal/admin/gis/plants?limit=100')
      return data.map(plant => {
        const name = plant.tagalogName || plant.englishName
        return { id: plant.id, name: plant.scientificName ? `${name} (${plant.scientificName})` : name }
      })
    },
    match: (id, matchedPlantId) => api.request(`${PATH}/${seg(id)}`, { method: 'PATCH', body: { matchedPlantId } }),
    send: (id, checks) => decide(id, 'approve', { checks }),
    returnWithNotes: (id, note) => decide(id, 'return', { note: note.trim() }),
    reject: (id, note) => decide(id, 'reject', { note: note.trim() }),
    comment: (id, body) => post(`${seg(id)}/comments`, { body: body.trim() }),
  }
}
