import { sql } from 'drizzle-orm'
import type { Context } from 'hono'
import * as schema from '../db/schema'
import type { AppEnv } from '../env'

type SiteMetric = {
  event: 'contact_conversion' | 'article_feedback'
  slug?: string
  rating?: 'yes' | 'no'
}

export async function recordSiteMetric(c: Context<AppEnv>, metric: SiteMetric) {
  const db = c.get('db')
  const now = new Date()
  const day = now.toISOString().slice(0, 10)
  const slug = metric.slug || ''
  const rating = metric.rating || ''

  await db.insert(schema.siteMetrics).values({
    day,
    event: metric.event,
    slug,
    rating,
    count: 1,
    updatedAt: now
  }).onConflictDoUpdate({
    target: [schema.siteMetrics.day, schema.siteMetrics.event, schema.siteMetrics.slug, schema.siteMetrics.rating],
    set: {
      count: sql`${schema.siteMetrics.count} + 1`,
      updatedAt: now
    }
  })
}
