import type { Context } from 'hono'
import { HTTPException } from 'hono/http-exception'
import type { AppEnv } from '../env'

export type RateLimiterName =
  | 'AUDIO_LIMITER'
  | 'CONTACT_LIMITER'
  | 'FEEDBACK_LIMITER'
  | 'LOGIN_LIMITER'
  | 'UPLOADS_LIMITER'

export function getClientIp(c: Context<AppEnv>): string {
  return c.req.header('cf-connecting-ip')
    || c.req.header('x-forwarded-for')?.split(',')[0]?.trim()
    || 'unknown'
}

export async function enforceRateLimit(c: Context<AppEnv>, limiterName: RateLimiterName, key: string) {
  const limiter = c.env[limiterName]
  if (!limiter) return
  const { success } = await limiter.limit({ key })
  if (!success) {
    throw new HTTPException(429, { message: 'Too many requests. Please wait a minute and try again.' })
  }
}
