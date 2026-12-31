import fs from 'node:fs'
import path from 'node:path'

const requireDist = process.argv.includes('--require-dist')
const MAX_JS_CHUNK_BYTES = 350 * 1024
const MAX_CSS_CHUNK_BYTES = 35 * 1024
const failures = []
const checks = []

function readText(relPath) {
  if (!fs.existsSync(relPath)) {
    failures.push(`Missing required file: ${relPath}`)
    return ''
  }
  return fs.readFileSync(relPath, 'utf8')
}

function assertIncludes(relPath, content, needle, description) {
  if (!content) return
  if (!content.includes(needle)) {
    failures.push(`${relPath}: missing ${description} (${JSON.stringify(needle)})`)
  } else {
    checks.push(`${relPath}: ${description}`)
  }
}

// 1. Core staff portal routes in client/src/App.jsx
const appJsx = readText('client/src/App.jsx')
const requiredRoutes = [
  '/admin',
  '/catalog',
  '/catalog/new',
  '/admin/sources',
  '/admin/texts',
  '/admin/accounts/*',
  '/super-admin/accounts/*',
  '/verification/*',
  '/admin/access/:step',
  '/verification/access/:step',
]
for (const route of requiredRoutes) {
  assertIncludes('client/src/App.jsx', appJsx, `path="${route}"`, `route ${route}`)
}

// 2. Shared shell & AccountMenu invariants
const staffShell = readText('client/src/components/StaffShell.jsx')
assertIncludes('client/src/components/StaffShell.jsx', staffShell, 'AccountMenu', 'AccountMenu integration')
assertIncludes('client/src/components/StaffShell.jsx', staffShell, 'profileTo="/admin/accounts/me"', 'My account link')

const verifierShell = readText('client/src/pages/verifier/VerifierShell.jsx')
assertIncludes('client/src/pages/verifier/VerifierShell.jsx', verifierShell, 'AccountMenu', 'AccountMenu integration')
assertIncludes('client/src/pages/verifier/VerifierShell.jsx', verifierShell, 'profileTo="/verification/profile"', 'My profile link')

const accountMenu = readText('client/src/components/AccountMenu.jsx')
assertIncludes('client/src/components/AccountMenu.jsx', accountMenu, 'useSignOutDialog', 'shared sign-out dialog hook')
assertIncludes('client/src/components/AccountMenu.jsx', accountMenu, 'profileTo', 'optional profile/account link prop')
assertIncludes('client/src/components/AccountMenu.jsx', accountMenu, 'Sign out', 'Sign out menu action')

// 3. Combined deployment rewrites & security headers in vercel.json
const vercelRaw = readText('vercel.json')
if (vercelRaw) {
  try {
    const vercel = JSON.parse(vercelRaw)
    const rewrites = Array.isArray(vercel.rewrites) ? vercel.rewrites : []
    for (const src of ['/admin', '/catalog', '/verification', '/verifier']) {
      const ok = rewrites.some(r => r.source === src && r.destination === '/staff')
      if (!ok) {
        failures.push(`vercel.json: missing rewrite ${src} -> /staff`)
      } else {
        checks.push(`vercel.json: rewrite ${src} -> /staff`)
      }
    }

    const allHeaders = (Array.isArray(vercel.headers) ? vercel.headers : [])
      .flatMap(rule => Array.isArray(rule.headers) ? rule.headers : [])
    const headerMap = new Map(allHeaders.map(h => [String(h.key).toLowerCase(), String(h.value)]))
    const requiredHeaders = [
      ['x-content-type-options', 'nosniff'],
      ['x-frame-options', 'DENY'],
      ['referrer-policy', 'strict-origin-when-cross-origin'],
      ['permissions-policy', 'camera=()'],
    ]
    for (const [key, expected] of requiredHeaders) {
      const actual = headerMap.get(key)
      if (!actual || !actual.includes(expected)) {
        failures.push(`vercel.json: missing or invalid security header ${key} (expected to contain ${expected})`)
      } else {
        checks.push(`vercel.json: security header ${key}`)
      }
    }
  } catch (error) {
    failures.push(`vercel.json: invalid JSON (${error.message})`)
  }
}

// 4. public-site unused runtime dependencies check
const publicPkgRaw = readText('public-site/package.json')
if (publicPkgRaw && fs.existsSync('public-site/app')) {
  const pkg = JSON.parse(publicPkgRaw)
  const appText = fs.readdirSync('public-site/app', { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile() && /\.(ts|tsx|css)$/.test(entry.name))
    .map(entry => fs.readFileSync(path.join(entry.parentPath ?? entry.path, entry.name), 'utf8'))
    .join('\n')
  const skip = new Set(['react', 'react-dom', 'next'])
  const unused = Object.keys(pkg.dependencies ?? {})
    .filter(dep => !skip.has(dep) && !appText.includes(dep))
  if (unused.length > 0) {
    failures.push(`public-site/package.json: unused runtime dependency(ies): ${unused.join(', ')}`)
  } else {
    checks.push('public-site/package.json: all runtime dependencies used')
  }
}

// 5. Combined build bundle integrity & size budgets (dist-web/)
const distRoot = 'dist-web'
const shouldCheckDist = requireDist || fs.existsSync(distRoot)
if (shouldCheckDist) {
  const requiredHtml = [
    ['dist-web/index.html'],
    ['dist-web/staff.html'],
    ['dist-web/plants.html', 'dist-web/plants/index.html'],
    ['dist-web/map.html', 'dist-web/map/index.html'],
    ['dist-web/scan.html', 'dist-web/scan/index.html'],
  ]
  for (const candidates of requiredHtml) {
    const matched = candidates.find(file => fs.existsSync(file) && fs.statSync(file).size > 0)
    if (!matched) {
      failures.push(`Missing or empty build artifact: ${candidates.join(' or ')}`)
    } else {
      checks.push(`artifact OK: ${matched}`)
    }
  }

  const assetsDir = path.join(distRoot, 'assets')
  if (!fs.existsSync(assetsDir)) {
    failures.push('Missing dist-web/assets/ directory')
  } else {
    const entries = fs.readdirSync(assetsDir)
    const jsFiles = entries.filter(name => name.endsWith('.js'))
    const cssFiles = entries.filter(name => name.endsWith('.css'))
    if (!jsFiles.length) failures.push('dist-web/assets/ is missing a .js bundle')
    if (!cssFiles.length) failures.push('dist-web/assets/ is missing a .css bundle')
    if (jsFiles.length && cssFiles.length) {
      checks.push(`artifact OK: dist-web/assets/ (${entries.length} files)`)

      const maxJs = jsFiles
        .map(name => ({ name, size: fs.statSync(path.join(assetsDir, name)).size }))
        .sort((a, b) => b.size - a.size)[0]
      if (maxJs.size > MAX_JS_CHUNK_BYTES) {
        failures.push(`JS bundle budget exceeded: ${maxJs.name} is ${(maxJs.size / 1024).toFixed(1)} kB (limit: 350.0 kB)`)
      } else {
        checks.push(`JS chunk budget OK: ${maxJs.name} (${(maxJs.size / 1024).toFixed(1)} kB <= 350.0 kB)`)
      }

      const maxCss = cssFiles
        .map(name => ({ name, size: fs.statSync(path.join(assetsDir, name)).size }))
        .sort((a, b) => b.size - a.size)[0]
      if (maxCss.size > MAX_CSS_CHUNK_BYTES) {
        failures.push(`CSS bundle budget exceeded: ${maxCss.name} is ${(maxCss.size / 1024).toFixed(1)} kB (limit: 35.0 kB)`)
      } else {
        checks.push(`CSS chunk budget OK: ${maxCss.name} (${(maxCss.size / 1024).toFixed(1)} kB <= 35.0 kB)`)
      }
    }
  }
} else {
  console.log('INFO: dist-web/ not present locally; skipped bundle artifact check (run with --require-dist after npm run build:web).')
}

console.log('=== Web Integrity Verification ===')
console.log(`Checked ${checks.length} invariant(s).`)
for (const failure of failures) console.error(`FAIL: ${failure}`)

if (failures.length > 0) {
  process.exit(1)
}
console.log('PASS: All web route, shell, security header, dependency, and bundle budget checks passed.')
