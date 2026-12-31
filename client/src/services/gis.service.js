// The Admin's map: plants, their records and the record's way through review, over the API.
import { seg } from './api.js'

const PATH = '/portal/admin/records'

const text = ['municipality', 'barangay', 'namedPlace', 'sourceLabel', 'datasetTitle', 'datasetUrl', 'license', 'confidenceNote']
const numbers = ['coordinateUncertaintyM', 'observationYear']

export const blankRecord = (plantId = '') => ({
  plantId, latitude: '', longitude: '', sourceId: '', confidence: '',
  ...Object.fromEntries([...text, ...numbers].map(field => [field, ''])),
})

export function toRecordDraft(record) {
  const [longitude, latitude] = record.location.coordinates
  return {
    ...blankRecord(record.plant?.id),
    latitude: String(latitude),
    longitude: String(longitude),
    sourceId: record.sourceId ?? '',
    confidence: record.confidence ?? '',
    ...Object.fromEntries(text.map(field => [field, record[field] ?? ''])),
    ...Object.fromEntries(numbers.map(field => [field, record[field] === undefined ? '' : String(record[field])])),
  }
}

const number = value => (String(value).trim() === '' ? null : Number(value))

export const toRecordBody = draft => ({
  plantId: draft.plantId,
  location: { type: 'Point', coordinates: [Number(draft.longitude), Number(draft.latitude)] },
  sourceId: draft.sourceId || null,
  confidence: draft.confidence || null,
  ...Object.fromEntries(text.map(field => [field, draft[field].trim()])),
  ...Object.fromEntries(numbers.map(field => [field, number(draft[field])])),
})

export const placeName = ({ namedPlace, barangay, municipality }) =>
  [namedPlace, barangay, municipality].filter(Boolean).join(', ') || 'No place name'

const within = (value, limit) => String(value).trim() !== '' && Math.abs(Number(value)) <= limit

// What the server needs before it stores a record at all. The rest is checked when it is submitted.
export const savable = draft => Boolean(draft.plantId && draft.sourceLabel.trim() &&
  within(draft.latitude, 90) && within(draft.longitude, 180))

export function createGis(api) {
  const send = (path, method, body) => api.request(`${PATH}${path}`, { method, body })
  const step = (id, action, fields) => send(`/${seg(id)}/transitions`, 'POST', { action, ...fields })

  return {
    async plants({ q = '', page }) {
      const params = new URLSearchParams()
      if (q.trim()) params.set('q', q.trim())
      params.set('page', page)
      params.set('limit', 10)
      const { data, meta } = await api.request(`/portal/admin/gis/plants?${params}`)
      return {
        rows: data.map(plant => ({
          id: plant.id,
          name: plant.tagalogName || plant.englishName,
          scientific: plant.scientificName ?? '',
          records: plant.recordCount,
          provinces: plant.provinceCount,
        })),
        total: meta.total,
      }
    },
    // One hundred is the server's largest page.
    async records({ plantId, page = 1 }) {
      const params = new URLSearchParams({ plantId, page, limit: 100 })
      const { data, meta } = await api.request(`${PATH}?${params}`)
      return { rows: data, total: meta.total }
    },
    record: id => api.request(`${PATH}/${seg(id)}`),
    create: draft => send('', 'POST', toRecordBody(draft)),
    update: (id, draft) => send(`/${seg(id)}`, 'PATCH', toRecordBody(draft)),
    remove: id => send(`/${seg(id)}`, 'DELETE'),
    submit: (id, action) => step(id, action),
    sendToVerifier: (id, checks) => step(id, 'send_to_verifier', { checks }),
    returnWithNotes: (id, reason) => step(id, 'return_with_notes', { reason: reason.trim() }),
    comment: (id, body) => send(`/${seg(id)}/comments`, 'POST', { body: body.trim() }),
  }
}
