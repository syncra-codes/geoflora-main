// Applying Verifier name decisions to the catalog, for Admins, over the API.
import { seg } from './api.js'

const PATH = '/portal/admin/names'

export function createNames(api) {
  return {
    async list({ applied, page = 1 } = {}) {
      const params = new URLSearchParams()
      if (applied !== undefined) params.set('applied', String(applied))
      params.set('page', page)
      params.set('limit', 20)
      const { data, meta } = await api.request(`${PATH}?${params}`)
      return { rows: data, total: meta.total }
    },
    apply: (id, { plantId, listAsLocalName = false }) => api.request(`${PATH}/${seg(id)}/apply`, {
      method: 'POST',
      body: { plantId, listAsLocalName },
    }),
  }
}
