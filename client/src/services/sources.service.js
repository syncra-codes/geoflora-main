// The sources library, over the API.
import { seg } from './api.js'

const PATH = '/portal/admin/sources'
const STATUS = { unchecked: 'Unchecked', checked: 'Checked', problem_found: 'Problem found' }

const counted = (total, word) => `${total} ${word}${total === 1 ? '' : 's'}`

export const sourceRow = ({ id, title, author = '', year, type, checkStatus, problemNote, usage }) => ({
  id,
  title,
  author,
  year: year ? String(year) : '',
  type,
  status: STATUS[checkStatus],
  problem: problemNote,
  usage: `${counted(usage.plants, 'plant')} · ${counted(usage.records, 'record')}`,
  used: usage.plants + usage.records > 0,
})

// Only what the form holds; the dialog also carries the row's display text.
const fields = ({ title, author, year, type }) => ({ title, author, year: year ? Number(year) : undefined, type })

// A source as the editor offers it: `blocked` says why it cannot be cited.
export const sourceOption = ({ id, title, author = '', year, type, geographicOnly, checkStatus }) => {
  const blocked = geographicOnly ? 'GIS only' : checkStatus === 'problem_found' ? 'Problem found' : undefined
  return { id, title, ...(author && { author }), year: year ? String(year) : '', type, ...(blocked && { blocked }) }
}

export function createSources(api) {
  const send = (path, method, body) => api.request(`${PATH}${path}`, { method, body })

  return {
    async list({ q = '', type = '', sort, page }) {
      const params = new URLSearchParams()
      if (q.trim()) params.set('q', q.trim())
      if (type) params.set('type', type)
      params.set('sort', sort)
      params.set('page', page)
      params.set('limit', 10)
      const { data, meta } = await api.request(`${PATH}?${params}`)
      return { rows: data.map(sourceRow), total: meta.total }
    },
    async options({ q = '', type = '' }) {
      const params = new URLSearchParams()
      if (q.trim()) params.set('q', q.trim())
      if (type) params.set('type', type)
      params.set('sort', 'title')
      params.set('page', 1)
      params.set('limit', 50)
      const { data, meta } = await api.request(`${PATH}?${params}`)
      return { rows: data.map(sourceOption), total: meta.total }
    },
    create: source => send('', 'POST', fields(source)),
    update: (id, source) => send(`/${seg(id)}`, 'PATCH', fields(source)),
    markChecked: id => send(`/${seg(id)}`, 'PATCH', { checkStatus: 'checked' }),
    report: (id, note) => send(`/${seg(id)}/report-problem`, 'POST', { note }),
    usage: id => api.request(`${PATH}/${seg(id)}/usage`),
    remove: id => send(`/${seg(id)}`, 'DELETE'),
  }
}
