import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const clientRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const srcRoot = path.join(clientRoot, 'src')

function walk(dir, filter = () => true) {
  const results = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) results.push(...walk(full, filter))
    else if (filter(full)) results.push(full)
  }
  return results
}

const rel = full => path.relative(clientRoot, full).replaceAll('\\', '/')
const codeFiles = walk(srcRoot, file => /\.(js|jsx)$/.test(file))
const allSrcText = walk(srcRoot, file => /\.(js|jsx|css)$/.test(file))
  .map(file => fs.readFileSync(file, 'utf8'))
  .join('\n')

test('App.jsx lazy-loads every page component', () => {
  const app = fs.readFileSync(path.join(srcRoot, 'App.jsx'), 'utf8')
  const staticPageImports = app.match(/^import\s+.+from\s+['"]\.\/(pages\/|components\/StaffAccess)/gm) ?? []
  assert.deepEqual(staticPageImports, [], `Static page imports found in App.jsx: ${staticPageImports.join(', ')}`)
})

test('main.jsx loads staff.css globally so lazy sign-in screens stay styled (E2E-01)', () => {
  const main = fs.readFileSync(path.join(srcRoot, 'main.jsx'), 'utf8')
  assert.match(main, /import\s+['"]\.\/components\/staff\.css['"]/)
})

test('all client runtime dependencies are imported in src/', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(clientRoot, 'package.json'), 'utf8'))
  const skip = new Set(['react', 'react-dom', '@emotion/react', '@emotion/styled'])
  const unused = Object.keys(pkg.dependencies ?? {})
    .filter(dep => !skip.has(dep) && !allSrcText.includes(dep))
  assert.deepEqual(unused, [], `Unused client dependencies: ${unused.join(', ')}`)
})

test('client assets are all referenced, deduplicated and under 500 kB', () => {
  const assetsRoot = path.join(srcRoot, 'assets')
  const assets = walk(assetsRoot)
  const hashes = new Map()
  const problems = []

  for (const asset of assets) {
    const name = path.basename(asset)
    const size = fs.statSync(asset).size
    if (size > 500 * 1024) problems.push(`${rel(asset)} exceeds 500 kB (${Math.round(size / 1024)} kB)`)
    if (!allSrcText.includes(name)) problems.push(`Unreferenced asset: ${rel(asset)}`)
    const hash = createHash('sha256').update(fs.readFileSync(asset)).digest('hex')
    if (hashes.has(hash)) problems.push(`Duplicate asset: ${rel(asset)} === ${hashes.get(hash)}`)
    else hashes.set(hash, rel(asset))
  }
  assert.deepEqual(problems, [], problems.join('\n'))
})

test('live search screens debounce search inputs with useDebouncedValue', () => {
  const liveFiles = codeFiles.filter(file => file.endsWith('Live.jsx'))
  const missing = liveFiles
    .filter(file => {
      const text = fs.readFileSync(file, 'utf8')
      return text.includes('type="search"') && !text.includes('useDebouncedValue')
    })
    .map(rel)
  assert.deepEqual(missing, [], `Live search screens missing useDebouncedValue: ${missing.join(', ')}`)
})

test('blocks unsafe DOM sinks and unguarded target=_blank links in client/src/', () => {
  const problems = []
  const unsafeSinkRe = /\b(dangerouslySetInnerHTML|innerHTML|outerHTML|document\.write|eval\(|new Function)/
  for (const file of codeFiles) {
    const text = fs.readFileSync(file, 'utf8')
    if (unsafeSinkRe.test(text)) problems.push(`Unsafe DOM sink in ${rel(file)}`)
    for (const match of text.matchAll(/target="_blank"[^>]{0,120}/g)) {
      if (!match[0].includes('noopener') || !match[0].includes('noreferrer')) {
        problems.push(`target="_blank" missing rel="noopener noreferrer" in ${rel(file)}: ${match[0]}`)
      }
    }
  }
  assert.deepEqual(problems, [], problems.join('\n'))
})

test('live screens use safeHref, 1-based pagination, errorText/errorLines and no browser storage', () => {
  const liveFiles = codeFiles.filter(file => file.endsWith('Live.jsx'))
  const problems = []
  for (const file of liveFiles) {
    const text = fs.readFileSync(file, 'utf8')
    if (/\b(localStorage|sessionStorage)\b/.test(text)) problems.push(`Browser storage used in ${rel(file)}`)
    if (/const\s+\[page,\s*setPage\]\s*=\s*useState\(0\)/.test(text)) problems.push(`0-based pagination in ${rel(file)}`)
    if (/\b(error|caught|err)\.message\b/.test(text)) problems.push(`Raw .message error text in ${rel(file)}`)
    if (/href=\{(?!`#|'#)/.test(text) && !text.includes('safeHref')) problems.push(`Dynamic href without safeHref in ${rel(file)}`)
  }
  assert.deepEqual(problems, [], problems.join('\n'))
})

test('service files encode dynamic path parameters and avoid browser storage', () => {
  const serviceFiles = walk(path.join(srcRoot, 'services'), file => file.endsWith('.js'))
  const problems = []
  for (const file of serviceFiles) {
    const text = fs.readFileSync(file, 'utf8')
    if (path.basename(file) !== 'index.js' && /\b(localStorage|sessionStorage)\b/.test(text)) {
      problems.push(`Browser storage used in ${rel(file)}`)
    }
    if (file.endsWith('.service.js')) {
      for (const match of text.matchAll(/`[^`]*\$\{(id|plantId|reviewId|version)\}[^`]*`/g)) {
        if (!match[0].includes('seg(') && !match[0].includes('encodeURIComponent(')) {
          problems.push(`Unencoded path param in ${rel(file)}: ${match[0]}`)
        }
      }
    }
  }
  assert.deepEqual(problems, [], problems.join('\n'))
})

test('staff portal uses GeoFlora favicon and has no Vite dark-mode starter flash', () => {
  const indexHtml = fs.readFileSync(path.join(clientRoot, 'index.html'), 'utf8')
  const indexCss = fs.readFileSync(path.join(srcRoot, 'index.css'), 'utf8')
  assert.match(indexHtml, /href="\/favicon\.png"/)
  assert.equal(fs.existsSync(path.join(clientRoot, 'public', 'favicon.png')), true)
  assert.equal(fs.existsSync(path.join(clientRoot, 'public', 'favicon.svg')), false)
  assert.doesNotMatch(indexCss, /prefers-color-scheme:\s*dark|#16171d|#aa3bff/)
})

test('workflowUi imports workflow.css so lazy routes stay styled on direct refresh', () => {
  const workflowUi = fs.readFileSync(path.join(srcRoot, 'pages', 'admin-workflow', 'workflowUi.jsx'), 'utf8')
  assert.match(workflowUi, /import\s+['"]\.\/workflow\.css['"]/)
})
