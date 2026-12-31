import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createApiClient } from '../src/services/api.js'
import { blankRecord, createGis, savable, toRecordBody, toRecordDraft } from '../src/services/gis.service.js'
import { frame } from '../src/utils/geo.js'

function setup(reply = { data: [], meta: { total: 0 } }) {
  const calls = []
  const api = createApiClient({
    fetch: async (url, options) => {
      calls.push({ method: options.method, url, body: options.body && JSON.parse(options.body) })
      return new Response(JSON.stringify(reply), { status: 200 })
    },
  })
  return { gis: createGis(api), calls }
}

test('lists a page of plants with how much of the map each has', async () => {
  const { gis, calls } = setup({
    data: [{ id: 'p1', englishName: 'Lagundi', tagalogName: '', scientificName: 'Vitex negundo', status: 'draft', recordCount: 2, provinceCount: 1 }],
    meta: { total: 11 },
  })

  const { rows, total } = await gis.plants({ q: ' lag ', page: 2 })

  assert.equal(calls[0].url, '/api/portal/admin/gis/plants?q=lag&page=2&limit=10')
  assert.deepEqual(rows, [{ id: 'p1', name: 'Lagundi', scientific: 'Vitex negundo', records: 2, provinces: 1 }])
  assert.equal(total, 11)
})

test('turns a stored record into the form, and the form back into a request', () => {
  const draft = toRecordDraft({
    id: 'r1', plant: { id: 'p1' }, location: { type: 'Point', coordinates: [120.5, 14.68] },
    municipality: 'Orani', sourceLabel: 'Herbarium sheet', observationYear: 2024, confidence: 'high',
  })

  assert.deepEqual([draft.latitude, draft.longitude, draft.observationYear, draft.barangay], ['14.68', '120.5', '2024', ''])
  assert.deepEqual(toRecordBody({ ...draft, observationYear: '', sourceId: '' }), {
    plantId: 'p1', location: { type: 'Point', coordinates: [120.5, 14.68] }, coordinateUncertaintyM: null,
    municipality: 'Orani', barangay: '', namedPlace: '', sourceLabel: 'Herbarium sheet', sourceId: null,
    datasetTitle: '', datasetUrl: '', license: '', observationYear: null, confidence: 'high', confidenceNote: '',
  })
})

test('can be saved only with a plant, a point on the globe and where it came from', () => {
  const ready = { ...blankRecord('p1'), latitude: '14.5', longitude: '120.5', sourceLabel: 'Field visit' }

  assert.equal(savable(ready), true)
  for (const change of [{ plantId: '' }, { latitude: '' }, { longitude: '181' }, { latitude: '91' }, { latitude: 'north' }, { sourceLabel: ' ' }]) {
    assert.equal(savable({ ...ready, ...change }), false, JSON.stringify(change))
  }
})

test('saves, removes and moves a record through review', async () => {
  const { gis, calls } = setup({ id: 'r1' })
  const draft = { ...blankRecord('p1'), latitude: '14.5', longitude: '120.5', sourceLabel: 'Field visit' }

  await gis.create(draft)
  await gis.update('r1', draft)
  await gis.submit('r1', 'submit')
  await gis.sendToVerifier('r1', [true, true, true, true])
  await gis.returnWithNotes('r1', ' Move the point onto land. ')
  await gis.comment('r1', ' Checked. ')

  assert.deepEqual(calls.map(call => [call.method, call.url, call.body?.action]), [
    ['POST', '/api/portal/admin/records', undefined],
    ['PATCH', '/api/portal/admin/records/r1', undefined],
    ['POST', '/api/portal/admin/records/r1/transitions', 'submit'],
    ['POST', '/api/portal/admin/records/r1/transitions', 'send_to_verifier'],
    ['POST', '/api/portal/admin/records/r1/transitions', 'return_with_notes'],
    ['POST', '/api/portal/admin/records/r1/comments', undefined],
  ])
  assert.equal(calls[4].body.reason, 'Move the point onto land.')
  assert.deepEqual(calls[5].body, { body: 'Checked.' })
})

test('draws the provinces north-up and reads a click back as the same point', () => {
  const square = (west, south) => [[[[west, south], [west + 1, south], [west + 1, south + 1], [west, south + 1], [west, south]]]]
  const map = frame({
    features: [
      { properties: { code: 'PH-AAA', name: 'South' }, geometry: { type: 'MultiPolygon', coordinates: square(120, 14) } },
      { properties: { code: 'PH-BBB', name: 'North' }, geometry: { type: 'Polygon', coordinates: square(120, 16)[0] } },
    ],
  }, 300)

  assert.deepEqual(map.paths.map(path => path.code), ['PH-AAA', 'PH-BBB'])
  assert.ok(map.paths.every(path => path.d.startsWith('M') && path.d.endsWith('Z')))
  assert.ok(map.project([120.5, 16.5])[1] < map.project([120.5, 14.5])[1])
  assert.deepEqual(map.unproject(map.project([120.4321, 15.1234])).map(value => Number(value.toFixed(4))), [120.4321, 15.1234])
  assert.ok(map.height > 0)
})

test('encodes record and plant IDs in GIS requests', async () => {
  const { gis, calls } = setup()
  await gis.records({ plantId: 'p/1?a=2' })
  await gis.record('r/1#x')
  await gis.remove('r/1#x')

  assert.equal(calls[0].url, '/api/portal/admin/records?plantId=p%2F1%3Fa%3D2&page=1&limit=100')
  assert.equal(calls[1].url, '/api/portal/admin/records/r%2F1%23x')
  assert.equal(calls[2].url, '/api/portal/admin/records/r%2F1%23x')
})
