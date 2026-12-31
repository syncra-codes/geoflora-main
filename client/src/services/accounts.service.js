// Staff accounts, credential requests, the activity log and the Admin's dashboard, over the API.
import { seg } from './api.js'

const PATH = '/portal/admin'

// Empty filters are left out of the address.
function query(filters, page) {
  const params = new URLSearchParams()
  for (const [name, value] of Object.entries(filters)) if (value?.trim()) params.set(name, value.trim())
  params.set('page', page)
  params.set('limit', 20)
  return params
}

export function createAccounts(api) {
  const send = (path, method, body) => api.request(`${PATH}/${path}`, { method, body })
  const page = async (path, filters, number) => {
    const { data, meta } = await api.request(`${PATH}/${path}?${query(filters, number)}`)
    return { rows: data, total: meta.total }
  }

  return {
    list: ({ page: number, ...filters }) => page('accounts', filters, number),
    get: id => api.request(`${PATH}/accounts/${seg(id)}`),
    create: ({ email, displayName, role, accessLevel }) =>
      send('accounts', 'POST', { email: email.trim(), displayName: displayName.trim(), role, accessLevel }),
    change: (id, changes) => send(`accounts/${seg(id)}`, 'PATCH', changes),
    resetPassword: id => send(`accounts/${seg(id)}/reset-password`, 'POST'),
    decide: (id, decision, note) => send(`credential-requests/${seg(id)}/decide`, 'POST',
      { decision, ...(note?.trim() && { note: note.trim() }) }),
    activity: ({ page: number, ...filters }) => page('audit-logs', filters, number),
    dashboard: () => api.request(`${PATH}/dashboard`),
  }
}