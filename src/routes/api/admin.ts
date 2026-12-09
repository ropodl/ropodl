import { and, count, desc, eq, ilike, inArray, ne, or } from 'drizzle-orm'
import { Hono } from 'hono'
import { HTTPException } from 'hono/http-exception'
import {
  account,
  auditLogs,
  blogCategories,
  blogTagLinks,
  blogTags,
  blogs,
  contactMessages,
  projects,
  projectTypes,
  siteMetrics,
  sitePages,
  user
} from '../../db/schema'
import type { AppEnv } from '../../env'
import { recordAdminAction } from '../../lib/audit'
import { requireAuth } from '../../lib/auth'
import { imageUrl, parseBlogFormatInput, parseContentInput, slugify } from '../../lib/content'
import { hashPassword, verifyPassword } from '../../lib/password'
import { getTaxonomyTable } from '../../lib/taxonomy'

export const adminApi = new Hono<AppEnv>()

adminApi.use('*', requireAuth)

// --- Blogs ---
adminApi.get('/blogs', async (c) => {
  const db = c.get('db')
  const page = Math.max(Number.parseInt(c.req.query('page') || '1', 10) || 1, 1)
  const pageSize = Math.min(Math.max(Number.parseInt(c.req.query('pageSize') || '25', 10) || 25, 1), 100)
  const search = (c.req.query('q') || '').trim().slice(0, 100)
  const status = c.req.query('status') || ''

  const where = and(
    status && ['draft', 'published', 'archived'].includes(status) ? eq(blogs.status, status as 'draft' | 'published' | 'archived') : undefined,
    search ? or(ilike(blogs.title, `%${search}%`), ilike(blogs.slug, `%${search}%`)) : undefined
  )

  const [totalRows, items] = await Promise.all([
    db.select({ total: count() }).from(blogs).where(where),
    db.select().from(blogs).where(where).orderBy(desc(blogs.updatedAt)).limit(pageSize).offset((page - 1) * pageSize)
  ])

  const totalItems = totalRows[0]?.total || 0
  return c.json({
    items: items.map(item => ({ ...item, imageUrl: imageUrl(item.imageKey) })),
    page,
    pageSize,
    totalItems,
    totalPages: Math.max(1, Math.ceil(totalItems / pageSize))
  })
})

adminApi.get('/blogs/:slug', async (c) => {
  const db = c.get('db')
  const slug = c.req.param('slug')
  const [post] = await db.select().from(blogs).where(eq(blogs.slug, slug)).limit(1)
  if (!post) throw new HTTPException(404, { message: 'Article not found.' })

  const tags = await db.select({ id: blogTags.id, title: blogTags.title, slug: blogTags.slug })
    .from(blogTagLinks)
    .innerJoin(blogTags, eq(blogTagLinks.tagId, blogTags.id))
    .where(eq(blogTagLinks.blogId, post.id))

  return c.json({ ...post, imageUrl: imageUrl(post.imageKey), tags })
})

adminApi.post('/blogs', async (c) => {
  const db = c.get('db')
  const session = c.get('authSession')!
  const body = await c.req.json<Record<string, unknown>>()
  const input = parseContentInput(body, session.user.id)
  const format = parseBlogFormatInput(body)
  const categoryId = typeof body.categoryId === 'string' && body.categoryId ? body.categoryId : null
  const tagIds = Array.isArray(body.tagIds) ? body.tagIds.filter((id): id is string => typeof id === 'string') : []

  const [existing] = await db.select({ id: blogs.id }).from(blogs).where(eq(blogs.slug, input.slug)).limit(1)
  if (existing) throw new HTTPException(409, { message: 'An article with that slug already exists.' })

  const now = new Date()
  const id = crypto.randomUUID()
  await db.insert(blogs).values({
    id,
    ...input,
    ...format,
    categoryId,
    publishedAt: input.status === 'published' ? now : null,
    createdAt: now,
    updatedAt: now
  })

  if (tagIds.length > 0) {
    await db.insert(blogTagLinks).values(tagIds.map(tagId => ({ blogId: id, tagId }))).onConflictDoNothing()
  }

  await recordAdminAction(c, 'create', 'blog', id)
  return c.json({ id, slug: input.slug }, 201)
})

adminApi.put('/blogs/:slug', async (c) => {
  const db = c.get('db')
  const session = c.get('authSession')!
  const slug = c.req.param('slug')
  const [existing] = await db.select().from(blogs).where(eq(blogs.slug, slug)).limit(1)
  if (!existing) throw new HTTPException(404, { message: 'Article not found.' })

  const body = await c.req.json<Record<string, unknown>>()
  const input = parseContentInput(body, session.user.id, existing.imageKey)
  const format = parseBlogFormatInput(body)
  const categoryId = typeof body.categoryId === 'string' && body.categoryId ? body.categoryId : null
  const tagIds = Array.isArray(body.tagIds) ? body.tagIds.filter((id): id is string => typeof id === 'string') : []

  if (input.slug !== existing.slug) {
    const [conflict] = await db.select({ id: blogs.id }).from(blogs).where(and(eq(blogs.slug, input.slug), ne(blogs.id, existing.id))).limit(1)
    if (conflict) throw new HTTPException(409, { message: 'Another article already uses that slug.' })
  }

  const now = new Date()
  await db.update(blogs).set({
    ...input,
    ...format,
    categoryId,
    publishedAt: input.status === 'published' ? (existing.publishedAt || now) : null,
    updatedAt: now
  }).where(eq(blogs.id, existing.id))

  await db.delete(blogTagLinks).where(eq(blogTagLinks.blogId, existing.id))
  if (tagIds.length > 0) {
    await db.insert(blogTagLinks).values(tagIds.map(tagId => ({ blogId: existing.id, tagId }))).onConflictDoNothing()
  }

  await recordAdminAction(c, 'update', 'blog', existing.id)
  return c.json({ id: existing.id, slug: input.slug })
})

adminApi.delete('/blogs/:slug', async (c) => {
  const db = c.get('db')
  const slug = c.req.param('slug')
  const [existing] = await db.select({ id: blogs.id }).from(blogs).where(eq(blogs.slug, slug)).limit(1)
  if (!existing) throw new HTTPException(404, { message: 'Article not found.' })

  await db.delete(blogs).where(eq(blogs.id, existing.id))
  await recordAdminAction(c, 'delete', 'blog', existing.id)
  return c.json({ ok: true })
})

// --- Projects ---
adminApi.get('/projects', async (c) => {
  const db = c.get('db')
  const page = Math.max(Number.parseInt(c.req.query('page') || '1', 10) || 1, 1)
  const pageSize = Math.min(Math.max(Number.parseInt(c.req.query('pageSize') || '25', 10) || 25, 1), 100)
  const search = (c.req.query('q') || '').trim().slice(0, 100)
  const status = c.req.query('status') || ''

  const where = and(
    status && ['draft', 'published', 'archived'].includes(status) ? eq(projects.status, status as 'draft' | 'published' | 'archived') : undefined,
    search ? or(ilike(projects.title, `%${search}%`), ilike(projects.slug, `%${search}%`)) : undefined
  )

  const [totalRows, items] = await Promise.all([
    db.select({ total: count() }).from(projects).where(where),
    db.select().from(projects).where(where).orderBy(desc(projects.updatedAt)).limit(pageSize).offset((page - 1) * pageSize)
  ])

  const totalItems = totalRows[0]?.total || 0
  return c.json({
    items: items.map(item => ({ ...item, imageUrl: imageUrl(item.imageKey) })),
    page,
    pageSize,
    totalItems,
    totalPages: Math.max(1, Math.ceil(totalItems / pageSize))
  })
})

adminApi.get('/projects/:slug', async (c) => {
  const db = c.get('db')
  const slug = c.req.param('slug')
  const [project] = await db.select().from(projects).where(eq(projects.slug, slug)).limit(1)
  if (!project) throw new HTTPException(404, { message: 'Project not found.' })
  return c.json({ ...project, imageUrl: imageUrl(project.imageKey) })
})

adminApi.post('/projects', async (c) => {
  const db = c.get('db')
  const session = c.get('authSession')!
  const body = await c.req.json<Record<string, unknown>>()
  const input = parseContentInput(body, session.user.id)
  const typeId = typeof body.typeId === 'string' && body.typeId ? body.typeId : null

  const [existing] = await db.select({ id: projects.id }).from(projects).where(eq(projects.slug, input.slug)).limit(1)
  if (existing) throw new HTTPException(409, { message: 'A project with that slug already exists.' })

  const now = new Date()
  const id = crypto.randomUUID()
  await db.insert(projects).values({
    id,
    ...input,
    typeId,
    publishedAt: input.status === 'published' ? now : null,
    createdAt: now,
    updatedAt: now
  })

  await recordAdminAction(c, 'create', 'project', id)
  return c.json({ id, slug: input.slug }, 201)
})

adminApi.put('/projects/:slug', async (c) => {
  const db = c.get('db')
  const session = c.get('authSession')!
  const slug = c.req.param('slug')
  const [existing] = await db.select().from(projects).where(eq(projects.slug, slug)).limit(1)
  if (!existing) throw new HTTPException(404, { message: 'Project not found.' })

  const body = await c.req.json<Record<string, unknown>>()
  const input = parseContentInput(body, session.user.id, existing.imageKey)
  const typeId = typeof body.typeId === 'string' && body.typeId ? body.typeId : null

  if (input.slug !== existing.slug) {
    const [conflict] = await db.select({ id: projects.id }).from(projects).where(and(eq(projects.slug, input.slug), ne(projects.id, existing.id))).limit(1)
    if (conflict) throw new HTTPException(409, { message: 'Another project already uses that slug.' })
  }

  const now = new Date()
  await db.update(projects).set({
    ...input,
    typeId,
    publishedAt: input.status === 'published' ? (existing.publishedAt || now) : null,
    updatedAt: now
  }).where(eq(projects.id, existing.id))

  await recordAdminAction(c, 'update', 'project', existing.id)
  return c.json({ id: existing.id, slug: input.slug })
})

adminApi.delete('/projects/:slug', async (c) => {
  const db = c.get('db')
  const slug = c.req.param('slug')
  const [existing] = await db.select({ id: projects.id }).from(projects).where(eq(projects.slug, slug)).limit(1)
  if (!existing) throw new HTTPException(404, { message: 'Project not found.' })

  await db.delete(projects).where(eq(projects.id, existing.id))
  await recordAdminAction(c, 'delete', 'project', existing.id)
  return c.json({ ok: true })
})

// --- Taxonomies ---
adminApi.get('/taxonomies/:kind', async (c) => {
  const db = c.get('db')
  const table = getTaxonomyTable(c.req.param('kind'))
  const items = await db.select().from(table).orderBy(table.title)
  return c.json({ items })
})

adminApi.post('/taxonomies/:kind', async (c) => {
  const db = c.get('db')
  const kind = c.req.param('kind')
  const table = getTaxonomyTable(kind)
  const body = await c.req.json<Record<string, unknown>>()
  const title = typeof body.title === 'string' ? body.title.trim().slice(0, 80) : ''
  const slug = slugify(body.slug || title)
  const description = typeof body.description === 'string' ? body.description.trim().slice(0, 300) : ''
  if (!title || !slug) throw new HTTPException(400, { message: 'Title and slug are required.' })

  const id = crypto.randomUUID()
  const now = new Date()
  if (kind === 'tags') {
    await db.insert(blogTags).values({ id, title, slug, createdAt: now, updatedAt: now })
  } else if (kind === 'categories') {
    await db.insert(blogCategories).values({ id, title, slug, description, createdAt: now, updatedAt: now })
  } else {
    await db.insert(projectTypes).values({ id, title, slug, description, createdAt: now, updatedAt: now })
  }

  await recordAdminAction(c, 'create', `taxonomy:${kind}`, id)
  return c.json({ id, title, slug }, 201)
})

adminApi.put('/taxonomies/:kind/:id', async (c) => {
  const db = c.get('db')
  const kind = c.req.param('kind')
  const id = c.req.param('id')
  const table = getTaxonomyTable(kind)
  const body = await c.req.json<Record<string, unknown>>()
  const title = typeof body.title === 'string' ? body.title.trim().slice(0, 80) : ''
  const slug = slugify(body.slug || title)
  const description = typeof body.description === 'string' ? body.description.trim().slice(0, 300) : ''
  if (!title || !slug) throw new HTTPException(400, { message: 'Title and slug are required.' })

  const now = new Date()
  if (kind === 'tags') {
    await db.update(blogTags).set({ title, slug, updatedAt: now }).where(eq(blogTags.id, id))
  } else {
    await db.update(table as typeof blogCategories).set({ title, slug, description, updatedAt: now }).where(eq(table.id, id))
  }

  await recordAdminAction(c, 'update', `taxonomy:${kind}`, id)
  return c.json({ id, title, slug })
})

adminApi.delete('/taxonomies/:kind/:id', async (c) => {
  const db = c.get('db')
  const kind = c.req.param('kind')
  const id = c.req.param('id')
  const table = getTaxonomyTable(kind)
  await db.delete(table).where(eq(table.id, id))
  await recordAdminAction(c, 'delete', `taxonomy:${kind}`, id)
  return c.json({ ok: true })
})

// --- Pages ---
adminApi.get('/pages', async (c) => {
  const db = c.get('db')
  const items = await db.select().from(sitePages)
  return c.json({ items })
})

adminApi.get('/pages/:slug', async (c) => {
  const db = c.get('db')
  const [page] = await db.select().from(sitePages).where(eq(sitePages.slug, c.req.param('slug'))).limit(1)
  if (!page) throw new HTTPException(404, { message: 'Page not found.' })
  return c.json(page)
})

adminApi.put('/pages/:slug', async (c) => {
  const db = c.get('db')
  const slug = c.req.param('slug')
  const body = await c.req.json<Record<string, unknown>>()
  const content = typeof body.content === 'string' ? body.content : JSON.stringify(body.content || {})
  const seoTitle = typeof body.seoTitle === 'string' ? body.seoTitle.trim().slice(0, 180) : ''
  const seoDescription = typeof body.seoDescription === 'string' ? body.seoDescription.trim().slice(0, 500) : ''
  const now = new Date()

  await db.insert(sitePages).values({ slug, content, seoTitle, seoDescription, updatedAt: now })
    .onConflictDoUpdate({
      target: sitePages.slug,
      set: { content, seoTitle, seoDescription, updatedAt: now }
    })

  await recordAdminAction(c, 'update', 'site_page', slug)
  return c.json({ slug, updatedAt: now })
})

// --- Contacts ---
adminApi.get('/contacts', async (c) => {
  const db = c.get('db')
  const items = await db.select().from(contactMessages).orderBy(desc(contactMessages.createdAt)).limit(100)
  return c.json({ items })
})

adminApi.patch('/contacts/:id', async (c) => {
  const db = c.get('db')
  const id = c.req.param('id')
  const body = await c.req.json<{ status?: string }>()
  if (!body.status || !['new', 'read', 'replied', 'archived'].includes(body.status)) {
    throw new HTTPException(400, { message: 'Invalid status.' })
  }
  await db.update(contactMessages).set({ status: body.status as 'new' | 'read' | 'replied' | 'archived', updatedAt: new Date() }).where(eq(contactMessages.id, id))
  await recordAdminAction(c, 'update', 'contact_message', id)
  return c.json({ ok: true })
})

adminApi.delete('/contacts/:id', async (c) => {
  const db = c.get('db')
  const id = c.req.param('id')
  await db.delete(contactMessages).where(eq(contactMessages.id, id))
  await recordAdminAction(c, 'delete', 'contact_message', id)
  return c.json({ ok: true })
})

// --- Media, Metrics, Audit ---
adminApi.get('/media', async (c) => {
  const session = c.get('authSession')!
  const list = await c.env.UPLOADS.list({ prefix: `uploads/${session.user.id}/`, limit: 200 })
  return c.json({
    items: list.objects.map(obj => ({
      key: obj.key,
      url: `/api/uploads/${obj.key}`,
      size: obj.size,
      uploaded: obj.uploaded
    }))
  })
})

adminApi.get('/metrics', async (c) => {
  const db = c.get('db')
  const items = await db.select().from(siteMetrics).orderBy(desc(siteMetrics.day)).limit(200)
  return c.json({ items })
})

adminApi.get('/audit', async (c) => {
  const db = c.get('db')
  const items = await db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(100)
  return c.json({ items })
})

// --- Profile ---
adminApi.patch('/profile', async (c) => {
  const db = c.get('db')
  const session = c.get('authSession')!
  const body = await c.req.json<{ name?: string }>()
  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 100) : ''
  if (!name) throw new HTTPException(400, { message: 'Name is required.' })

  await db.update(user).set({ name, updatedAt: new Date() }).where(eq(user.id, session.user.id))
  await recordAdminAction(c, 'update', 'profile', session.user.id)
  return c.json({ ok: true, name })
})

adminApi.post('/profile/password', async (c) => {
  const db = c.get('db')
  const session = c.get('authSession')!
  const body = await c.req.json<{ currentPassword?: string, newPassword?: string }>()
  if (!body.currentPassword || !body.newPassword || body.newPassword.length < 8) {
    throw new HTTPException(400, { message: 'Provide your current password and a new password of at least 8 characters.' })
  }

  const [acc] = await db.select().from(account)
    .where(and(eq(account.userId, session.user.id), eq(account.providerId, 'credential')))
    .limit(1)
  if (!acc?.password) throw new HTTPException(400, { message: 'Password login is not enabled for this account.' })

  const valid = await verifyPassword({ hash: acc.password, password: body.currentPassword })
  if (!valid) throw new HTTPException(401, { message: 'Current password is incorrect.' })

  const newHash = await hashPassword(body.newPassword)
  await db.update(account).set({ password: newHash, updatedAt: new Date() }).where(eq(account.id, acc.id))
  await recordAdminAction(c, 'update', 'password', session.user.id)
  return c.json({ ok: true })
})
