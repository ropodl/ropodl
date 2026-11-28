import { and, count, desc, eq, inArray, like, or, sql } from 'void/db'
import { db } from '../../db'
import { blogs, blogCategories, blogTagLinks, blogTags } from '../../db/schema'
import type { BlogPostFormat } from '../../../shared/types/blog-post-format'
import { imageUrl } from '../../utils/content'

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const requestedSize = Number.parseInt(String(query.pageSize || '10'), 10)
  const pageSize = [2, 10, 25, 50].includes(requestedSize) ? requestedSize : 10
  const categorySlug = typeof query.category === 'string' ? query.category : ''
  const tagSlug = typeof query.tag === 'string' ? query.tag : ''
  const search = typeof query.q === 'string' ? query.q.trim().slice(0, 100) : ''
  const postFormat = typeof query.format === 'string' ? query.format : ''
  const requestedPage = Number.parseInt(String(query.page || '1'), 10)
  const searchPattern = `%${search}%`
  // Filters resolve slugs in SQL, so an unknown slug simply matches no posts.
  const where = and(
    eq(blogs.status, 'published'),
    postFormat ? eq(blogs.postFormat, postFormat as BlogPostFormat) : undefined,
    categorySlug ? inArray(blogs.categoryId, db.select({ id: blogCategories.id }).from(blogCategories).where(eq(blogCategories.slug, categorySlug))) : undefined,
    tagSlug ? inArray(blogs.id, db.select({ blogId: blogTagLinks.blogId }).from(blogTagLinks).innerJoin(blogTags, eq(blogTagLinks.tagId, blogTags.id)).where(eq(blogTags.slug, tagSlug))) : undefined,
    search
      ? or(
          like(blogs.title, searchPattern),
          like(blogs.summary, searchPattern),
          inArray(blogs.categoryId, db.select({ id: blogCategories.id }).from(blogCategories).where(like(blogCategories.title, searchPattern))),
          inArray(blogs.id, db.select({ blogId: blogTagLinks.blogId }).from(blogTagLinks).innerJoin(blogTags, eq(blogTagLinks.tagId, blogTags.id)).where(like(blogTags.title, searchPattern)))
        )
      : undefined
  )

  // Fetch page metadata and content concurrently from PostgreSQL.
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
        // These aliases avoid collisions with the blog's title and category fields.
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
  // Out-of-range pages are clamped to the last page, which costs a second round trip only in that case.
  if (page > totalPages) {
    page = totalPages
    result = await fetchPage(page)
  }
  const [[category], [tag], , posts, tags] = result

  return {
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
  }
})
