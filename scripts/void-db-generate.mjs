import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'

const root = fileURLToPath(new URL('../', import.meta.url))
const migrations = join(root, 'db', 'migrations')
const journal = JSON.parse(readFileSync(join(migrations, 'meta', '_journal.json'), 'utf8'))
const latest = journal.entries.at(-1)
const latestSnapshot = latest && join(migrations, 'meta', `${latest.tag.split('_', 1)[0]}_snapshot.json`)

if (!latestSnapshot || !existsSync(latestSnapshot)) {
  throw new Error([
    'Void migration generation stopped: the latest checked-in migration has no schema snapshot.',
    'Reconcile the final snapshot with the applied SQL history before generating new migrations.'
  ].join('\n'))
}

const cli = join(root, 'node_modules', 'void', 'dist', 'cli', 'cli.mjs')
const result = spawnSync(process.execPath, [cli, 'db', 'generate', ...process.argv.slice(2)], {
  cwd: root,
  stdio: 'inherit'
})

if (result.error) throw result.error
process.exitCode = result.status ?? 1
