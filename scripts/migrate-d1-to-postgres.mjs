import { randomUUID } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { stripVTControlCharacters } from 'node:util'

const root = fileURLToPath(new URL('../', import.meta.url))
const cli = join(root, 'node_modules', 'void', 'dist', 'cli', 'cli.mjs')
const sourceDatabaseId = '0f520c80-6ce7-4462-892c-ff1b94033a8a'
const sourceDatabaseName = 'saroj-portfolio'
const requiresApply = process.argv.includes('--apply')
const refreshExisting = process.argv.includes('--refresh')
const tempDir = requiresApply ? mkdtempSync(join(tmpdir(), 'void-d1-to-pg-')) : undefined

const tables = [
  { name: 'user', fields: ['id', 'name', 'email', 'emailVerified', 'image', 'createdAt', 'updatedAt'], key: ['id'] },
  { name: 'account', fields: ['id', 'accountId', 'providerId', 'userId', 'accessToken', 'refreshToken', 'idToken', 'accessTokenExpiresAt', 'refreshTokenExpiresAt', 'scope', 'password', 'createdAt', 'updatedAt'], key: ['id'] },
  { name: 'session', fields: ['id', 'expiresAt', 'token', 'createdAt', 'updatedAt', 'ipAddress', 'userAgent', 'userId'], key: ['id'] },
  { name: 'verification', fields: ['id', 'identifier', 'value', 'expiresAt', 'createdAt', 'updatedAt'], key: ['id'] },
  { name: 'blog_categories', fields: ['id', 'title', 'slug', 'description', 'createdAt', 'updatedAt'], key: ['id'] },
  { name: 'blog_tags', fields: ['id', 'title', 'slug', 'createdAt', 'updatedAt'], key: ['id'] },
  { name: 'project_types', fields: ['id', 'title', 'slug', 'description', 'createdAt', 'updatedAt'], key: ['id'] },
  { name: 'blogs', fields: ['id', 'title', 'slug', 'summary', 'seoTitle', 'seoDescription', 'content', 'postFormat', 'formatUrl', 'quoteText', 'quoteCitation', 'imageKey', 'categoryId', 'status', 'publishedAt', 'createdAt', 'updatedAt'], key: ['id'] },
  { name: 'projects', fields: ['id', 'title', 'slug', 'summary', 'seoTitle', 'seoDescription', 'content', 'imageKey', 'typeId', 'status', 'publishedAt', 'createdAt', 'updatedAt'], key: ['id'] },
  { name: 'blog_category_links', fields: ['blogId', 'categoryId'], key: ['blogId', 'categoryId'] },
  { name: 'blog_tag_links', fields: ['blogId', 'tagId'], key: ['blogId', 'tagId'] },
  { name: 'project_type_links', fields: ['projectId', 'typeId'], key: ['projectId', 'typeId'] },
  { name: 'contact_messages', fields: ['id', 'name', 'email', 'subject', 'message', 'status', 'createdAt', 'updatedAt'], key: ['id'] },
  { name: 'audit_logs', fields: ['id', 'action', 'entity', 'entityId', 'userId', 'userEmail', 'ipAddress', 'createdAt'], key: ['id'] },
  { name: 'site_pages', fields: ['slug', 'content', 'seoTitle', 'seoDescription', 'updatedAt'], key: ['slug'] },
  { name: 'site_metrics', fields: ['day', 'event', 'slug', 'rating', 'count', 'updatedAt'], key: ['day', 'event', 'slug', 'rating'] }
]

const timestampFields = new Set(['expiresAt', 'accessTokenExpiresAt', 'refreshTokenExpiresAt', 'publishedAt', 'createdAt', 'updatedAt'])
const booleanFields = new Set(['emailVerified'])
const integerFields = new Set(['count'])
const quoteIdent = value => `"${value.replaceAll('"', '""')}"`

function runVoid(cwd, args) {
  const result = spawnSync(process.execPath, [cli, ...args], {
    cwd,
    env: process.env,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024
  })
  if (result.error) throw result.error
  if (result.status !== 0) {
    throw new Error(`Void command failed (${args.slice(0, 3).join(' ')}); status ${result.status}.`)
  }
  return result.stdout || ''
}

function readSingleCell(output) {
  const normalized = stripVTControlCharacters(output)
  if (!/[✓✔] SQL executed successfully\./.test(normalized)) throw new Error('Void did not return a successful SQL result.')
  const clean = normalized.split(/\r?\n/)
    .filter(line => !/^\s*[✓✔] SQL executed successfully\./.test(line))
    .join('\n')
  const before = clean.trimEnd().split(/\r?\n/)
  const separator = before.findIndex(line => /^─+$/.test(line.trim()))
  if (separator < 0) throw new Error('Could not parse Void SQL output.')
  return before.slice(separator + 1).join('').trim()
}

function normalize(table, row) {
  return Object.fromEntries(table.fields.map((field) => {
    let value = row[field] ?? null
    if (value !== null && timestampFields.has(field)) {
      const date = typeof value === 'number' ? new Date(value) : new Date(value)
      if (Number.isNaN(date.getTime())) throw new Error(`Invalid ${table.name}.${field} timestamp in source data.`)
      value = date.toISOString()
    } else if (value !== null && booleanFields.has(field)) {
      value = value === true || value === 1 || value === '1'
    } else if (value !== null && integerFields.has(field)) {
      value = Number(value)
      if (!Number.isInteger(value)) throw new Error(`Invalid ${table.name}.${field} integer in source data.`)
    }
    return [field, value]
  }))
}

function canonicalRows(table, rows) {
  return rows.map(row => normalize(table, row))
    .sort((left, right) => JSON.stringify(left).localeCompare(JSON.stringify(right)))
}

function sourceSql() {
  const properties = tables.map((table) => {
    const fields = table.fields.map(field => `'${field}', ${quoteIdent(field)}`).join(', ')
    const rows = `(SELECT json_group_array(json_object(${fields})) FROM (SELECT ${table.fields.map(quoteIdent).join(', ')} FROM ${quoteIdent(table.name)} ORDER BY rowid))`
    return `'${table.name}', json(COALESCE(${rows}, '[]'))`
  }).join(', ')
  return `SELECT hex(json_object(${properties})) AS payload`
}

function destinationSql() {
  const properties = tables.map((table) => {
    const fields = table.fields.map(field => `'${field}', ${quoteIdent(field)}`).join(', ')
    const order = table.key.map(field => quoteIdent(field)).join(', ')
    const rows = `(SELECT json_agg(json_build_object(${fields}) ORDER BY ${order}) FROM public.${quoteIdent(table.name)})`
    return `'${table.name}', COALESCE(${rows}, '[]'::json)`
  }).join(', ')
  return `SELECT encode(convert_to(json_build_object(${properties})::text, 'UTF8'), 'hex') AS payload`
}

function readPayload(cwd, sql) {
  const output = runVoid(cwd, ['db', 'execute', '--remote', '--yes', sql])
  const hex = readSingleCell(output).replaceAll(/\s/g, '')
  if (!/^(?:[\da-f]{2})*$/i.test(hex)) {
    const unexpected = [...new Set([...hex].filter(char => !/[\da-f]/i.test(char)).map(char => char.codePointAt(0)))].slice(0, 12)
    throw new Error(`Void returned an invalid hex snapshot (length ${hex.length}; unexpected code points ${unexpected.join(',')}).`)
  }
  return JSON.parse(Buffer.from(hex, 'hex').toString('utf8'))
}

function pgLiteral(value) {
  if (value === null) return 'NULL'
  if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE'
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new Error('Refusing to import a non-finite number.')
    return String(value)
  }
  if (String(value).includes('\u0000')) throw new Error('PostgreSQL text cannot contain NUL bytes.')
  const escaped = String(value)
    .replaceAll('\\', '\\\\')
    .replaceAll('\'', '\'\'')
    .replaceAll('\r', '\\r')
    .replaceAll('\n', '\\n')
    .replaceAll('\t', '\\t')
    .replaceAll('\b', '\\b')
    .replaceAll('\f', '\\f')
  return `E'${escaped}'`
}

function importSql(source, refresh = false) {
  const statements = ['BEGIN']
  if (refresh) {
    for (const table of [...tables].reverse()) {
      statements.push(`DELETE FROM public.${quoteIdent(table.name)}`)
    }
  }
  for (const table of tables) {
    const rows = source[table.name] || []
    if (rows.length === 0) continue
    const columns = table.fields.map(quoteIdent).join(', ')
    const values = rows.map(row => `(${table.fields.map(field => pgLiteral(normalize(table, row)[field])).join(', ')})`).join(',\n')
    statements.push(`INSERT INTO public.${quoteIdent(table.name)} (${columns}) VALUES ${values}`)
  }
  statements.push('COMMIT')
  return `${statements.join(';\n')};\n`
}

function rowCounts(snapshot) {
  return Object.fromEntries(tables.map(table => [table.name, snapshot[table.name]?.length ?? 0]))
}

if (!requiresApply) {
  console.info('Refusing to import production data without --apply.')
  process.exitCode = 2
} else {
  try {
    if (!process.env.DATABASE_URL) process.loadEnvFile(join(root, '.env'))
    if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required to connect the PostgreSQL production target.')

    const lock = JSON.parse(readFileSync(join(root, 'void.lock.json'), 'utf8'))
    const accountId = lock.resolved?.account_id
    if (!accountId) throw new Error('void.lock.json has no resolved Cloudflare account ID.')

    const d1Root = join(tempDir, 'source')
    const d1Db = join(d1Root, 'db')
    mkdirSync(d1Db, { recursive: true })
    symlinkSync(join(root, 'node_modules'), join(d1Root, 'node_modules'))
    symlinkSync(join(root, 'db', 'migrations-d1'), join(d1Db, 'migrations-d1'))
    mkdirSync(join(d1Root, '.void'), { recursive: true })
    writeFileSync(join(d1Root, '.void', 'project.json'), JSON.stringify({ platform: 'cloudflare' }), { mode: 0o600 })
    writeFileSync(join(d1Root, 'void.config.ts'), `import { defineConfig } from 'void/config'\nexport default defineConfig({ cloudflare: { $schema: 'node_modules/void/schema.json', name: '${sourceDatabaseName}', account_id: '${accountId}', main: 'index.js', d1_databases: [{ binding: 'DB', database_name: '${sourceDatabaseName}', database_id: '${sourceDatabaseId}', migrations_dir: './db/migrations-d1', migrations_table: 'd1_migrations' }] } })\n`, { mode: 0o600 })

    console.info('Exporting production D1 through Void…')
    const source = readPayload(d1Root, sourceSql())
    const secondSource = readPayload(d1Root, sourceSql())
    for (const table of tables) {
      if (JSON.stringify(canonicalRows(table, source[table.name] || [])) !== JSON.stringify(canonicalRows(table, secondSource[table.name] || []))) {
        throw new Error(`Production D1 changed during export (${table.name}); no PostgreSQL import was attempted. Retry during a quieter period.`)
      }
    }

    console.info('Checking that the PostgreSQL target is empty…')
    const destinationBefore = readPayload(root, destinationSql())
    const alreadyCurrent = tables.every(table =>
      JSON.stringify(canonicalRows(table, source[table.name] || []))
      === JSON.stringify(canonicalRows(table, destinationBefore[table.name] || [])))

    if (!alreadyCurrent) {
      const nonEmpty = tables.filter(table => (destinationBefore[table.name] || []).length > 0)
      if (nonEmpty.length && !refreshExisting) {
        throw new Error(`PostgreSQL target already contains rows in: ${nonEmpty.map(table => table.name).join(', ')}. If this is the prior D1 copy, rerun with --refresh to replace it from the current source snapshot.`)
      }

      const importFile = join(tempDir, `production-data-${randomUUID()}.sql`)
      writeFileSync(importFile, importSql(source, nonEmpty.length > 0), { mode: 0o600 })
      console.info(nonEmpty.length ? 'Refreshing the PostgreSQL mirror from the current D1 snapshot through Void…' : 'Importing the D1 snapshot into PostgreSQL through Void…')
      runVoid(root, ['db', 'execute', '--remote', '--yes', '--file', importFile])
    } else {
      console.info('PostgreSQL already matches the current D1 snapshot; no rows need copying.')
    }

    console.info('Verifying every imported row and value…')
    const destinationAfter = readPayload(root, destinationSql())
    for (const table of tables) {
      const expected = canonicalRows(table, source[table.name] || [])
      const actual = canonicalRows(table, destinationAfter[table.name] || [])
      if (JSON.stringify(expected) !== JSON.stringify(actual)) {
        throw new Error(`PostgreSQL verification failed for ${table.name}; source and destination rows differ.`)
      }
    }

    const counts = rowCounts(source)
    console.info(`Production D1 data is verified in PostgreSQL: ${Object.values(counts).reduce((sum, count) => sum + count, 0)} rows across ${tables.length} tables.`)
    console.info(`Per-table row counts: ${JSON.stringify(counts)}`)
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  } finally {
    rmSync(tempDir, { recursive: true, force: true })
  }
}
