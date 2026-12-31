// The Admin's review queue and decisions on catalog entries, over the API.
import { seg } from './api.js'

const DAY = 24 * 60 * 60 * 1000

const date = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Manila', month: 'short', day: 'numeric', year: 'numeric' })

export function createReviews(api, { now = () => new Date() } = {}) {
  // How long the entry has sat with the Admin. Elsewhere it is not the Admin's wait.
  function waiting({ stage, since }) {
    if (stage !== 'in_admin_review') return '—'
    const days = Math.floor((now() - new Date(since)) / DAY)
    return days < 1 ? 'Today' : `${days} ${days === 1 ? 'day' : 'days'}`
  }

  const row = item => ({
    id: item.id,
    name: item.name,
    scientific: item.scientificName ?? '',
    stage: item.stage,
    submitted: item.submittedAt ? date.format(new Date(item.submittedAt)) : '—',
    waiting: waiting(item),
    place: item.place ?? '',
    sourceType: item.sourceType ?? '',
  })

  const post = (id, path, body) => api.request(`/portal/admin/plants/${seg(id)}/${path}`, { method: 'POST', body })

  return {
    async queue({ view, q = '', stage, sort, page }) {
      const params = new URLSearchParams({ view })
      if (q.trim()) params.set('q', q.trim())
      if (stage) params.set('stage', stage)
      params.set('sort', sort)
      params.set('page', page)
      params.set('limit', 10)
      const { data, meta } = await api.request(`/portal/admin/review-queue?${params}`)
      return { rows: data.map(row), total: meta.total }
    },
    sendToVerifier: (id, checks) => post(id, 'transitions', { action: 'send_to_verifier', checks }),
    returnWithNotes: (id, reason) => post(id, 'transitions', { action: 'return_with_notes', reason: reason.trim() }),
    comment: (id, body) => post(id, 'comments', { body: body.trim() }),
  }
}
