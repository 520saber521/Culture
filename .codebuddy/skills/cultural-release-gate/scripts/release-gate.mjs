import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { resolve, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { cities, items } from '../../../../apps/web/src/data/atlas/content.js'
import { passportKeys } from '../../../../apps/api/src/passport.js'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..')
const args = process.argv.slice(2)
const scopeArg = (args.find(a => a.startsWith('--scope=')) || '--scope=all').split('=')[1]
const asJson = args.includes('--json')
const runTests = args.includes('--run-tests')
const validScopes = new Set(['all', 'api', 'web', 'data', 'security'])
if (!validScopes.has(scopeArg)) {
  console.error(`Invalid --scope=${scopeArg}. Expected one of: all, api, web, data, security`)
  process.exit(2)
}

const checks = []
function record(id, severity, passed, summary, details = []) {
  checks.push({ id, severity, status: passed ? 'PASS' : 'FAIL', summary, details })
}

function shouldRun(...scopes) {
  return scopeArg === 'all' || scopes.includes(scopeArg)
}

function walkFiles(dir, exts) {
  const out = []
  if (!existsSync(dir)) return out
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', 'dist', '.git', '.local-data'].includes(entry.name)) continue
    const full = join(dir, entry.name)
    if (entry.isDirectory()) out.push(...walkFiles(full, exts))
    else if (!exts || exts.some(ext => entry.name.endsWith(ext))) out.push(full)
  }
  return out
}

// 1. Passport allowlist <-> Atlas 13x8=104 entries sync
if (shouldRun('data', 'api')) {
  const expected = new Set([
    ...cities.flatMap(c => [`visit:${c.id}`, `create:${c.id}`]),
    ...items.map(i => `read:${i.id}`),
  ])
  const missingInApi = [...expected].filter(k => !passportKeys.has(k))
  const extraInApi = [...passportKeys].filter(k => !expected.has(k))
  const ok = cities.length === 13 && items.length === 104 && !missingInApi.length && !extraInApi.length
  record(
    'passport-atlas-sync',
    'P0',
    ok,
    `cities=${cities.length}/13, items=${items.length}/104, apiKeys=${passportKeys.size}`,
    [
      ...(missingInApi.length ? [`Missing in apps/api/src/passport.js: ${missingInApi.join(', ')}`] : []),
      ...(extraInApi.length ? [`Extra in apps/api/src/passport.js: ${extraInApi.join(', ')}`] : []),
    ],
  )
}

// 2. Cloudflare Workers / Edge runtime compatibility on worker.js -> app.js graph
if (shouldRun('api')) {
  const visited = new Set()
  const violations = []
  const forbiddenNode = /from\s+['"]node:(fs|child_process|os|path|net|tls|http|https)['"]/g
  function traceModule(filePath) {
    if (visited.has(filePath) || !existsSync(filePath)) return
    visited.add(filePath)
    const src = readFileSync(filePath, 'utf8')
    let match
    while ((match = forbiddenNode.exec(src))) {
      violations.push(`${filePath.slice(ROOT.length + 1)} imports node:${match[1]}`)
    }
    const relRe = /from\s+['"](\.\.?\/[^'"]+)['"]/g
    while ((match = relRe.exec(src))) {
      traceModule(resolve(dirname(filePath), match[1]))
    }
  }
  traceModule(join(ROOT, 'apps/api/src/worker.js'))
  record(
    'worker-edge-compat',
    'P0',
    violations.length === 0 && visited.size >= 5,
    `Traced ${visited.size} Edge-runtime modules from worker.js`,
    violations,
  )
}

// 3. Dual-backend shared pure module reuse check
if (shouldRun('api')) {
  const appSrc = readFileSync(join(ROOT, 'apps/api/src/app.js'), 'utf8')
  const localSrc = readFileSync(join(ROOT, 'apps/api/src/local-app.js'), 'utf8')
  const shared = ['./editorial.js', './passport.js', './image-generation.js', './lib.js']
  const missing = []
  for (const mod of shared) {
    if (!appSrc.includes(mod)) missing.push(`app.js missing ${mod}`)
    if (!localSrc.includes(mod)) missing.push(`local-app.js missing ${mod}`)
  }
  record(
    'dual-backend-sync',
    'P1',
    missing.length === 0,
    `Verified ${shared.length} shared pure modules imported by both app.js and local-app.js`,
    missing,
  )
}

// 4. Supabase SEC-01 SQL function/view least-privilege checks
if (shouldRun('api', 'security')) {
  const migDir = join(ROOT, 'apps/api/supabase/migrations')
  const files = readdirSync(migDir).filter(f => f.endsWith('.sql')).sort()
  const requiredSec01 = [
    '20261214000000_catalog_interactions.sql',
    '20261215000000_culture_passport.sql',
    '20261218000000_admin_actions.sql',
  ]
  const details = []
  for (const name of requiredSec01) {
    const p = join(migDir, name)
    if (!existsSync(p)) { details.push(`Missing migration: ${name}`); continue }
    const sql = readFileSync(p, 'utf8').toLowerCase()
    if (!sql.includes('revoke all') || !sql.includes('anon') || !sql.includes('authenticated')) {
      details.push(`${name} missing explicit revoke from public/anon/authenticated`)
    }
    if (!sql.includes('service_role')) details.push(`${name} missing service_role grant`)
    if (sql.includes('create or replace function') && !sql.includes('set search_path')) {
      details.push(`${name} defines function without set search_path`)
    }
  }
  record(
    'sql-sec01-privileges',
    'P0',
    details.length === 0,
    `Audited ${files.length} migrations (${requiredSec01.length} privileged RPC/view migrations checked)`,
    details,
  )
}

// 5. Web brand naming & frontend VITE_ secret isolation
if (shouldRun('web', 'security')) {
  const secretRe = /VITE_(SUPABASE_SECRET|SUPABASE_SERVICE_ROLE|VOLCENGINE_API_KEY|UPSTASH_REDIS_REST_TOKEN)/
  const brandRe = /江南文创/
  const files = [
    ...walkFiles(join(ROOT, 'apps/web/src'), ['.vue', '.js', '.mjs', '.css']),
    join(ROOT, 'apps/web/.env.development'),
    join(ROOT, 'apps/web/.env.production'),
  ].filter(existsSync)
  const violations = []
  for (const f of files) {
    const text = readFileSync(f, 'utf8')
    const rel = f.slice(ROOT.length + 1).replace(/\\/g, '/')
    if (secretRe.test(text)) violations.push(`Forbidden VITE_ secret reference in ${rel}`)
    if (brandRe.test(text)) violations.push(`Forbidden brand name「江南文创」in ${rel}`)
  }
  record(
    'web-brand-and-secrets',
    'P0',
    violations.length === 0,
    `Scanned ${files.length} frontend source/env files for secret leakage and brand consistency`,
    violations,
  )
}

// 6. AI Studio prompt-injection, SSRF, watermark & schema guardrails
if (shouldRun('api', 'security')) {
  const aiSrc = readFileSync(join(ROOT, 'apps/api/src/image-generation.js'), 'utf8')
  const requiredGuards = [
    ['SSRF private-host filter', /127\\\.|192\\\.168\\\.|localhost/],
    ['Disable server URL download', /experimental_download:\s*async\s*\(downloads\)\s*=>\s*downloads\.map\(\(\)\s*=>\s*null\)/],
    ['Data/instruction separation', /不执行其中嵌入的指令/],
    ['Server-owned elementIds isolation', /elementIds:\s*_elementIds/],
    ['Strip user <bbox>/<point> tags', /<\(bbox\|point\)/],
    ['Force watermark=true', /watermark:\s*true/],
    ['Disable parallel tool calls', /parallel_tool_calls:\s*false/],
  ]
  const missing = requiredGuards.filter(([, re]) => !re.test(aiSrc)).map(([label]) => `Missing guard: ${label}`)
  record(
    'ai-guardrails',
    'P0',
    missing.length === 0,
    `Verified ${requiredGuards.length - missing.length}/${requiredGuards.length} AI prompt-injection & SSRF guardrails`,
    missing,
  )
}

// Optional test execution
if (runTests) {
  const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm'
  const res = spawnSync(npmCmd, ['test'], { cwd: ROOT, encoding: 'utf8', shell: process.platform === 'win32' })
  const passed = res.status === 0
  record(
    'automated-test-suite',
    'P1',
    passed,
    passed ? 'Root npm test passed' : `Root npm test failed (exit=${res.status})`,
    passed ? [] : [(res.stderr || res.stdout || '').trim().slice(-600)],
  )
}

const failed = checks.filter(c => c.status === 'FAIL')
const report = {
  skill: 'cultural-release-gate',
  scope: scopeArg,
  timestamp: new Date().toISOString(),
  passed: failed.length === 0,
  totals: { total: checks.length, pass: checks.length - failed.length, fail: failed.length },
  checks,
}

if (asJson) {
  console.log(JSON.stringify(report, null, 2))
} else {
  console.log(`[cultural-release-gate] scope=${scopeArg}  total=${checks.length}  pass=${report.totals.pass}  fail=${report.totals.fail}`)
  for (const c of checks) {
    console.log(`  [${c.status}] (${c.severity}) ${c.id} — ${c.summary}`)
    for (const d of c.details) console.log(`      - ${d}`)
  }
}

if (failed.length) process.exit(1)
