import assert from 'node:assert/strict'
import { test } from 'node:test'
import { IMPORT_MAX_BYTES, MEDIA_MAX_BYTES, validateUpload } from '../src/utils/upload.js'

test('exports limits matching the server configuration', () => {
  assert.equal(MEDIA_MAX_BYTES, 5 * 1024 * 1024)
  assert.equal(IMPORT_MAX_BYTES, 10 * 1024 * 1024)
})

test('accepts valid media and import files', () => {
  assert.equal(validateUpload({ name: 'leaf.jpg', size: 1024, type: 'image/jpeg' }, {
    maxBytes: MEDIA_MAX_BYTES,
    types: ['image/jpeg', 'image/png', 'image/webp'],
    extensions: ['.jpg', '.jpeg', '.png', '.webp'],
    label: 'picture',
  }), null)
  assert.equal(validateUpload({ name: 'sheet.xlsx', size: 2048, type: '' }, {
    maxBytes: IMPORT_MAX_BYTES,
    extensions: ['.xlsx', '.csv'],
    label: 'spreadsheet',
  }), null)
  assert.equal(validateUpload({ name: 'proof.pdf', size: 1024, type: 'application/pdf' }, {
    maxBytes: MEDIA_MAX_BYTES,
    types: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'],
    extensions: ['.pdf', '.jpg', '.jpeg', '.png', '.webp'],
    label: 'document',
  }), null)
})

test('rejects missing, oversized and wrong-type files', () => {
  const opts = {
    maxBytes: MEDIA_MAX_BYTES,
    types: ['image/jpeg', 'image/png', 'image/webp'],
    extensions: ['.jpg', '.jpeg', '.png', '.webp'],
    label: 'picture',
  }
  assert.match(validateUpload(null, opts), /choose/i)
  assert.match(validateUpload({ name: 'huge.png', size: MEDIA_MAX_BYTES + 1, type: 'image/png' }, opts), /5 MB/)
  assert.match(validateUpload({ name: 'notes.txt', size: 100, type: 'text/plain' }, opts), /picture/i)
  assert.match(validateUpload({ name: 'fake.png', size: 100, type: 'text/html' }, opts), /picture/i)
})
