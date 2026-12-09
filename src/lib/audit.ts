import type { Context } from 'hono'
import { auditLogs } from '../db/schema'
import type { AppEnv } from '../env'
import { getClientIp } from './cloudflare'

export async function recordAdminAction(c: Context<AppEnv>, action: string, entity: string, entityId?: string) {
  const db = c.get('db')
  const session = c.get('authSession')
  await db.insert(auditLogs).values({
    id: crypto.randomUUID(),
    action,
    entity,
    entityId: entityId || null,
    userId: session?.user.id || null,
    userEmail: session?.user.email || null,
    ipAddress: getClientIp(c),
    createdAt: new Date()
  })
}
