import { execFileSync } from 'node:child_process'
import fs from 'node:fs'

const BRANCH_RE = /^(feat|fix|update|style|refactor|test|docs|chore)\/(web|backend|mobile|ci|all|docs)\/[a-z0-9][a-z0-9._-]*$/
const COMMIT_RE = /^(feat|fix|update|style|refactor|test|docs|chore)(\([a-z0-9._/-]+\))?!?: .{5,}$/
const AI_TRAILER_RE = /^Co-Authored-By:.*(claude|anthropic|copilot|openai|codex|chatgpt|gemini|cursor|antigravity)/im
const AI_FOOTER_RE = /Generated with.*(Claude|Codex|ChatGPT)/i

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

notes.push(`Mode: ${ctx.isPR ? 'GitHub Pull Request' : 'Local check'} | Branch: \`${ctx.branch || '(detached)'}\` | Base: \`${ctx.baseRef}\``)

// 1. Branch name format
if (!ctx.isPR && (ctx.branch === 'dev' || ctx.branch === 'main')) {
  notes.push(`Branch check skipped on \`${ctx.branch}\` in local mode.`)
} else if (!BRANCH_RE.test(ctx.branch)) {
  failures.push(
    `Branch name "${ctx.branch}" does not follow Syncra format: <type>/<platform>/<short-description> (types: feat, fix, update, style, refactor, test, docs, chore; platforms: web, backend, mobile, ci, all, docs).`,
  )
} else {
  notes.push(`Branch name OK: \`${ctx.branch}\``)
}

// 2. Commit message checks (non-merge commits in baseSha..headSha)
if (ctx.baseSha && ctx.headSha) {
  const rawLog = git(['log', '--no-merges', '--format=%H%x1f%s%x1f%b%x1e', `${ctx.baseSha}..${ctx.headSha}`], { allowFailure: true })
  if (typeof rawLog === 'string' && rawLog.trim()) {
    const entries = rawLog.split('\x1e').map(chunk => chunk.trim()).filter(Boolean)
    for (const entry of entries) {
      const [sha = '', subject = '', body = ''] = entry.split('\x1f')
      const shortSha = sha.slice(0, 7)
      if (!COMMIT_RE.test(subject)) {
        failures.push(`Commit ${shortSha} subject "${subject}" must follow Conventional Commits (<type>[optional scope]: <summary >= 5 chars>).`)
      }
      if (AI_TRAILER_RE.test(body)) {
        failures.push(`Commit ${shortSha} contains a disallowed AI Co-Authored-By trailer.`)
      }
    }
    notes.push(`Checked ${entries.length} non-merge commit(s).`)
  } else if (typeof rawLog === 'string') {
    notes.push('No non-merge commits ahead of base yet.')
  }
}

// 3. PR template completeness (CI PR events only)
if (ctx.isPR) {
  const missingHeadings = REQUIRED_PR_HEADINGS.filter(heading => !ctx.body.includes(heading))
  if (missingHeadings.length > 0) {
    failures.push(`PR description is missing required Syncra template heading(s): ${missingHeadings.join(', ')}.`)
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

// 5. Conflict markers & whitespace check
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
      }
    }
  }
}

// 6. High-collision shared-file & stale-branch advisory (non-blocking)
const touchedShared = changedFiles.filter(file => HIGH_COLLISION_FILES.includes(file))
if (touchedShared.length > 0) {
  warnings.push(
    `Touches high-collision shared file(s): ${touchedShared.map(f => `\`${f}\``).join(', ')}. Double-check shared routes/links, \`AccountMenu\`, and merge sync with \`dev\`.`,
  )
}

// 7. Server code changed with no test (non-blocking)
const SERVER_CODE_RE = /^server\/(?!tests\/|eslint\.config\.js$).+\.js$/
if (changedFiles.some(file => SERVER_CODE_RE.test(file)) && !changedFiles.some(file => file.startsWith('server/tests/'))) {
  warnings.push('Server code changed but no server test did. Add or change a test in `server/tests/`, or say in the PR why none is needed.')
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
