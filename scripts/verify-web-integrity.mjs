import fs from 'node:fs'
import path from 'node:path'

const requireDist = process.argv.includes('--require-dist')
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

// 3. Combined deployment rewrites in vercel.json
const vercelRaw = readText('vercel.json')
if (vercelRaw) {
  try {
    const vercel = JSON.parse(vercelRaw)
    const rewrites = Array.isArray(vercel.rewrites) ? vercel.rewrites : []
    for (const src of ['/admin', '/catalog', '/verification', '/verifier']) {
      const ok = rewrites.some(r => r.source === src && r.destination === '/staff.html')
      if (!ok) {
        failures.push(`vercel.json: missing rewrite ${src} -> /staff.html`)
      } else {
        checks.push(`vercel.json: rewrite ${src} -> /staff.html`)
      }
    }
  } catch (error) {
    failures.push(`vercel.json: invalid JSON (${error.message})`)
  }
}

// 4. Combined build bundle integrity (dist-web/)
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
    const hasJs = entries.some(name => name.endsWith('.js'))
    const hasCss = entries.some(name => name.endsWith('.css'))
    if (!hasJs) failures.push('dist-web/assets/ is missing a .js bundle')
    if (!hasCss) failures.push('dist-web/assets/ is missing a .css bundle')
    if (hasJs && hasCss) checks.push(`artifact OK: dist-web/assets/ (${entries.length} files)`)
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
console.log('PASS: All web route, shell, and bundle integrity checks passed.')
