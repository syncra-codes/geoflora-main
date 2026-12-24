import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createApiClient } from '../src/services/api.js'
import { createWarnings } from '../src/services/warnings.service.js'

function setup(reply) {
  const calls = []
  const api = createApiClient({
    fetch: async (url, options) => {
      calls.push({ method: options.method, url, body: options.body && JSON.parse(options.body) })
      return new Response(JSON.stringify(reply), { status: 200 })
    },
  })
  return { warnings: createWarnings(api), calls }
}

test('lists the shared texts as the table shows them', async () => {
  const { warnings, calls } = setup({
    data: [
      { id: 'w1', title: 'Seed warning', body: 'Do not eat the seed.', type: 'toxicity', appliesTo: ['Seed', 'Fruit'], severity: 'high' },
      { id: 'w2', title: 'Ask a doctor', body: 'Do not self-medicate.', type: 'general', appliesTo: [] },
    ],
  })

  const rows = await warnings.list()

  assert.equal(calls[0].url, '/api/portal/admin/settings/warnings')
  assert.deepEqual(rows, [
    { id: 'w1', name: 'Seed warning', text: 'Do not eat the seed.', type: 'Toxicity', detail: 'Seed, Fruit · High' },
    { id: 'w2', name: 'Ask a doctor', text: 'Do not self-medicate.', type: 'General', detail: 'All plants' },
  ])
})

test('adds a toxicity warning for the chosen part', async () => {
  const { warnings, calls } = setup({})

  await warnings.add({ name: ' Seed warning ', text: ' Do not eat the seed. ', parts: 'Seed', severity: 'High' })
  await warnings.add({ name: 'Leaf warning', text: 'Wash first.', parts: 'Leaf', severity: '' })

  assert.deepEqual(calls[0], {
    method: 'POST', url: '/api/portal/admin/settings/warnings',
    body: { title: 'Seed warning', body: 'Do not eat the seed.', type: 'toxicity', appliesTo: ['Seed'], severity: 'high' },
  })
  assert.equal('severity' in calls[1].body, false)
})
