import { desc } from 'drizzle-orm'
import { Hono } from 'hono'
import { auditLogs, blogs, contactMessages, projects, sitePages } from '../db/schema'
import type { AppEnv } from '../env'
import { createAuth } from '../lib/auth'
import { Badge, Button, Card, Empty, FormField, Input } from '../views/components/ui'
import { AdminLayout } from '../views/layouts/AdminLayout'

export const adminRoutes = new Hono<AppEnv>()

const DEFAULT_CSS = '/assets/styles.css'

adminRoutes.get('/dashboard', (c) => c.redirect('/admin', 302))

adminRoutes.use('/admin/*', async (c, next) => {
  const url = new URL(c.req.url)
  const auth = createAuth(c.env, c.get('db'), url.origin)
  const session = await auth.api.getSession({ headers: c.req.raw.headers })
  if (!session?.user) {
    return c.redirect('/login', 302)
  }
  await next()
})

adminRoutes.get('/admin', async (c) => {
  const db = c.get('db')
  const [blogRows, projectRows, contactRows] = await Promise.all([
    db.select().from(blogs).orderBy(desc(blogs.createdAt)).limit(5),
    db.select().from(projects).orderBy(desc(projects.createdAt)).limit(5),
    db.select().from(contactMessages).orderBy(desc(contactMessages.createdAt)).limit(5)
  ])

  return c.html(
    <AdminLayout title="Dashboard" currentPath="/admin" cssHref={DEFAULT_CSS}>
      <div style="display: grid; gap: 1rem; grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr)); margin-bottom: 2rem;">
        <Card>
          <div style="font-size: 0.875rem; color: var(--text-muted);">Recent Blogs</div>
          <div style="font-size: 1.75rem; font-weight: 700; color: var(--text-highlighted);">{blogRows.length}</div>
        </Card>
        <Card>
          <div style="font-size: 0.875rem; color: var(--text-muted);">Recent Projects</div>
          <div style="font-size: 1.75rem; font-weight: 700; color: var(--text-highlighted);">{projectRows.length}</div>
        </Card>
        <Card>
          <div style="font-size: 0.875rem; color: var(--text-muted);">Recent Contacts</div>
          <div style="font-size: 1.75rem; font-weight: 700; color: var(--text-highlighted);">{contactRows.length}</div>
        </Card>
      </div>
    </AdminLayout>
  )
})

adminRoutes.get('/admin/blogs', async (c) => {
  const db = c.get('db')
  const rows = await db.select().from(blogs).orderBy(desc(blogs.createdAt)).limit(50)

  return c.html(
    <AdminLayout title="Blogs" currentPath="/admin/blogs" cssHref={DEFAULT_CSS}>
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.25rem;">
        <h1 style="margin: 0; font-size: 1.25rem; color: var(--text-highlighted);">All Blogs</h1>
        <Button href="/admin/blogs/create" variant="primary" size="sm">New Blog</Button>
      </div>
      {rows.length === 0 ? (
        <Empty title="No blogs yet" />
      ) : (
        <div style="display: flex; flex-direction: column; gap: 0.75rem;">
          {rows.map((row) => (
            <Card>
              <div style="display: flex; align-items: center; justify-content: space-between; gap: 1rem;">
                <div>
                  <div style="font-weight: 600; color: var(--text-highlighted);">{row.seoTitle || row.slug}</div>
                  <div style="font-size: 0.75rem; color: var(--text-muted);">/blogs/{row.slug}</div>
                </div>
                <Badge variant={row.status === 'published' ? 'success' : 'warning'}>{row.status === 'published' ? 'Published' : 'Draft'}</Badge>
              </div>
            </Card>
          ))}
        </div>
      )}
    </AdminLayout>
  )
})

adminRoutes.get('/admin/projects', async (c) => {
  const db = c.get('db')
  const rows = await db.select().from(projects).orderBy(desc(projects.createdAt)).limit(50)

  return c.html(
    <AdminLayout title="Projects" currentPath="/admin/projects" cssHref={DEFAULT_CSS}>
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.25rem;">
        <h1 style="margin: 0; font-size: 1.25rem; color: var(--text-highlighted);">All Projects</h1>
        <Button href="/admin/projects/create" variant="primary" size="sm">New Project</Button>
      </div>
      {rows.length === 0 ? (
        <Empty title="No projects yet" />
      ) : (
        <div style="display: flex; flex-direction: column; gap: 0.75rem;">
          {rows.map((row) => (
            <Card>
              <div style="display: flex; align-items: center; justify-content: space-between; gap: 1rem;">
                <div>
                  <div style="font-weight: 600; color: var(--text-highlighted);">{row.seoTitle || row.slug}</div>
                  <div style="font-size: 0.75rem; color: var(--text-muted);">/projects/{row.slug}</div>
                </div>
                <Badge variant={row.status === 'published' ? 'success' : 'warning'}>{row.status === 'published' ? 'Published' : 'Draft'}</Badge>
              </div>
            </Card>
          ))}
        </div>
      )}
    </AdminLayout>
  )
})

adminRoutes.get('/admin/pages', async (c) => {
  const db = c.get('db')
  const rows = await db.select().from(sitePages).limit(50)
  return c.html(
    <AdminLayout title="Site Pages" currentPath="/admin/pages" cssHref={DEFAULT_CSS}>
      {rows.length === 0 ? (
        <Empty title="No site pages" />
      ) : (
        <div style="display: flex; flex-direction: column; gap: 0.75rem;">
          {rows.map((row) => (
            <Card>
              <div style="font-weight: 600; color: var(--text-highlighted);">{row.seoTitle || row.slug}</div>
              <div style="font-size: 0.75rem; color: var(--text-muted);">/{row.slug}</div>
            </Card>
          ))}
        </div>
      )}
    </AdminLayout>
  )
})

adminRoutes.get('/admin/media', (c) => {
  return c.html(
    <AdminLayout title="Media" currentPath="/admin/media" cssHref={DEFAULT_CSS}>
      <Card>
        <p style="margin: 0; color: var(--text-muted);">Upload and manage R2 media assets via <code>/api/uploads</code>.</p>
      </Card>
    </AdminLayout>
  )
})

adminRoutes.get('/admin/contacts', async (c) => {
  const db = c.get('db')
  const rows = await db.select().from(contactMessages).orderBy(desc(contactMessages.createdAt)).limit(50)
  return c.html(
    <AdminLayout title="Contacts" currentPath="/admin/contacts" cssHref={DEFAULT_CSS}>
      {rows.length === 0 ? (
        <Empty title="No contact messages" />
      ) : (
        <div style="display: flex; flex-direction: column; gap: 0.75rem;">
          {rows.map((row) => (
            <Card>
              <div style="font-weight: 600; color: var(--text-highlighted);">{row.name} ({row.email})</div>
              <p style="margin: 0.5rem 0 0; font-size: 0.875rem; color: var(--text-muted);">{row.message}</p>
            </Card>
          ))}
        </div>
      )}
    </AdminLayout>
  )
})

adminRoutes.get('/admin/audit', async (c) => {
  const db = c.get('db')
  const rows = await db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(50)
  return c.html(
    <AdminLayout title="Audit Log" currentPath="/admin/audit" cssHref={DEFAULT_CSS}>
      {rows.length === 0 ? (
        <Empty title="No audit events" />
      ) : (
        <div style="display: flex; flex-direction: column; gap: 0.5rem;">
          {rows.map((row) => (
            <Card>
              <div style="font-size: 0.875rem; color: var(--text-highlighted);">{row.action}</div>
              <div style="font-size: 0.75rem; color: var(--text-muted);">{row.entity} {row.entityId ?? ''}</div>
            </Card>
          ))}
        </div>
      )}
    </AdminLayout>
  )
})

adminRoutes.get('/admin/settings/profile', (c) => {
  return c.html(
    <AdminLayout title="Profile Settings" currentPath="/admin/settings/profile" cssHref={DEFAULT_CSS}>
      <Card>
        <form method="post" action="/api/admin/profile" style="display: flex; flex-direction: column; gap: 1rem; max-width: 28rem;">
          <FormField label="Display Name" forId="profile-name">
            <Input id="profile-name" name="name" placeholder="Saroj Poudel" />
          </FormField>
          <Button type="submit" variant="primary">Save Profile</Button>
        </form>
      </Card>
    </AdminLayout>
  )
})
