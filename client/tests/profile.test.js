import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createApiClient } from '../src/services/api.js'
import { createProfile } from '../src/services/profile.service.js'

test('sends a credential change with its evidence, and signs out other devices', async () => {
  const sent = []
  const profile = createProfile(createApiClient({
    fetch: async (url, options) => {
      sent.push({ url, ...options })
      return new Response('{"request":null,"data":[]}')
    },
  }))

  await profile.requestChange({
    profession: ' Botanist ', affiliation: '', reason: ' Promoted ',
    file: new Blob(['%PDF'], { type: 'application/pdf' }),
  })
  await profile.signOutOthers()

  assert.equal(sent[0].url, '/api/portal/auth/credential-request')
  assert.equal(sent[0].body.get('profession'), 'Botanist')
  assert.equal(sent[0].body.has('affiliation'), false)
  assert.equal(sent[0].body.get('reason'), 'Promoted')
  assert.ok(sent[0].body.get('evidence'))
  assert.equal(sent[1].method, 'POST')
  assert.equal(sent[1].url, '/api/portal/auth/sessions/revoke-others')
})
