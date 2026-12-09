// Public shell interactivity: SiteSearch dialog, admin nav reveal, SW registration

const searchDialog = document.querySelector<HTMLDialogElement>('[data-site-search]')
const openBtn = document.querySelector<HTMLButtonElement>('[data-open-search]')
const closeBtn = document.querySelector<HTMLButtonElement>('[data-close-search]')
const searchInput = document.querySelector<HTMLInputElement>('[data-search-input]')
const searchResults = document.querySelector<HTMLElement>('[data-search-results]')

function openSearch() {
  if (!searchDialog) return
  searchDialog.showModal()
  searchInput?.focus()
}

openBtn?.addEventListener('click', openSearch)
closeBtn?.addEventListener('click', () => searchDialog?.close())
searchDialog?.addEventListener('click', (e) => {
  if (e.target === searchDialog) searchDialog.close()
})

document.addEventListener('keydown', (e) => {
  if ((e.key === '/' && !['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')) {
    e.preventDefault()
    openSearch()
  }
})

let timer: number | undefined
searchInput?.addEventListener('input', () => {
  window.clearTimeout(timer)
  const q = searchInput.value.trim()
  if (!q) {
    if (searchResults) searchResults.innerHTML = ''
    return
  }
  timer = window.setTimeout(async () => {
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`)
      if (!res.ok || !searchResults) return
      const data = (await res.json()) as { blogs?: { title: string; slug: string }[]; projects?: { title: string; slug: string }[] }
      const items = [
        ...(data.blogs || []).map((b) => `<a href="/blogs/${b.slug}" class="admin-nav-link">${b.title}</a>`),
        ...(data.projects || []).map((p) => `<a href="/projects/${p.slug}" class="admin-nav-link">${p.title}</a>`)
      ]
      searchResults.innerHTML = items.length ? items.join('') : '<p style="color: var(--text-muted); font-size: 0.875rem;">No results found.</p>'
    } catch {
      // ignore network errors
    }
  }, 200)
})

const revealAdmin = () => {
  const link = document.querySelector<HTMLElement>('[data-admin-nav-link]')
  if (!link) return
  fetch('/api/auth/get-session')
    .then((r) => (r.ok ? (r.json() as Promise<{ user?: unknown }>) : null))
    .then((data) => {
      if (data?.user) link.hidden = false
    })
    .catch(() => {})
}

if ('requestIdleCallback' in window) {
  window.requestIdleCallback(revealAdmin)
} else {
  setTimeout(revealAdmin, 300)
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {})
}
