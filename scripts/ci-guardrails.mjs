import { execFileSync } from 'node:child_process'
import fs from 'node:fs'

const BRANCH_RE = /^(feat|fix|update|style|refactor|test|docs|chore)\/(web|backend|mobile|ci|all|docs)\/[a-z0-9][a-z0-9._-]*$/
const COMMIT_RE = /^(feat|fix|update|style|refactor|test|docs|chore)(\([a-z0-9._/-]+\))?!?: .{5,}$/
const AI_TRAILER_RE = /^Co-Authored-By:.*(claude|anthropic|copilot|openai|codex|chatgpt|gemini|cursor|antigravity)/im
const AI_FOOTER_RE = /Generated with.*(Claude|Codex|ChatGPT|Gemini)/i

const SECRET_PATTERNS = [
  { label: 'MongoDB Atlas URI', re: /mongodb\+srv:\/\/[^\s'"]+/i },
  { label: 'Private key block', re: /-----BEGIN (RSA |OPENSSH |EC |)?PRIVATE KEY-----/ },
  { label: 'GitHub personal token', re: /\bghp_[A-Za-z0-9]{20,}\b/ },
  { label: 'Google API key', re: /\bAIza[0-9A-Za-z_-]{20,}\b/ },
  { label: 'OpenAI/Anthropic-style key', re: /\bsk-[A-Za-z0-9_-]{20,}\b/ },
]

const REQUIRED_PR_HEADINGS = [
  '## Description',
  '## How is it tested?',
  '## Dependencies',
  '## Notes',
  '## Blockers',
  '## Checklist',
]

const FORBIDDEN_FILE_RULES = [
  { label: 'environment secret file (.env)', re: /(^|\/)\.env($|\.(?!example$))/i },
  { label: 'private key / certificate file', re: /\.(pem|key|p12|pfx)$/i },
  { label: 'SSH private key', re: /(^|\/)id_rsa/i },
  { label: 'node_modules artifact', re: /(^|\/)node_modules\// },
  { label: 'build output (dist-web/)', re: /^dist-web\// },
  { label: 'local upload artifact (server/uploads/)', re: /^server\/uploads\// },
  { label: 'local audit report (docs/audits/)', re: /^docs\/audits\// },
  { label: 'local test database (.local-test/)', re: /^\.local-test\// },
]

const HIGH_COLLISION_FILES = [
  'client/src/App.jsx',
  'client/src/components/StaffShell.jsx',
  'client/src/pages/verifier/VerifierShell.jsx',
  'client/src/components/AccountMenu.jsx',
  'client/src/components/staff.css',
  'LOG.md',
  'CODEMAP.md',
]

const CONFLICT_START = '<'.repeat(7) + ' '
const CONFLICT_MID = '='.repeat(7)
const CONFLICT_END = '>'.repeat(7) + ' '

function git(args, { allowFailure = false } = {}) {
  try {
    return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trimEnd()
  } catch (error) {
    if (allowFailure) {
      return {
        failed: true,
        stdout: (error.stdout || '').toString(),
        stderr: (error.stderr || '').toString(),
      }
    }
    throw error
  }
}

function sectionBody(markdown, heading) {
  const index = markdown.indexOf(heading)
  if (index < 0) return ''
  const after = markdown.slice(index + heading.length)
  const nextHeading = after.search(/\r?\n## /)
  return (nextHeading < 0 ? after : after.slice(0, nextHeading)).trim()
}

function loadContext() {
  const eventPath = process.env.GITHUB_EVENT_PATH
  if (eventPath && fs.existsSync(eventPath)) {
    const event = JSON.parse(fs.readFileSync(eventPath, 'utf8'))
    if (event.pull_request) {
      return {
        isPR: true,
        branch: event.pull_request.head.ref,
        baseRef: event.pull_request.base.ref,
        baseSha: event.pull_request.base.sha,
        headSha: event.pull_request.head.sha,
        body: event.pull_request.body || '',
      }
    }
  }

  const branch = git(['branch', '--show-current'])
  const headSha = git(['rev-parse', 'HEAD'])
  const mergeBase = git(['merge-base', 'origin/dev', headSha], { allowFailure: true })
  const baseSha = typeof mergeBase === 'string' && mergeBase ? mergeBase : git(['rev-parse', 'origin/dev'], { allowFailure: true })
  return {
    isPR: false,
    branch,
    baseRef: 'dev',
    baseSha: typeof baseSha === 'string' ? baseSha : '',
    headSha,
    body: '',
  }
}

const failures = []
const warnings = []
const notes = []
const ctx = loadContext()
const isReleasePR = ctx.baseRef === 'main' && ctx.branch === 'dev'

notes.push(`Mode: ${ctx.isPR ? 'GitHub Pull Request' : 'Local check'} | Branch: \`${ctx.branch || '(detached)'}\` | Base: \`${ctx.baseRef}\``)

// 1. Branch name format (release PRs from dev -> main are allowed)
if (isReleasePR) {
  notes.push('Release PR (`dev` -> `main`): branch naming check satisfied.')
} else if (!ctx.isPR && (ctx.branch === 'dev' || ctx.branch === 'main')) {
  notes.push(`Branch check skipped on \`${ctx.branch}\` in local mode.`)
} else if (!BRANCH_RE.test(ctx.branch)) {
  failures.push(
    `Branch name "${ctx.branch}" does not follow Syncra format: <type>/<platform>/<short-description> (types: feat, fix, update, style, refactor, test, docs, chore; platforms: web, backend, mobile, ci, all, docs).`,
  )
} else {
  notes.push(`Branch name OK: \`${ctx.branch}\``)
}

// 2. Commit message checks (non-merge commits in baseSha..headSha)
let hasCommits = false
if (ctx.baseSha && ctx.headSha) {
  const rawLog = git(['log', '--no-merges', '--format=%H%x1f%s%x1f%b%x1e', `${ctx.baseSha}..${ctx.headSha}`], { allowFailure: true })
  if (typeof rawLog === 'string' && rawLog.trim()) {
    hasCommits = true
    const entries = rawLog.split('\x1e').map(chunk => chunk.trim()).filter(Boolean)
    for (const entry of entries) {
      const [sha = '', subject = '', body = ''] = entry.split('\x1f')
      const shortSha = sha.slice(0, 7)
      if (!COMMIT_RE.test(subject)) {
        failures.push(`Commit ${shortSha} subject "${subject}" must follow Conventional Commits (<type>[optional scope]: <summary >= 5 chars>).`)
      }
      if (AI_TRAILER_RE.test(body) || AI_FOOTER_RE.test(subject) || AI_FOOTER_RE.test(body)) {
        failures.push(`Commit ${shortSha} contains a disallowed AI attribution trailer or footer.`)
      }
    }
    notes.push(`Checked ${entries.length} non-merge commit(s).`)
  } else if (typeof rawLog === 'string') {
    notes.push('No non-merge commits ahead of base yet.')
  }
}

// 3. PR template completeness & checklist (CI PR events only)
if (ctx.isPR) {
  const missingHeadings = REQUIRED_PR_HEADINGS.filter(heading => !ctx.body.includes(heading))
  if (missingHeadings.length > 0) {
    failures.push(`PR description is missing required Syncra template heading(s): ${missingHeadings.join(', ')}.`)
  }
  const testedBody = sectionBody(ctx.body, '## How is it tested?')
  if (ctx.body.includes('## How is it tested?') && testedBody.length < 10) {
    failures.push('PR section "## How is it tested?" must explain how the change was verified (>= 10 characters).')
  }
  const checklistBody = sectionBody(ctx.body, '## Checklist')
  if (ctx.body.includes('## Checklist') && /^-\s*\[\s\]/m.test(checklistBody)) {
    failures.push('PR section "## Checklist" still has unchecked item(s) (`- [ ]`). Complete all checks before merging.')
  }
  if (AI_TRAILER_RE.test(ctx.body) || AI_FOOTER_RE.test(ctx.body)) {
    failures.push('PR description contains a disallowed AI attribution trailer or footer.')
  }
  if (missingHeadings.length === 0) {
    notes.push('PR template headings OK.')
  }
}

// 4. Forbidden files & secrets guard
let changedFiles = []
if (ctx.baseSha && ctx.headSha) {
  const diffFiles = git(['diff', '--name-only', '--diff-filter=ACMR', `${ctx.baseSha}..${ctx.headSha}`], { allowFailure: true })
  if (typeof diffFiles === 'string' && diffFiles.trim()) {
    changedFiles = diffFiles.split(/\r?\n/).map(f => f.trim()).filter(Boolean)
  }
}

for (const file of changedFiles) {
  for (const rule of FORBIDDEN_FILE_RULES) {
    if (rule.re.test(file)) {
      failures.push(`Forbidden file changed: "${file}" (${rule.label}).`)
    }
  }
}

// 5. Conflict markers, whitespace, secret content scan & LOG.md attribution check
if (ctx.baseSha && ctx.headSha) {
  const wsCheck = git(['diff', '--check', `${ctx.baseSha}..${ctx.headSha}`], { allowFailure: true })
  if (wsCheck && typeof wsCheck === 'object' && wsCheck.failed) {
    const detail = (wsCheck.stdout || wsCheck.stderr || '').trim().split(/\r?\n/).slice(0, 12).join('\n  ')
    failures.push(`Whitespace or conflict formatting check failed (\`git diff --check\`):\n  ${detail}`)
  }

  const diffPatch = git(['diff', '-U0', `${ctx.baseSha}..${ctx.headSha}`], { allowFailure: true })
  if (typeof diffPatch === 'string' && diffPatch) {
    let currentFile = ''
    for (const line of diffPatch.split(/\r?\n/)) {
      if (line.startsWith('+++ b/')) {
        currentFile = line.slice(6)
        continue
      }
      if (currentFile === 'scripts/ci-guardrails.mjs') continue
      if (line.startsWith('+') && !line.startsWith('+++')) {
        const content = line.slice(1)
        if (content.startsWith(CONFLICT_START) || content === CONFLICT_MID || content.startsWith(CONFLICT_END)) {
          failures.push(`Unresolved merge conflict marker found in "${currentFile}": ${content}`)
        }
        if (currentFile === 'LOG.md' && (AI_TRAILER_RE.test(content) || AI_FOOTER_RE.test(content))) {
          failures.push(`Disallowed AI attribution found in LOG.md: ${content}`)
        }
        if (!currentFile.endsWith('.md')) {
          for (const rule of SECRET_PATTERNS) {
            if (rule.re.test(content)) {
              failures.push(`Possible secret detected in "${currentFile}" (${rule.label}). Remove it immediately and rotate if real.`)
            }
          }
        }
      }
    }
  }
}

// 6. Zero-skip blocking rules: missing tests and missing LOG.md on code changes
if (!isReleasePR && (ctx.isPR || hasCommits)) {
  const SERVER_CODE_RE = /^server\/(?!tests\/|eslint\.config\.js$).+\.js$/
  const CLIENT_CODE_RE = /^client\/src\/.+\.(js|jsx)$/
  const PUBLIC_CODE_RE = /^public-site\/app\/.+\.(ts|tsx)$/
  const ANY_CODE_RE = /^(server|client|public-site|scripts|\.github)\//

  if (changedFiles.some(file => SERVER_CODE_RE.test(file)) && !changedFiles.some(file => file.startsWith('server/tests/'))) {
    failures.push('Server code changed with no test change in `server/tests/`. Add or update a server test before merging.')
  }
  if (changedFiles.some(file => CLIENT_CODE_RE.test(file)) && !changedFiles.some(file => file.startsWith('client/tests/'))) {
    failures.push('Client code changed with no test change in `client/tests/`. Add or update a client test before merging.')
  }
  if (changedFiles.some(file => PUBLIC_CODE_RE.test(file)) && !changedFiles.some(file => file.startsWith('public-site/tests/'))) {
    failures.push('Public site code changed with no test change in `public-site/tests/`. Add or update a public-site test before merging.')
  }
  if (changedFiles.some(file => ANY_CODE_RE.test(file)) && !changedFiles.includes('LOG.md')) {
    failures.push('Code, scripts, or CI changed without updating `LOG.md`. Add an entry under "## Changelog Entries".')
  }
}

// 7. High-collision shared-file & stale-branch advisory (non-blocking)
const touchedShared = changedFiles.filter(file => HIGH_COLLISION_FILES.includes(file))
if (touchedShared.length > 0) {
  warnings.push(
    `Touches high-collision shared file(s): ${touchedShared.map(f => `\`${f}\``).join(', ')}. Double-check shared routes/links, \`AccountMenu\`, and merge sync with \`dev\`.`,
  )
}

if (ctx.headSha) {
  const behindRaw = git(['rev-list', '--count', `${ctx.headSha}..origin/${ctx.baseRef}`], { allowFailure: true })
  if (typeof behindRaw === 'string' && /^\d+$/.test(behindRaw.trim())) {
    const behind = Number(behindRaw.trim())
    if (behind > 0) {
      warnings.push(
        `Branch is behind \`origin/${ctx.baseRef}\` by ${behind} commit(s). Consider running \`git pull origin ${ctx.baseRef}\` before merging to avoid conflicts.`,
      )
    }
  }
}

// Output report
console.log('=== Syncra CI Guardrails ===')
for (const note of notes) console.log(`INFO: ${note}`)
for (const warning of warnings) console.log(`WARN: ${warning}`)
for (const failure of failures) console.error(`FAIL: ${failure}`)

if (process.env.GITHUB_STEP_SUMMARY) {
  const lines = ['### Syncra CI Guardrails', '']
  if (failures.length === 0) {
    lines.push('- Status: **PASS**')
  } else {
    lines.push(`- Status: **FAIL** (${failures.length} issue(s))`)
  }
  for (const warning of warnings) lines.push(`- **Advisory:** ${warning}`)
  for (const failure of failures) lines.push(`- **Error:** ${failure}`)
  lines.push('')
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${lines.join('\n')}\n`)
}

if (failures.length > 0) {
  process.exit(1)
}
console.log('PASS: All blocking PR & repository guardrails passed.')
