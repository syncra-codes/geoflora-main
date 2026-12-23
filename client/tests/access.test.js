import assert from 'node:assert/strict'
import { test } from 'node:test'
import { describeUser, homeFor, redirectFor, stepFor } from '../src/services/access.js'

const owner = { displayName: 'Kyle Zed', role: 'super_admin', isOwner: true }
const admin = { displayName: 'ana', role: 'super_admin', isOwner: false }
const verifier = { displayName: 'Bea Cruz', role: 'admin', isOwner: false }
const as = user => ({ status: 'signed-in', user })

test('sends signed-out visitors to the sign-in of the workspace they asked for', () => {
  const out = { status: 'signed-out', ended: null }
  for (const path of ['/admin', '/admin/review', '/catalog', '/catalog/new', '/super-admin/accounts', '/']) {
    assert.equal(redirectFor(path, out), '/admin/access/sign-in', path)
  }
  for (const path of ['/verification', '/verification/queue', '/verifier/x']) {
    assert.equal(redirectFor(path, out), '/verification/access/sign-in', path)
  }
})

test('says why the session ended', () => {
  assert.equal(redirectFor('/admin', { status: 'signed-out', ended: 'expired' }), '/admin/access/expired')
  assert.equal(redirectFor('/verification', { status: 'signed-out', ended: 'signed-out' }), '/verification/access/signed-out')
  assert.equal(redirectFor('/admin', { status: 'unavailable' }), '/admin/access/unavailable')
})

test('never redirects the access screens themselves', () => {
  assert.equal(redirectFor('/admin/access/sign-in', { status: 'signed-out' }), null)
  assert.equal(redirectFor('/verification/access/setup', as(admin)), null)
})

test('keeps each role in its own workspace', () => {
  assert.equal(redirectFor('/admin', as(admin)), null)
  assert.equal(redirectFor('/catalog/new', as(admin)), null)
  assert.equal(redirectFor('/verification', as(admin)), '/admin')
  assert.equal(redirectFor('/verification/queue', as(verifier)), null)
  assert.equal(redirectFor('/admin', as(verifier)), '/verification')
  assert.equal(redirectFor('/catalog', as(verifier)), '/verification')
  assert.equal(redirectFor('/super-admin/accounts', as(admin)), '/admin')
  assert.equal(redirectFor('/super-admin/accounts', as(owner)), null)
  assert.equal(redirectFor('/admin', as(owner)), null)
  assert.equal(homeFor(verifier), '/verification')
  assert.equal(homeFor(owner), '/admin')
})

test('maps a sign-in error to its screen', () => {
  const step = (code, status = 400) => stepFor({ code, status })
  assert.equal(step('INVALID_CREDENTIALS'), 'incorrect')
  assert.equal(step('TOO_MANY_ATTEMPTS'), 'paused')
  assert.equal(step('ACCOUNT_DISABLED'), 'disabled')
  assert.equal(step('PASSWORD_CHANGE_REQUIRED'), 'setup')
  assert.equal(step('UNAVAILABLE', 0), 'unavailable')
  assert.equal(step('INTERNAL_ERROR', 500), 'unavailable')
  assert.equal(step('FORBIDDEN', 403), 'refused')
  assert.equal(stepFor(new Error('anything else')), 'unavailable')
})

test('names the signed-in person for the side menu', () => {
  assert.deepEqual(describeUser(owner), { name: 'Kyle Zed', initial: 'K', subtitle: 'Super Admin' })
  assert.deepEqual(describeUser(admin), { name: 'ana', initial: 'A', subtitle: 'Admin' })
  assert.deepEqual(describeUser(verifier), { name: 'Bea Cruz', initial: 'B', subtitle: 'Verifier' })
})
