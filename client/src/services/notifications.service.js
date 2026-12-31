// The delivery log of account and review emails.
import { seg } from './api.js'

const PATH = '/portal/admin/notifications'

export function createNotifications(api) {
  return {
    async list({ status, targetId, page }) {
      const params = new URLSearchParams()
      if (status) params.set('status', status)
      if (targetId) params.set('targetId', targetId)
      params.set('page', page)
      params.set('limit', 10)
      const { data, meta } = await api.request(`${PATH}?${params}`)
      return {
        rows: data.map(entry => ({
          id: entry.id,
          subject: entry.subject,
          recipient: entry.recipientEmail,
          status: entry.status,
          attempts: entry.attempts,
          problem: entry.lastError ?? '',
          canRetry: entry.canRetry,
          createdAt: entry.createdAt,
        })),
        total: meta.total,
      }
    },
    retry: id => api.request(`${PATH}/${seg(id)}/retry`, { method: 'POST' }),
  }
}
