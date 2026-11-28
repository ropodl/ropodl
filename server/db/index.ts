import { db as voidDatabase } from 'void/db'
import type { NodePgDatabase } from 'void/_db-pg'
import type * as schema from './schema'

// Void supplies the PostgreSQL connection from the Hyperdrive binding in production.
export const db = voidDatabase as unknown as NodePgDatabase<typeof schema>
