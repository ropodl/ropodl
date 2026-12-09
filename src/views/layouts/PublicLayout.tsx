import type { Child } from 'hono/jsx'
import { Document, type DocumentProps } from './Document'
import { Icon } from '../components/Icon'
import { Button } from '../components/ui'

export interface PublicLayoutProps extends Omit<DocumentProps, 'children'> {
  currentPath?: string
  children?: Child
}

const NAV_ITEMS = [
  { label: 'Blog', href: '/blogs' },
  { label: 'Projects', href: '/projects' },
  { label: 'About', href: '/about' },
  { label: 'Contact', href: '/contact' }
]

export function PublicLayout({
  currentPath = '/',
  children,
  ...docProps
}: PublicLayoutProps) {
  return (
    <Document {...docProps}>
      <a href="#main-content" class="skip-link">
        Skip to content
      </a>

      <header class="site-header nav-backdrop site-nav-header" style="position: sticky; top: 1rem; z-index: 50; padding-inline: 1rem; background: transparent; border: 0;">
        <div class="container" style="display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: 0.75rem 1.25rem; border-radius: 1rem; border: 1px solid var(--border-default); background: rgb(24 24 27 / 72%); backdrop-filter: blur(12px);">
          <a href="/" class="site-brand" aria-label="ropodl home" style="display: inline-flex; align-items: center;">
            <img src="/icon-v2.svg" alt="ropodl" width="28" height="28" style="width: 1.75rem; height: 1.75rem;" />
          </a>

          <div style="display: flex; align-items: center; gap: 1.25rem;">
            <nav class="site-nav" aria-label="Primary" style="display: flex; align-items: center; gap: 1.25rem;">
              {NAV_ITEMS.map((item) => {
                const isCurrent = currentPath.startsWith(item.href)
                return (
                  <a
                    href={item.href}
                    class="site-nav-link"
                    aria-current={isCurrent ? 'page' : undefined}
                  >
                    {item.label}
                  </a>
                )
              })}
            </nav>

            <button
              type="button"
              class="btn btn-ghost btn-sm"
              aria-label="Search site"
              data-open-search="true"
              style="display: inline-flex; align-items: center; gap: 0.5rem; color: var(--text-muted);"
            >
              <Icon name="search" size={16} />
              <span style="font-size: 0.875rem;">Search</span>
              <kbd style="font-family: var(--font-mono); font-size: 0.7rem; padding: 0.1rem 0.35rem; border-radius: 0.25rem; border: 1px solid var(--border-default); color: var(--text-dimmed);">⌘K</kbd>
            </button>
          </div>
        </div>
      </header>

      <dialog class="modal" data-site-search="true" aria-label="Site search">
        <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 1rem;">
          <strong style="color: var(--text-highlighted);">Search</strong>
          <button
            type="button"
            class="btn btn-ghost btn-sm"
            data-close-search="true"
            aria-label="Close search"
          >
            <Icon name="x" size={16} />
          </button>
        </div>
        <input
          type="search"
          class="input"
          placeholder="Search blogs and projects..."
          data-search-input="true"
          autocomplete="off"
        />
        <div data-search-results="true" style="margin-top: 1rem;" />
      </dialog>

      <main id="main-content" class="site-main container">
        {children}
      </main>

      <footer class="site-footer">
        <div class="container site-footer-inner">
          <div>&copy; {new Date().getFullYear()} Saroj Poudel (ropodl)</div>
          <div class="site-footer-links">
            <a href="/saved">Saved</a>
            <a href="/feed.xml" aria-label="RSS Feed" style="display: inline-flex; align-items: center; gap: 0.25rem;">
              <Icon name="rss" size={14} />
              <span>RSS</span>
            </a>
            <a href="/contact">Contact</a>
          </div>
        </div>
      </footer>
    </Document>
  )
}
