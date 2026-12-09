// Filter form URL sync

const filterForm = document.querySelector<HTMLFormElement>('[data-filter-form]')
filterForm?.addEventListener('submit', (e) => {
  e.preventDefault()
  const q = new FormData(filterForm).get('q')?.toString().trim() || ''
  const url = new URL(window.location.href)
  if (q) url.searchParams.set('q', q)
  else url.searchParams.delete('q')
  url.searchParams.delete('page')
  window.location.href = url.toString()
})
