import { Hono } from 'hono'
import { HTTPException } from 'hono/http-exception'
import { getDb } from './db'
import type { AppEnv } from './env'
import { createAuth } from './lib/auth'
import { enforceRateLimit, getClientIp } from './lib/cloudflare'
import { cachePolicy } from './middleware/cache-policy'
import { canonicalHost } from './middleware/canonical-host'
import { adminApi } from './routes/api/admin'
import { engagementApi } from './routes/api/engagement'
import { publicApi } from './routes/api/public'
import { uploadsApi } from './routes/api/uploads'
import { adminRoutes } from './routes/admin'
import { publicRoutes } from './routes/public'

const app = new Hono<AppEnv>()

app.use('*', canonicalHost)
app.use('*', cachePolicy)

app.use('*', async (c, next) => {
  c.set('db', getDb(c.env))
  await next()
})

app.on(['GET', 'POST'], '/api/auth/*', async (c) => {
  const url = new URL(c.req.url)
  if (c.req.method === 'POST' && url.pathname.endsWith('/sign-in/email')) {
    await enforceRateLimit(c, 'LOGIN_LIMITER', `login:${getClientIp(c)}`)
  }
  const auth = createAuth(c.env, c.get('db'), url.origin)
  return auth.handler(c.req.raw)
})

app.get('/api/health', (c) => {
  return c.json({ ok: true, runtime: 'hono' })
})

app.route('/api', publicApi)
app.route('/api', uploadsApi)
app.route('/api', engagementApi)
app.route('/api/admin', adminApi)
app.route('/', publicRoutes)
app.route('/', adminRoutes)

app.onError((err, c) => {
  if (err instanceof HTTPException) {
    return c.json({ statusCode: err.status, statusMessage: err.message }, err.status)
  }
  console.error(err)
  return c.json({ statusCode: 500, statusMessage: 'Internal Server Error' }, 500)
})

export default app
