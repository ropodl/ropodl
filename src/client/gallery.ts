// Native <dialog> image lightbox

const triggers = document.querySelectorAll<HTMLButtonElement>('[data-gallery-item]')
if (triggers.length > 0) {
  const dialog = document.createElement('dialog')
  dialog.className = 'modal'
  dialog.style.maxWidth = '56rem'
  dialog.innerHTML = `
    <div style="display: flex; justify-content: flex-end; margin-bottom: 0.5rem;">
      <button type="button" class="btn btn-ghost btn-sm" data-gallery-close>Close</button>
    </div>
    <img data-gallery-img alt="" style="width: 100%; height: auto; border-radius: var(--radius-md);" />
  `
  document.body.appendChild(dialog)

  const img = dialog.querySelector<HTMLImageElement>('[data-gallery-img]')
  dialog.querySelector('[data-gallery-close]')?.addEventListener('click', () => dialog.close())
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close()
  })

  triggers.forEach((btn) => {
    btn.addEventListener('click', () => {
      if (img) img.src = btn.dataset.galleryItem || ''
      dialog.showModal()
    })
  })
}
