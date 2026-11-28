import { desc, eq } from 'void/db'
import { db } from '../db'
import { blogs, projects } from '../db/schema'

// Read content in the sitemap request so the database is available at runtime.
export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('sitemap:input', async (ctx) => {
    const [posts, works] = await Promise.all([
      db.select({ slug: blogs.slug, updatedAt: blogs.updatedAt }).from(blogs).where(eq(blogs.status, 'published')).orderBy(desc(blogs.createdAt)),
      db.select({ slug: projects.slug, updatedAt: projects.updatedAt }).from(projects).where(eq(projects.status, 'published')).orderBy(desc(projects.createdAt))
    ])
    ctx.urls.push(
      ...posts.map(post => ({ loc: `/blogs/${encodeURIComponent(post.slug)}`, lastmod: post.updatedAt })),
      ...works.map(work => ({ loc: `/projects/${encodeURIComponent(work.slug)}`, lastmod: work.updatedAt }))
    )
  })
})
