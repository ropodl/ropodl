// Contact form submission

const form = document.querySelector<HTMLFormElement>('[data-contact-form]')
const statusEl = document.querySelector<HTMLElement>('[data-contact-status]')

form?.addEventListener('submit', async (e) => {
  e.preventDefault()
  const data = Object.fromEntries(new FormData(form).entries())
  if (statusEl) statusEl.textContent = 'Sending...'
  try {
    const res = await fetch('/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    })
    if (res.ok) {
      form.reset()
      if (statusEl) statusEl.innerHTML = '<div class="alert alert-success">Message sent successfully.</div>'
    } else {
      if (statusEl) statusEl.innerHTML = '<div class="alert alert-error">Failed to send message. Please try again.</div>'
    }
  } catch {
    if (statusEl) statusEl.innerHTML = '<div class="alert alert-error">Network error. Please try again.</div>'
  }
})
