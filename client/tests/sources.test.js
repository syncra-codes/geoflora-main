import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createApiClient, errorText } from '../src/services/api.js'
import { createSources } from '../src/services/sources.service.js'

const source = (changes = {}) => ({
  id: 's1', title: 'Field guide', author: 'R. Santos', year: 2020, type: 'Book', geographicOnly: false,
  checkStatus: 'unchecked', usage: { plants: 1, records: 0 }, ...changes,
})

function setup(reply = { data: [], meta: { page: 1, limit: 10, total: 0 } }, status = 200) {
  const calls = []
  const api = createApiClient({
    fetch: async (url, options) => {
      calls.push({ method: options.method, url, body: options.body && JSON.parse(options.body) })
      return new Response(status === 204 ? null : JSON.stringify(reply), { status })
    },
  })
  return { sources: createSources(api), calls }
}

test('asks the server for one page, with only the filters in use', async () => {
  const { sources, calls } = setup()

  await sources.list({ q: '  ', type: '', sort: 'added', page: 1 })
  await sources.list({ q: ' guide ', type: 'Journal article', sort: 'year', page: 3 })

  assert.equal(calls[0].url, '/api/portal/admin/sources?sort=added&page=1&limit=10')
  assert.equal(calls[1].url,
    '/api/portal/admin/sources?q=guide&type=Journal+article&sort=year&page=3&limit=10')
})

test('turns a source into what the table shows', async () => {
  const { sources } = setup({
    data: [
      source(),
      source({
        id: 's2', author: undefined, year: undefined, checkStatus: 'problem_found',
        problemNote: 'The link is dead.', usage: { plants: 0, records: 2 },
      }),
      source({ id: 's3', usage: { plants: 0, records: 0 } }),
    ],
    meta: { page: 1, limit: 10, total: 23 },
  })

  const { rows, total } = await sources.list({ sort: 'added', page: 1 })

  assert.equal(total, 23)
  assert.deepEqual(rows[0], {
    id: 's1', title: 'Field guide', author: 'R. Santos', year: '2020', type: 'Book',
    status: 'Unchecked', problem: undefined, usage: '1 plant · 0 records', used: true,
  })
  assert.deepEqual([rows[1].author, rows[1].year, rows[1].status, rows[1].problem, rows[1].usage],
    ['', '', 'Problem found', 'The link is dead.', '0 plants · 2 records'])
  assert.equal(rows[2].used, false)
})

test('creates a new source and edits an existing one with the fields the form has', async () => {
  const { sources, calls } = setup(source())
  const form = { id: 'made-up', title: 'Field guide', author: 'R. Santos', year: '2020', type: 'Book', status: 'Checked' }

  await sources.create(form)
  await sources.update('s1', form)
  await sources.markChecked('s1')

  const body = { title: 'Field guide', author: 'R. Santos', year: 2020, type: 'Book' }
  assert.deepEqual(calls, [
    { method: 'POST', url: '/api/portal/admin/sources', body },
    { method: 'PATCH', url: '/api/portal/admin/sources/s1', body },
    { method: 'PATCH', url: '/api/portal/admin/sources/s1', body: { checkStatus: 'checked' } },
  ])
})

test('reports a problem, reads where a source is used, and deletes it', async () => {
  const { sources, calls } = setup({ plants: [], records: [], published: false })

  await sources.report('s1', 'The citation cannot be checked.')
  await sources.usage('s1')

  assert.deepEqual(calls[0], {
    method: 'POST', url: '/api/portal/admin/sources/s1/report-problem', body: { note: 'The citation cannot be checked.' },
  })
  assert.equal(calls[1].url, '/api/portal/admin/sources/s1/usage')

  const deleting = setup(null, 204)
  await deleting.sources.remove('s1')
  assert.deepEqual([deleting.calls[0].method, deleting.calls[0].url], ['DELETE', '/api/portal/admin/sources/s1'])
})

test('offers sources to link, marking the ones that cannot be used', async () => {
  const { sources, calls } = setup({
    data: [source(), source({ id: 's2', year: undefined, geographicOnly: true }), source({ id: 's3', checkStatus: 'problem_found' })],
    meta: { total: 60 },
  })

  const { rows, total } = await sources.options({ q: ' guide ', type: '' })

  assert.equal(calls[0].url, '/api/portal/admin/sources?q=guide&sort=title&page=1&limit=50')
  assert.equal(total, 60)
  assert.deepEqual(rows.map(row => [row.id, row.year, row.blocked]),
    [['s1', '2020', undefined], ['s2', '', 'GIS only'], ['s3', '2020', 'Problem found']])
})

test('explains a refusal with the field message when there is one', async () => {
  const refused = setup({ error: { code: 'READ_ONLY_ACCESS', message: 'Your account can view this but not change it.' } }, 403)
  const invalid = setup({
    error: { code: 'VALIDATION_ERROR', message: 'Check the fields and try again.', details: [{ field: 'year', message: 'Use a whole year.' }] },
  }, 400)

  const first = await refused.sources.remove('s1').catch(caught => caught)
  const second = await invalid.sources.create({ title: 'x', type: 'Book' }).catch(caught => caught)

  assert.equal(errorText(first), 'Your account can view this but not change it.')
  assert.equal(errorText(second), 'year: Use a whole year.')
})
