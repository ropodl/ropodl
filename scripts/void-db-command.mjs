import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const args = process.argv.slice(2)
const stagingIndex = args.indexOf('--staging')

if (stagingIndex >= 0) args.splice(stagingIndex, 1)
const envFile = join(root, '.env')
if (existsSync(envFile)) process.loadEnvFile(envFile)

if (stagingIndex >= 0) {
  if (!process.env.STAGING_DATABASE_URL) throw new Error('Set STAGING_DATABASE_URL before running a staging database command.')
  process.env.DATABASE_URL = process.env.STAGING_DATABASE_URL
}

const cli = join(root, 'node_modules', 'void', 'dist', 'cli', 'cli.mjs')
const result = spawnSync(process.execPath, [cli, 'db', ...args], {
  cwd: root,
  env: process.env,
  stdio: 'inherit'
})

if (result.error) throw result.error
process.exitCode = result.status ?? 1
