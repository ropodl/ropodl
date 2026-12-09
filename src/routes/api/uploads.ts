import { Hono } from 'hono'
import { HTTPException } from 'hono/http-exception'
import type { AppEnv } from '../../env'
import { requireAuth } from '../../lib/auth'
import { enforceRateLimit } from '../../lib/cloudflare'
import { convertToWebp } from '../../lib/image-converter'

const maxUploadBytes = 4 * 1024 * 1024
const allowedImageTypes = new Set(['image/avif', 'image/gif', 'image/jpeg', 'image/png', 'image/webp'])

export const uploadsApi = new Hono<AppEnv>()

uploadsApi.get('/uploads/*', async (c) => {
  const key = c.req.path.replace(/^\/api\/uploads\//, '')
  if (!key || !key.startsWith('uploads/')) {
    throw new HTTPException(404, { message: 'Image not found.' })
  }

  const object = await c.env.UPLOADS.get(key)
  if (!object) {
    throw new HTTPException(404, { message: 'Image not found.' })
  }

  const headers = new Headers()
  object.writeHttpMetadata(headers)
  headers.set('etag', object.httpEtag)
  headers.set('cache-control', 'public, max-age=31536000, immutable')

  return new Response(object.body, { headers })
})

uploadsApi.post('/uploads', requireAuth, async (c) => {
  const session = c.get('authSession')!
  await enforceRateLimit(c, 'UPLOADS_LIMITER', `uploads:${session.user.id}`)

  const formData = await c.req.formData()
  const file = formData.get('file')
  if (!(file instanceof File) || !file.name) {
    throw new HTTPException(400, { message: 'Send an image in a multipart field named "file".' })
  }
  if (file.size > maxUploadBytes) {
    throw new HTTPException(413, { message: 'Image uploads are limited to 4 MB.' })
  }
  if (!file.type || !allowedImageTypes.has(file.type)) {
    throw new HTTPException(415, { message: 'Use a PNG, JPEG, WebP, AVIF, or GIF image.' })
  }

  const rawBytes = new Uint8Array(await file.arrayBuffer())
  let webp: Uint8Array
  try {
    webp = await convertToWebp(c, rawBytes)
  } catch (error) {
    if (error instanceof HTTPException) throw error
    throw new HTTPException(415, { message: 'Could not convert this image. Use a valid PNG, JPEG, WebP, AVIF, or GIF image.' })
  }

  const key = `uploads/${session.user.id}/${crypto.randomUUID()}.webp`
  await c.env.UPLOADS.put(key, webp, {
    httpMetadata: {
      contentType: 'image/webp',
      cacheControl: 'public, max-age=31536000, immutable'
    }
  })

  return c.json({ url: `/api/uploads/${key}`, pathname: key })
})

uploadsApi.delete('/uploads/*', requireAuth, async (c) => {
  const session = c.get('authSession')!
  const key = c.req.path.replace(/^\/api\/uploads\//, '')
  if (!key || !key.startsWith(`uploads/${session.user.id}/`)) {
    throw new HTTPException(403, { message: 'You can only delete your own uploads.' })
  }
  await c.env.UPLOADS.delete(key)
  return c.json({ ok: true })
})
