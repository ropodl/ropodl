import { createMiddleware } from 'hono/factory'
import type { AppEnv } from '../env'

const publicHtmlPaths = [
  /^\/$/,
  /^\/(about|contact|blogs|projects)$/,
  /^\/(blogs|projects)\/[a-z0-9-]+$/i
]

const publicApiPaths = [
  /^\/api\/(blogs|projects)$/,
  /^\/api\/(blogs|projects)\/[a-z0-9-]+$/i,
  /^\/api\/pages\/(home|about|contact|blogs|projects)$/,
  /^\/api\/(blog-categories|blog-tags|project-types)$/
]

function allowedQuery(url: URL) {
  const path = url.pathname
  const isBlogList = path === '/blogs' || path === '/api/blogs'
  const isProjectList = path === '/projects' || path === '/api/projects'
  const isTaxonomy = /^\/api\/(blog-categories|blog-tags|project-types)$/.test(path)
  const isOgImage = path === '/og.svg'
  const allowedKeys = isBlogList
    ? ['page', 'category', 'tag', 'q', 'format']
    : isProjectList
      ? ['page', 'pageSize', 'type', 'q']
      : isTaxonomy
        ? ['page', 'pageSize']
        : isOgImage
          ? ['title', 'description', 'v']
          : []

  for (const [key, value] of url.searchParams) {
    if (!allowedKeys.includes(key)) return false
    if (key === 'page' && !/^\d{1,7}$/.test(value)) return false
    if (key === 'pageSize' && !/^(2|10|25|50|100)$/.test(value)) return false
    if (['category', 'tag', 'type'].includes(key) && !/^[\w-]{1,120}$/.test(value)) return false
    if (key === 'q' && value.length > 100) return false
    if (key === 'format' && !/^[\w-]{1,40}$/.test(value)) return false
    if (key === 'title' && value.length > 120) return false
    if (key === 'description' && value.length > 180) return false
    if (key === 'v' && !/^\d{1,5}$/.test(value)) return false
  }
  return true
}

export const cachePolicy = createMiddleware<AppEnv>(async (c, next) => {
  await next()

  if (!['GET', 'HEAD'].includes(c.req.method)) {
    c.header('Cache-Control', 'no-store')
    return
  }

  const url = new URL(c.req.url)
  const path = url.pathname
  const privatePath = path === '/admin'
    || path.startsWith('/admin/')
    || path === '/login'
    || path === '/dashboard'
    || path === '/saved'
    || path.startsWith('/api/admin/')
    || path.startsWith('/api/auth/')

  const contentPreview = url.searchParams.get('preview') === '1'
    && /^\/(blogs|projects)\/[a-z0-9-]+$/i.test(path)

  if (privatePath || contentPreview) {
    c.header('Cache-Control', 'private, no-store, max-age=0')
    c.header('X-Robots-Tag', 'noindex, nofollow')
    return
  }

  if (/^\/api\/uploads\/uploads\/[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+\.webp$/.test(path)) {
    c.header('Cache-Control', 'public, max-age=31536000, s-maxage=31536000, immutable')
    return
  }

  if (path === '/') {
    c.header('Cache-Control', 'public, max-age=0, must-revalidate')
    c.header('CDN-Cache-Control', 'no-store')
    return
  }

  const isPublicDocument = publicHtmlPaths.some(pattern => pattern.test(path))
  const isPublicApi = publicApiPaths.some(pattern => pattern.test(path))
  if (isPublicApi && allowedQuery(url)) {
    c.header('Cache-Control', 'public, max-age=30, s-maxage=300, stale-while-revalidate=86400')
    c.header('CDN-Cache-Control', 'public, max-age=300, stale-while-revalidate=86400')
    return
  }

  if (isPublicDocument && allowedQuery(url)) {
    c.header('Cache-Control', 'public, max-age=0, must-revalidate')
    c.header('CDN-Cache-Control', 'no-store')
    return
  }

  if (path.startsWith('/api/')) {
    c.header('Cache-Control', 'private, no-store, max-age=0')
  }
})
