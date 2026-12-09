import { and, eq } from 'drizzle-orm'
import { Hono } from 'hono'
import { HTTPException } from 'hono/http-exception'
import { blogs, contactMessages } from '../../db/schema'
import type { AppEnv } from '../../env'
import { enforceRateLimit, getClientIp } from '../../lib/cloudflare'
import { recordSiteMetric } from '../../lib/metrics'

export const engagementApi = new Hono<AppEnv>()

engagementApi.post('/feedback', async (c) => {
  const ip = getClientIp(c)
  await enforceRateLimit(c, 'FEEDBACK_LIMITER', `feedback:${ip}`)

  const body = await c.req.json<{ slug?: unknown, rating?: unknown }>().catch(() => ({} as { slug?: unknown, rating?: unknown }))
  const slug = typeof body.slug === 'string' ? body.slug.trim() : ''
  const rating = body.rating

  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || (rating !== 'yes' && rating !== 'no')) {
    throw new HTTPException(400, { message: 'Choose a feedback option for a valid article.' })
  }

  const db = c.get('db')
  const [post] = await db.select({ id: blogs.id }).from(blogs)
    .where(and(eq(blogs.slug, slug), eq(blogs.status, 'published')))
    .limit(1)
  if (!post) throw new HTTPException(404, { message: 'Article not found.' })

  await recordSiteMetric(c, { event: 'article_feedback', slug, rating })
  return c.json({ ok: true })
})

engagementApi.post('/contact', async (c) => {
  const ip = getClientIp(c)
  await enforceRateLimit(c, 'CONTACT_LIMITER', `contact:${ip}`)

  const body = await c.req.json<Record<string, unknown>>().catch(() => ({} as Record<string, unknown>))
  if (typeof body.website === 'string' && body.website.trim().length > 0) {
    return c.json({ ok: true })
  }

  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 120) : ''
  const email = typeof body.email === 'string' ? body.email.trim().slice(0, 160) : ''
  const subject = typeof body.subject === 'string' ? body.subject.trim().slice(0, 160) : ''
  const message = typeof body.message === 'string' ? body.message.trim().slice(0, 4000) : ''
  const turnstileToken = typeof body.turnstileToken === 'string' ? body.turnstileToken.trim() : ''

  if (!name || !email || !subject || !message) {
    throw new HTTPException(400, { message: 'Please fill out all required fields.' })
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new HTTPException(400, { message: 'Please enter a valid email address.' })
  }

  if (c.env.TURNSTILE_TEST_MODE !== 'true' && c.env.TURNSTILE_SECRET_KEY) {
    if (!turnstileToken) {
      throw new HTTPException(400, { message: 'Please complete the verification challenge.' })
    }
    const verifyRes = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        secret: c.env.TURNSTILE_SECRET_KEY,
        response: turnstileToken,
        remoteip: ip
      })
    })
    const verifyData = await verifyRes.json<{ success?: boolean }>()
    if (!verifyData.success) {
      throw new HTTPException(400, { message: 'Verification failed. Please try again.' })
    }
  }

  const db = c.get('db')
  const now = new Date()
  await db.insert(contactMessages).values({
    id: crypto.randomUUID(),
    name,
    email,
    subject,
    message,
    status: 'new',
    createdAt: now,
    updatedAt: now
  })

  await recordSiteMetric(c, { event: 'contact_conversion' })

  if (c.env.EMAIL) {
    try {
      await c.env.EMAIL.send({
        from: 'hello@ropodl.com',
        to: 'hello@ropodl.com',
        subject: `[Contact] ${subject}`,
        text: `From: ${name} <${email}>\n\n${message}`
      } as unknown as EmailMessage)
    } catch (err) {
      console.error('Failed to send contact notification email:', err)
    }
  }

  return c.json({ ok: true })
})
