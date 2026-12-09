import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { createMiddleware } from 'hono/factory'
import { HTTPException } from 'hono/http-exception'
import type { Database } from '../db'
import * as schema from '../db/schema'
import type { AppEnv, AuthSession, CloudflareBindings } from '../env'
import { hashPassword, verifyPassword } from './password'

/**
 * Instantiates Better Auth per request using Cloudflare Worker env bindings.
 */
export function createAuth(env: CloudflareBindings, db: Database, requestOrigin: string) {
  const secret = env.BETTER_AUTH_SECRET
  if (!secret || secret.length < 32) {
    throw new HTTPException(503, {
      message: 'Authentication is not configured. Set BETTER_AUTH_SECRET to a random value with at least 32 characters.'
    })
  }

  return betterAuth({
    appName: 'Saroj Poudel Projects',
    baseURL: env.BETTER_AUTH_URL || requestOrigin,
    secret,
    database: drizzleAdapter(db, {
      provider: 'pg',
      schema
    }),
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      password: {
        hash: hashPassword,
        verify: verifyPassword
      }
    },
    ...(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET
      ? {
          socialProviders: {
            github: {
              clientId: env.GITHUB_CLIENT_ID,
              clientSecret: env.GITHUB_CLIENT_SECRET,
              disableSignUp: true
            }
          }
        }
      : {})
  })
}

export async function getAuthSession(env: CloudflareBindings, db: Database, request: Request): Promise<AuthSession | null> {
  const auth = createAuth(env, db, new URL(request.url).origin)
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session?.user || !session?.session) return null
  return session as AuthSession
}

export const optionalAuth = createMiddleware<AppEnv>(async (c, next) => {
  const db = c.get('db')
  const session = await getAuthSession(c.env, db, c.req.raw)
  c.set('authSession', session)
  await next()
})

export const requireAuth = createMiddleware<AppEnv>(async (c, next) => {
  const db = c.get('db')
  const session = await getAuthSession(c.env, db, c.req.raw)
  if (!session?.user) {
    throw new HTTPException(401, { message: 'Authentication required' })
  }
  c.set('authSession', session)
  await next()
})
