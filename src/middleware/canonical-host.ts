import { createMiddleware } from 'hono/factory'
import type { AppEnv } from '../env'

/**
 * Redirects www.ropodl.com to the apex domain so there is one indexed copy.
 */
export const canonicalHost = createMiddleware<AppEnv>(async (c, next) => {
  const url = new URL(c.req.url)
  if (url.hostname === 'www.ropodl.com') {
    url.hostname = 'ropodl.com'
    c.header('Cache-Control', 'private, no-store')
    c.header('CDN-Cache-Control', 'no-store')
    return c.redirect(url.toString(), 301)
  }
  await next()
})
