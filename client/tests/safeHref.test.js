import assert from 'node:assert/strict'
import { test } from 'node:test'
import { safeHref } from '../src/utils/safeHref.js'

test('allows http and https URLs', () => {
  assert.equal(safeHref('https://example.com/path?a=1'), 'https://example.com/path?a=1')
  assert.equal(safeHref('  http://example.org/doc  '), 'http://example.org/doc')
  assert.equal(safeHref('HTTPS://EXAMPLE.COM'), 'HTTPS://EXAMPLE.COM')
})

test('blocks dangerous, empty and non-string URLs', () => {
  for (const bad of ['', '   ', null, undefined, 42, 'javascript:alert(1)', 'JAVASCRIPT:void(0)', 'data:text/html,<script>', 'vbscript:msgbox(1)', '//evil.com/x', 'httpfoo://bar']) {
    assert.equal(safeHref(bad), null, String(bad))
  }
})

test('allows relative /api/ paths only when opted in', () => {
  assert.equal(safeHref('/api/media/123'), null)
  assert.equal(safeHref('/api/media/123', { allowRelativeApi: true }), '/api/media/123')
  assert.equal(safeHref('/other/path', { allowRelativeApi: true }), null)
  assert.equal(safeHref('//evil.com/api/media/1', { allowRelativeApi: true }), null)
})
