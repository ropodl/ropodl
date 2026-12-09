import type { NodePgDatabase } from 'drizzle-orm/node-postgres'
import type * as schema from './db/schema'

export interface CloudflareBindings {
  APP_KV: KVNamespace
  ISR_CACHE: KVNamespace
  UPLOADS: R2Bucket
  AI: Ai
  IMAGES: ImagesBinding
  ASSETS?: { fetch(request: Request): Promise<Response> }
  HYPERDRIVE?: Hyperdrive
  DATABASE_URL?: string
  BETTER_AUTH_SECRET: string
  BETTER_AUTH_URL?: string
  GITHUB_CLIENT_ID?: string
  GITHUB_CLIENT_SECRET?: string
  EMAIL: SendEmail
  TURNSTILE_SITE_KEY?: string
  TURNSTILE_SECRET_KEY?: string
  TURNSTILE_TEST_MODE?: string
  AUDIO_LIMITER: RateLimit
  CONTACT_LIMITER: RateLimit
  FEEDBACK_LIMITER: RateLimit
  LOGIN_LIMITER: RateLimit
  UPLOADS_LIMITER: RateLimit
}

export interface AuthSession {
  user: {
    id: string
    name: string
    email: string
    emailVerified: boolean
    image?: string | null
  }
  session: {
    id: string
    userId: string
    expiresAt: Date
    token: string
  }
}

export interface AppVariables {
  db: NodePgDatabase<typeof schema>
  authSession: AuthSession | null
}

export interface AppEnv {
  Bindings: CloudflareBindings
  Variables: AppVariables
}
