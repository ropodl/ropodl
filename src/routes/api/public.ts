import { and, asc, count, desc, eq, exists, gt, ilike, inArray, lt, ne, not, or, sql } from 'drizzle-orm'
import { Hono } from 'hono'
import { HTTPException } from 'hono/http-exception'
import type { BlogPostFormat } from '../../../shared/types/blog-post-format'
import { blogs, blogCategories, blogTagLinks, blogTags, projects, projectTypes, sitePages } from '../../db/schema'
import type { AppEnv } from '../../env'
import { getVideoEmbedUrl } from '../../lib/blog-post-formats'
import { imageUrl, sanitizeRichContent } from '../../lib/content'

export const publicApi = new Hono<AppEnv>()

publicApi.get('/blogs', async (c) => {
  const db = c.get('db')
  const requestedSize = Number.parseInt(c.req.query('pageSize') || '10', 10)
  const pageSize = [2, 10, 25, 50].includes(requestedSize) ? requestedSize : 10
  const categorySlug = c.req.query('category') || ''
  const tagSlug = c.req.query('tag') || ''
  const search = (c.req.query('q') || '').trim().slice(0, 100)
  const postFormat = c.req.query('format') || ''
  const requestedPage = Number.parseInt(c.req.query('page') || '1', 10)
  const searchPattern = `%${search}%`

  const where = and(
    eq(blogs.status, 'published'),
    postFormat ? eq(blogs.postFormat, postFormat as BlogPostFormat) : undefined,
    categorySlug ? inArray(blogs.categoryId, db.select({ id: blogCategories.id }).from(blogCategories).where(eq(blogCategories.slug, categorySlug))) : undefined,
    tagSlug ? inArray(blogs.id, db.select({ blogId: blogTagLinks.blogId }).from(blogTagLinks).innerJoin(blogTags, eq(blogTagLinks.tagId, blogTags.id)).where(eq(blogTags.slug, tagSlug))) : undefined,
    search
      ? or(
          ilike(blogs.title, searchPattern),
          ilike(blogs.summary, searchPattern),
          inArray(blogs.categoryId, db.select({ id: blogCategories.id }).from(blogCategories).where(ilike(blogCategories.title, searchPattern))),
          inArray(blogs.id, db.select({ blogId: blogTagLinks.blogId }).from(blogTagLinks).innerJoin(blogTags, eq(blogTagLinks.tagId, blogTags.id)).where(ilike(blogTags.title, searchPattern)))
        )
      : undefined
  )

  const fetchPage = (page: number) => {
    const offset = (page - 1) * pageSize
    const pageIds = db.select({ id: blogs.id }).from(blogs).where(where).orderBy(desc(blogs.createdAt), desc(blogs.id)).limit(pageSize).offset(offset)
    return Promise.all([
      db.select({ title: blogCategories.title, slug: blogCategories.slug }).from(blogCategories).where(eq(blogCategories.slug, categorySlug)).limit(1),
      db.select({ title: blogTags.title, slug: blogTags.slug }).from(blogTags).where(eq(blogTags.slug, tagSlug)).limit(1),
      db.select({ total: count() }).from(blogs).where(where),
      db.select({
        id: blogs.id,
        title: blogs.title,
        slug: blogs.slug,
        summary: blogs.summary,
        imageKey: blogs.imageKey,
        postFormat: blogs.postFormat,
        createdAt: blogs.createdAt,
        publishedAt: blogs.publishedAt,
        categoryTitle: sql<string | null>`${blogCategories.title}`.as('categoryTitle'),
        categorySlug: sql<string | null>`${blogCategories.slug}`.as('categorySlug')
      }).from(blogs)
        .leftJoin(blogCategories, eq(blogs.categoryId, blogCategories.id))
        .where(where)
        .orderBy(desc(blogs.createdAt), desc(blogs.id))
        .limit(pageSize)
        .offset(offset),
      db.select({ blogId: blogTagLinks.blogId, title: blogTags.title, slug: blogTags.slug }).from(blogTagLinks).innerJoin(blogTags, eq(blogTagLinks.tagId, blogTags.id)).where(inArray(blogTagLinks.blogId, pageIds))
    ])
  }

  let page = Math.max(Number.isFinite(requestedPage) ? requestedPage : 1, 1)
  let result = await fetchPage(page)
  const total = result[2][0]?.total || 0
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  if (page > totalPages) {
    page = totalPages
    result = await fetchPage(page)
  }
  const [[category], [tag], , posts, tags] = result

  return c.json({
    items: posts.map(({ categoryTitle, categorySlug, ...post }) => ({
      ...post,
      category: categoryTitle && categorySlug ? { blogId: post.id, title: categoryTitle, slug: categorySlug } : null,
      tags: tags.filter(item => item.blogId === post.id).map(({ title, slug }) => ({ title, slug })),
      imageUrl: imageUrl(post.imageKey)
    })),
    category: category || null,
    tag: tag || null,
    page,
    pageSize,
    totalItems: total,
    totalPages
  })
})

publicApi.get('/blogs/:slug', async (c) => {
  const db = c.get('db')
  const slug = c.req.param('slug')
  const [post] = await db.select().from(blogs)
    .where(and(eq(blogs.slug, slug), eq(blogs.status, 'published')))
    .limit(1)

  if (!post) throw new HTTPException(404, { message: 'Article not found.' })

  const hasCategory = exists(db.select({ id: blogCategories.id }).from(blogCategories).where(eq(blogCategories.id, post.categoryId ?? '')))
  const hasTags = exists(db.select({ blogId: blogTagLinks.blogId }).from(blogTagLinks).where(eq(blogTagLinks.blogId, post.id)))
  const sharedTagPosts = db.select({ blogId: blogTagLinks.blogId }).from(blogTagLinks)
    .where(inArray(blogTagLinks.tagId, db.select({ tagId: blogTagLinks.tagId }).from(blogTagLinks).where(eq(blogTagLinks.blogId, post.id))))
  const relatedCondition = or(
    post.categoryId ? and(eq(blogs.categoryId, post.categoryId), hasCategory) : undefined,
    inArray(blogs.id, sharedTagPosts),
    and(not(hasCategory), not(hasTags))
  )
  const adjacentSelection = { title: blogs.title, slug: blogs.slug }
  const adjacentBase = eq(blogs.status, 'published')

  const [categoryRows, tags, relatedRows, previousRows, nextRows] = await Promise.all([
    db.select({ title: blogCategories.title, slug: blogCategories.slug }).from(blogCategories).where(eq(blogCategories.id, post.categoryId ?? '')).limit(1),
    db.select({ title: blogTags.title, slug: blogTags.slug }).from(blogTagLinks).innerJoin(blogTags, eq(blogTagLinks.tagId, blogTags.id)).where(eq(blogTagLinks.blogId, post.id)),
    db.select({ id: blogs.id, title: blogs.title, slug: blogs.slug, summary: blogs.summary, imageKey: blogs.imageKey, createdAt: blogs.createdAt })
      .from(blogs).where(and(eq(blogs.status, 'published'), ne(blogs.id, post.id), relatedCondition)).orderBy(desc(blogs.createdAt)).limit(3),
    db.select(adjacentSelection).from(blogs)
      .where(and(adjacentBase, or(lt(blogs.createdAt, post.createdAt), and(eq(blogs.createdAt, post.createdAt), lt(blogs.id, post.id)))))
      .orderBy(desc(blogs.createdAt), desc(blogs.id))
      .limit(1),
    db.select(adjacentSelection).from(blogs)
      .where(and(adjacentBase, or(gt(blogs.createdAt, post.createdAt), and(eq(blogs.createdAt, post.createdAt), gt(blogs.id, post.id)))))
      .orderBy(asc(blogs.createdAt), asc(blogs.id))
      .limit(1)
  ])
  const related = relatedRows.map(item => ({ ...item, imageUrl: imageUrl(item.imageKey) }))
  return c.json({
    ...post,
    content: sanitizeRichContent(post.content),
    videoEmbedUrl: post.postFormat === 'video' ? getVideoEmbedUrl(post.formatUrl) : null,
    category: categoryRows[0] || null,
    tags,
    imageUrl: imageUrl(post.imageKey),
    related,
    previous: previousRows[0] || null,
    next: nextRows[0] || null
  })
})

publicApi.get('/projects', async (c) => {
  const db = c.get('db')
  const typeSlug = c.req.query('type') || ''
  const search = (c.req.query('q') || '').trim().slice(0, 100)
  const requestedSize = Number.parseInt(c.req.query('pageSize') || '10', 10)
  const pageSize = [2, 10, 25, 50].includes(requestedSize) ? requestedSize : 10
  const requestedPage = Number.parseInt(c.req.query('page') || '1', 10)

  const where = and(
    eq(projects.status, 'published'),
    typeSlug ? inArray(projects.typeId, db.select({ id: projectTypes.id }).from(projectTypes).where(eq(projectTypes.slug, typeSlug))) : undefined,
    search ? or(ilike(projects.title, `%${search}%`), ilike(projects.summary, `%${search}%`)) : undefined
  )

  const fetchPage = (page: number) => Promise.all([
    db.select({ title: projectTypes.title, slug: projectTypes.slug }).from(projectTypes).where(eq(projectTypes.slug, typeSlug)).limit(1),
    db.select({ total: count() }).from(projects).where(where),
    db.select({
      id: projects.id,
      title: projects.title,
      slug: projects.slug,
      summary: projects.summary,
      imageKey: projects.imageKey,
      typeId: projects.typeId,
      createdAt: projects.createdAt,
      typeTitle: sql<string | null>`${projectTypes.title}`.as('typeTitle'),
      typeSlug: sql<string | null>`${projectTypes.slug}`.as('typeSlug')
    }).from(projects)
      .leftJoin(projectTypes, eq(projects.typeId, projectTypes.id))
      .where(where)
      .orderBy(desc(projects.createdAt), desc(projects.id))
      .limit(pageSize)
      .offset((page - 1) * pageSize)
  ])

  let page = Math.max(Number.isFinite(requestedPage) ? requestedPage : 1, 1)
  let result = await fetchPage(page)
  const total = result[1][0]?.total || 0
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  if (page > totalPages) {
    page = totalPages
    result = await fetchPage(page)
  }
  const [[selectedType], , items] = result

  return c.json({
    items: items.map(({ typeTitle, typeSlug, ...item }) => ({
      ...item,
      type: item.typeId && typeTitle && typeSlug ? { id: item.typeId, title: typeTitle, slug: typeSlug } : null,
      imageUrl: imageUrl(item.imageKey)
    })),
    type: selectedType || null,
    page,
    pageSize,
    totalItems: total,
    totalPages
  })
})

publicApi.get('/projects/:slug', async (c) => {
  const db = c.get('db')
  const slug = c.req.param('slug')
  const [project] = await db.select().from(projects)
    .where(and(eq(projects.slug, slug), eq(projects.status, 'published')))
    .limit(1)
  if (!project) throw new HTTPException(404, { message: 'Project not found.' })

  const [typeRows, relatedRows] = await Promise.all([
    project.typeId
      ? db.select({ id: projectTypes.id, title: projectTypes.title, slug: projectTypes.slug }).from(projectTypes).where(eq(projectTypes.id, project.typeId)).limit(1)
      : Promise.resolve([]),
    db.select({ id: projects.id, title: projects.title, slug: projects.slug, summary: projects.summary, imageKey: projects.imageKey, createdAt: projects.createdAt })
      .from(projects).where(and(eq(projects.status, 'published'), ne(projects.id, project.id))).orderBy(desc(projects.createdAt)).limit(3)
  ])

  return c.json({
    ...project,
    content: sanitizeRichContent(project.content),
    type: typeRows[0] || null,
    imageUrl: imageUrl(project.imageKey),
    related: relatedRows.map(item => ({ ...item, imageUrl: imageUrl(item.imageKey) }))
  })
})

publicApi.get('/search', async (c) => {
  const db = c.get('db')
  const rawQuery = c.req.query('q') || ''
  const query = rawQuery.trim().replace(/\s+/g, ' ').slice(0, 80)
  if (query.length < 2) return c.json({ items: [] })

  const pattern = `%${query.replace(/[%_\\]/g, '')}%`
  if (pattern === '%%') return c.json({ items: [] })

  const [articles, matchingProjects] = await Promise.all([
    db.select({ title: blogs.title, summary: blogs.summary, slug: blogs.slug, createdAt: blogs.createdAt })
      .from(blogs)
      .where(and(eq(blogs.status, 'published'), or(ilike(blogs.title, pattern), ilike(blogs.summary, pattern))))
      .orderBy(desc(blogs.createdAt))
      .limit(5),
    db.select({ title: projects.title, summary: projects.summary, slug: projects.slug, createdAt: projects.createdAt, type: projectTypes.title })
      .from(projects)
      .leftJoin(projectTypes, eq(projects.typeId, projectTypes.id))
      .where(and(eq(projects.status, 'published'), or(ilike(projects.title, pattern), ilike(projects.summary, pattern))))
      .orderBy(desc(projects.createdAt))
      .limit(5)
  ])

  return c.json({
    items: [
      ...articles.map(item => ({ ...item, kind: 'Article' as const, url: `/blogs/${item.slug}`, detail: 'Blog article' })),
      ...matchingProjects.map(item => ({ ...item, kind: 'Project' as const, url: `/projects/${item.slug}`, detail: item.type || 'Project' }))
    ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  })
})

publicApi.get('/blog-categories', async (c) => {
  const db = c.get('db')
  const items = await db.select({ id: blogCategories.id, title: blogCategories.title, slug: blogCategories.slug, description: blogCategories.description })
    .from(blogCategories).orderBy(asc(blogCategories.title))
  return c.json({ items })
})

publicApi.get('/blog-tags', async (c) => {
  const db = c.get('db')
  const items = await db.select({ id: blogTags.id, title: blogTags.title, slug: blogTags.slug })
    .from(blogTags).orderBy(asc(blogTags.title))
  return c.json({ items })
})

publicApi.get('/project-types', async (c) => {
  const db = c.get('db')
  const items = await db.select({ id: projectTypes.id, title: projectTypes.title, slug: projectTypes.slug, description: projectTypes.description })
    .from(projectTypes).orderBy(asc(projectTypes.title))
  return c.json({ items })
})

publicApi.get('/pages/:slug', async (c) => {
  const db = c.get('db')
  const slug = c.req.param('slug')
  const [page] = await db.select().from(sitePages).where(eq(sitePages.slug, slug)).limit(1)
  if (!page) throw new HTTPException(404, { message: 'Page not found.' })
  return c.json(page)
})
