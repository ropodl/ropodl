import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'
import type { CloudflareBindings } from '../env'
import * as schema from './schema'

export type Database = NodePgDatabase<typeof schema>

/**
 * Creates a per-request Drizzle PostgreSQL instance backed by Hyperdrive or DATABASE_URL.
 * Uses max: 1 so each Worker isolate request holds at most one connection.
 */
export function getDb(env: CloudflareBindings): Database {
  const connectionString = env.HYPERDRIVE?.connectionString ?? env.DATABASE_URL
  if (!connectionString) {
    throw new Error('Database connection is not configured. Missing HYPERDRIVE or DATABASE_URL.')
  }

  const pool = new Pool({
    connectionString,
    max: 1,
    idleTimeoutMillis: 1000
  })

  return drizzle(pool, { schema })
}
