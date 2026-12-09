import type { Child } from 'hono/jsx'
import { Document, type DocumentProps } from './Document'
import { Icon } from '../components/Icon'

export interface AdminLayoutProps extends Omit<DocumentProps, 'children' | 'noindex'> {
  currentPath?: string
  userName?: string
  children?: Child
}

const ADMIN_NAV = [
  { label: 'Dashboard', href: '/admin', icon: 'layout-dashboard' },
  { label: 'Blogs', href: '/admin/blogs', icon: 'file-text' },
  { label: 'Projects', href: '/admin/projects', icon: 'folder' },
  { label: 'Pages', href: '/admin/pages', icon: 'file-text' },
  { label: 'Media', href: '/admin/media', icon: 'image' },
  { label: 'Contacts', href: '/admin/contacts', icon: 'mail' },
  { label: 'Audit Log', href: '/admin/audit', icon: 'shield-alert' },
  { label: 'Profile', href: '/admin/settings/profile', icon: 'settings' }
]

export function AdminLayout({
  currentPath = '/admin',
  userName = 'Admin',
  children,
  ...docProps
}: AdminLayoutProps) {
  return (
    <Document {...docProps} noindex={true}>
      <div class="admin-workspace">
        <aside class="admin-sidebar" aria-label="Admin navigation">
          <div style="display: flex; align-items: center; justify-content: space-between; padding-inline: 0.5rem;">
            <a href="/admin" class="site-brand">
              <span>ropodl CMS</span>
            </a>
            <a href="/" class="btn btn-ghost btn-sm" aria-label="View public site">
              <Icon name="home" size={16} />
            </a>
          </div>

          <nav class="admin-sidebar-nav">
            {ADMIN_NAV.map((item) => {
              const isCurrent =
                item.href === '/admin'
                  ? currentPath === '/admin'
                  : currentPath.startsWith(item.href)
              return (
                <a
                  href={item.href}
                  class="admin-nav-link"
                  aria-current={isCurrent ? 'page' : undefined}
                >
                  <Icon name={item.icon} size={16} />
                  <span>{item.label}</span>
                </a>
              )
            })}
          </nav>

          <div style="margin-top: auto; padding-top: 1rem; border-top: 1px solid var(--border-default);">
            <form method="post" action="/api/auth/sign-out">
              <button type="submit" class="admin-nav-link" style="width: 100%; border: 0; background: transparent; cursor: pointer;">
                <Icon name="log-out" size={16} />
                <span>Sign out</span>
              </button>
            </form>
          </div>
        </aside>

        <div class="admin-main-wrap">
          <header class="admin-topbar">
            <div style="font-size: 0.875rem; font-weight: 600; color: var(--text-highlighted);">
              {docProps.title}
            </div>
            <div style="font-size: 0.8125rem; color: var(--text-muted);">
              {userName}
            </div>
          </header>

          <main id="main-content" class="admin-main">
            {children}
          </main>
        </div>
      </div>

      <div class="toast-region" aria-live="polite" aria-atomic="true" data-toast-region="true" />
    </Document>
  )
}
