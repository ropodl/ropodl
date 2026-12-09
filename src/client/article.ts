// Article interactivity: localStorage bookmarks, /saved hydration, code copy

const STORAGE_KEY = 'ropodl:article-bookmarks:v1'

interface Bookmark {
  slug: string
  title: string
  savedAt: number
}

function getBookmarks(): Bookmark[] {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')
  } catch {
    return []
  }
}

function saveBookmarks(items: Bookmark[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
}

const bookmarkBtn = document.querySelector<HTMLButtonElement>('[data-bookmark-slug]')
if (bookmarkBtn) {
  const slug = bookmarkBtn.dataset.bookmarkSlug || ''
  const title = bookmarkBtn.dataset.bookmarkTitle || slug
  const syncLabel = () => {
    const exists = getBookmarks().some((b) => b.slug === slug)
    bookmarkBtn.textContent = exists ? 'Saved' : 'Save'
  }
  syncLabel()
  bookmarkBtn.addEventListener('click', () => {
    const items = getBookmarks()
    const idx = items.findIndex((b) => b.slug === slug)
    if (idx >= 0) items.splice(idx, 1)
    else items.unshift({ slug, title, savedAt: Date.now() })
    saveBookmarks(items)
    syncLabel()
  })
}

const savedList = document.querySelector<HTMLElement>('[data-saved-list]')
if (savedList) {
  const items = getBookmarks()
  if (items.length > 0) {
    savedList.innerHTML = `<div style="display: flex; flex-direction: column; gap: 0.75rem;">${items
      .map((b) => `<a href="/blogs/${b.slug}" class="card card-interactive"><strong>${b.title}</strong></a>`)
      .join('')}</div>`
  }
}

document.querySelectorAll<HTMLButtonElement>('[data-copy-code]').forEach((btn) => {
  btn.addEventListener('click', async () => {
    const code = btn.dataset.copyCode || ''
    await navigator.clipboard?.writeText(code)
    const prev = btn.textContent
    btn.textContent = 'Copied'
    setTimeout(() => {
      btn.textContent = prev
    }, 1500)
  })
})
