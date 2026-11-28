import { randomBytes, randomUUID } from 'node:crypto'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { hashPassword } from 'better-auth/crypto'

const root = fileURLToPath(new URL('../', import.meta.url))
const configPath = join(root, '.void-wrangler.jsonc')
const config = JSON.parse(await (await import('node:fs/promises')).readFile(configPath, 'utf8'))
const origin = 'https://saroj-portfolio-staging.sarox14.workers.dev'

if (config.name !== 'saroj-portfolio-staging'
  || config.workers_dev !== true
  || (config.routes?.length ?? 0) !== 0
  || config.d1_databases?.length) {
  throw new Error('Staging auth smoke test refused to run: generated config is not isolated staging.')
}
if (!process.env.STAGING_DATABASE_URL) throw new Error('Set STAGING_DATABASE_URL to the isolated staging PostgreSQL database before running the auth smoke test.')

function sqlQuote(value) {
  return `'${String(value).replaceAll(/'/g, '\u0027\u0027')}'`
}

function runVoid(args) {
  const executable = join(root, 'node_modules', '.bin', process.platform === 'win32' ? 'void.cmd' : 'void')
  const result = spawnSync(executable, ['db', 'execute', '--remote', ...args], {
    cwd: root,
    env: { ...process.env, DATABASE_URL: process.env.STAGING_DATABASE_URL },
    stdio: 'inherit',
    shell: process.platform === 'win32'
  })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(`Void database execution exited with status ${result.status}.`)
}

const userId = randomUUID()
const email = `void-staging-${userId}@example.invalid`
const password = randomBytes(32).toString('base64url')
const passwordHash = await hashPassword(password)
const now = new Date().toISOString()
const directory = mkdtempSync(join(tmpdir(), 'void-staging-auth-'))
const sqlFile = join(directory, 'seed.sql')
const cleanupSql = `DELETE FROM "user" WHERE id = ${sqlQuote(userId)};`
let seeded = false

try {
  const seedSql = `INSERT INTO "user" (id, name, email, "emailVerified", "createdAt", "updatedAt") VALUES (${sqlQuote(userId)}, 'Void Staging Smoke', ${sqlQuote(email)}, TRUE, ${sqlQuote(now)}, ${sqlQuote(now)});\nINSERT INTO "account" (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt") VALUES (${sqlQuote(randomUUID())}, ${sqlQuote(userId)}, 'credential', ${sqlQuote(userId)}, ${sqlQuote(passwordHash)}, ${sqlQuote(now)}, ${sqlQuote(now)});\n`
  writeFileSync(sqlFile, seedSql, { mode: 0o600 })
  runVoid(['--file', sqlFile])
  seeded = true

  const signIn = await fetch(`${origin}/api/auth/sign-in/email`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin },
    body: JSON.stringify({ email, password }),
    signal: AbortSignal.timeout(15000)
  })
  await signIn.body?.cancel()
  if (!signIn.ok) throw new Error(`Staging sign-in returned HTTP ${signIn.status}.`)

  const cookies = signIn.headers.getSetCookie().map(cookie => cookie.split(';', 1)[0]).join('; ')
  if (!cookies) throw new Error('Staging sign-in succeeded without returning a session cookie.')

  const protectedResponse = await fetch(`${origin}/api/admin/blogs`, {
    headers: { cookie: cookies },
    signal: AbortSignal.timeout(15000)
  })
  await protectedResponse.body?.cancel()
  if (protectedResponse.status !== 200) throw new Error(`Authenticated staging GET /api/admin/blogs returned HTTP ${protectedResponse.status}.`)
  console.info('Staging auth smoke passed: email sign-in created a session and the protected admin API returned HTTP 200.')
} finally {
  if (seeded) {
    runVoid([cleanupSql])
  }
  rmSync(directory, { recursive: true, force: true })
}
