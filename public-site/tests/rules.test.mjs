import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const siteRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const appRoot = path.join(siteRoot, 'app')

function walk(dir) {
  const results = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) results.push(...walk(full))
    else if (/\.(ts|tsx)$/.test(entry.name)) results.push(full)
  }
  return results
}

const files = walk(appRoot)
const rel = full => path.relative(siteRoot, full).replaceAll('\\', '/')

test('public-site app code has no console, alert, eval, or unsafe DOM sinks except static QR SVG', () => {
  const problems = []
  for (const file of files) {
    const text = fs.readFileSync(file, 'utf8')
    if (/\bconsole\.(log|warn|error|debug)\b/.test(text)) problems.push(`console call in ${rel(file)}`)
    if (/\bwindow\.(alert|confirm|prompt)\b/.test(text)) problems.push(`dialog call in ${rel(file)}`)
    if (/\b(eval\(|new Function|innerHTML|outerHTML|document\.write)\b/.test(text)) problems.push(`unsafe sink in ${rel(file)}`)
    if (text.includes('dangerouslySetInnerHTML') && !rel(file).endsWith('store-options.tsx')) {
      problems.push(`unexpected dangerouslySetInnerHTML in ${rel(file)}`)
    }
  }
  assert.deepEqual(problems, [], problems.join('\n'))
})

test('live-plant.tsx guards external source links with safeHref', () => {
  const file = path.join(appRoot, '(explore)', 'plants', 'view', 'live-plant.tsx')
  const text = fs.readFileSync(file, 'utf8')
  assert.match(text, /\bsafeHref\b/)
  assert.doesNotMatch(text, /\.startsWith\(["']http["']\)/)
})
