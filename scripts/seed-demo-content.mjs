import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'

if (process.argv.includes('--remote')) {
  throw new Error('Demo content is local only. This script does not support a remote PostgreSQL database or R2.')
}

const node = process.execPath
const directory = mkdtempSync(join(tmpdir(), 'project-demo-seed-'))
const sqlFile = join(directory, 'seed.sql')
const voidCli = join(process.cwd(), 'node_modules', '.bin', process.platform === 'win32' ? 'void.cmd' : 'void')
const quote = value => `'${String(value).replaceAll('\'', '\'\'')}'`

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { encoding: 'utf8', ...options })
  if (result.error) throw result.error
  if (result.status !== 0) {
    if (result.stdout) process.stderr.write(result.stdout)
    if (result.stderr) process.stderr.write(result.stderr)
    throw new Error(`${command} exited with status ${result.status}.`)
  }
  return result.stdout || ''
}

try {
  run(voidCli, ['db', 'migrate'], { stdio: 'inherit' })
  run(node, ['scripts/seed-admin.mjs'], { stdio: 'inherit' })

  const now = new Date()
  const timestamp = date => quote(date.toISOString())
  const statements = []
  const rows = (count, callback) => Array.from({ length: count }, (_, index) => callback(index + 1))
  const values = parts => parts.join(',\n')

  if (process.argv.includes('--clear')) {
    statements.push(`DELETE FROM blog_tag_links WHERE "blogId" LIKE 'demo-blog-%';`)
    statements.push(`DELETE FROM blog_category_links WHERE "blogId" LIKE 'demo-blog-%';`)
    statements.push(`DELETE FROM project_type_links WHERE "projectId" LIKE 'demo-project-%';`)
    statements.push(`DELETE FROM blogs WHERE id LIKE 'demo-blog-%';`)
    statements.push(`DELETE FROM projects WHERE id LIKE 'demo-project-%';`)
    statements.push(`DELETE FROM blog_categories WHERE id LIKE 'demo-category-%';`)
    statements.push(`DELETE FROM blog_tags WHERE id LIKE 'demo-tag-%';`)
    statements.push(`DELETE FROM project_types WHERE id LIKE 'demo-type-%';`)
    statements.push(`DELETE FROM contact_messages WHERE id LIKE 'demo-contact-%';`)
  } else {
    statements.push(`INSERT INTO blog_categories (id, title, slug, description, "createdAt", "updatedAt") VALUES ${values(rows(100, i => `(${quote(`demo-category-${String(i).padStart(3, '0')}`)}, ${quote(`Demo category ${String(i).padStart(3, '0')}`)}, ${quote(`demo-category-${String(i).padStart(3, '0')}`)}, ${quote('Generated local demo category.')}, ${timestamp(now)}, ${timestamp(now)})`))} ON CONFLICT DO NOTHING;`)
    statements.push(`INSERT INTO blog_tags (id, title, slug, "createdAt", "updatedAt") VALUES ${values(rows(100, i => `(${quote(`demo-tag-${String(i).padStart(3, '0')}`)}, ${quote(`Demo tag ${String(i).padStart(3, '0')}`)}, ${quote(`demo-tag-${String(i).padStart(3, '0')}`)}, ${timestamp(now)}, ${timestamp(now)})`))} ON CONFLICT DO NOTHING;`)
    statements.push(`INSERT INTO project_types (id, title, slug, description, "createdAt", "updatedAt") VALUES ${values(rows(100, i => `(${quote(`demo-type-${String(i).padStart(3, '0')}`)}, ${quote(`Demo type ${String(i).padStart(3, '0')}`)}, ${quote(`demo-type-${String(i).padStart(3, '0')}`)}, ${quote('Generated local demo project type.')}, ${timestamp(now)}, ${timestamp(now)})`))} ON CONFLICT DO NOTHING;`)
    statements.push(`INSERT INTO blogs (id, title, slug, summary, content, "imageKey", "categoryId", status, "createdAt", "updatedAt", "postFormat", "formatUrl", "quoteText", "quoteCitation") VALUES ${values(rows(100, (i) => {
      const n = String(i).padStart(3, '0')
      const formats = {
        2: { postFormat: 'aside', summary: 'A short note from the local blog format preview.', content: '<p>This aside is a short note, separate from a full-length article.</p>' },
        3: { postFormat: 'gallery', summary: 'A gallery-format post with a pair of demo images.', content: '<p>Gallery posts let images lead the story.</p>' },
        4: { postFormat: 'link', summary: 'A link-format post points readers to another page.', formatUrl: 'https://example.com/', content: '<p>This demo post highlights an external link.</p>' },
        5: { postFormat: 'image', summary: 'An image-format post centers its featured image.', content: '<p>The featured image is the focus of this post.</p>' },
        6: { postFormat: 'quote', summary: 'A quotation with an attribution.', quoteText: 'Great things are done by a series of small things brought together.', quoteCitation: 'Vincent van Gogh', content: '<p>This demo shows a quotation format and optional citation.</p>' },
        7: { postFormat: 'status', summary: 'A quick status update from the demo blog.', content: '' },
        8: { postFormat: 'video', summary: 'A video-format post with a YouTube embed.', formatUrl: 'https://youtu.be/dQw4w9WgXcQ', content: '<p>The video is embedded from an approved provider.</p>' },
        9: { postFormat: 'audio', summary: 'An audio-format post with a playable demo track.', formatUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3', content: '<p>Use the audio controls to play the demo track.</p>' },
        10: { postFormat: 'chat', summary: 'A short conversation shown as a transcript.', content: '<p><strong>Visitor:</strong> What is a chat post?</p><p><strong>Author:</strong> A simple way to publish a conversation or transcript.</p>' }
      }
      const format = formats[i] || { postFormat: 'standard', summary: 'Generated local demo content for admin preview.', content: `<p>Sample blog content ${n} for local admin preview.</p>` }
      const imageKey = null
      const status = i >= 2 && i <= 10 ? 'published' : i % 5 === 0 ? 'draft' : 'published'
      return `(${quote(`demo-blog-${n}`)}, ${quote(`Demo blog post ${n}`)}, ${quote(`demo-blog-post-${n}`)}, ${quote(format.summary)}, ${quote(format.content)}, ${imageKey ? quote(imageKey) : 'NULL'}, ${quote(`demo-category-${n}`)}, ${quote(status)}, ${timestamp(new Date(now.getTime() - i * 86400000))}, ${timestamp(now)}, ${quote(format.postFormat)}, ${quote(format.formatUrl || '')}, ${quote(format.quoteText || '')}, ${quote(format.quoteCitation || '')})`
    }))} ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, slug = EXCLUDED.slug, summary = EXCLUDED.summary, content = EXCLUDED.content, "imageKey" = EXCLUDED."imageKey", "categoryId" = EXCLUDED."categoryId", status = EXCLUDED.status, "updatedAt" = EXCLUDED."updatedAt", "postFormat" = EXCLUDED."postFormat", "formatUrl" = EXCLUDED."formatUrl", "quoteText" = EXCLUDED."quoteText", "quoteCitation" = EXCLUDED."quoteCitation";`)
    statements.push(`INSERT INTO projects (id, title, slug, summary, content, "imageKey", "typeId", status, "createdAt", "updatedAt") VALUES ${values(rows(100, (i) => {
      const n = String(i).padStart(3, '0')
      return `(${quote(`demo-project-${n}`)}, ${quote(`Demo project ${n}`)}, ${quote(`demo-project-${n}`)}, ${quote('Generated local demo content for admin preview.')}, ${quote(`<p>Sample project content ${n} for local admin preview.</p>`)}, NULL, ${quote(`demo-type-${n}`)}, ${quote(i % 5 === 0 ? 'draft' : 'published')}, ${timestamp(new Date(now.getTime() - i * 86400000))}, ${timestamp(now)})`
    }))} ON CONFLICT DO NOTHING;`)
    statements.push(`INSERT INTO blog_category_links ("blogId", "categoryId") VALUES ${values(rows(100, i => `(${quote(`demo-blog-${String(i).padStart(3, '0')}`)}, ${quote(`demo-category-${String(i).padStart(3, '0')}`)})`))} ON CONFLICT DO NOTHING;`)
    statements.push(`INSERT INTO blog_tag_links ("blogId", "tagId") VALUES ${values(rows(100, i => `(${quote(`demo-blog-${String(i).padStart(3, '0')}`)}, ${quote(`demo-tag-${String(i).padStart(3, '0')}`)})`))} ON CONFLICT DO NOTHING;`)
    statements.push(`INSERT INTO project_type_links ("projectId", "typeId") VALUES ${values(rows(100, i => `(${quote(`demo-project-${String(i).padStart(3, '0')}`)}, ${quote(`demo-type-${String(i).padStart(3, '0')}`)})`))} ON CONFLICT DO NOTHING;`)
    statements.push(`INSERT INTO contact_messages (id, name, email, subject, message, status, "createdAt", "updatedAt") VALUES ${values(rows(100, (i) => {
      const n = String(i).padStart(3, '0')
      return `(${quote(`demo-contact-${n}`)}, ${quote(`Demo Contact ${n}`)}, ${quote(`demo-contact-${n}@example.test`)}, ${quote(`Demo message ${n}`)}, ${quote(`Sample contact message ${n} for local admin preview.`)}, ${quote(['new', 'read', 'replied', 'archived'][i % 4])}, ${timestamp(new Date(now.getTime() - i * 3600000))}, ${timestamp(now)})`
    }))} ON CONFLICT DO NOTHING;`)
  }

  writeFileSync(sqlFile, statements.join('\n'), { mode: 0o600 })
  run(voidCli, ['db', 'execute', '--file', sqlFile], { stdio: 'inherit' })

  if (process.argv.includes('--clear')) {
    console.info('Removed local demo records.')
  } else {
    console.info('Seeded 100 local demo records for each admin content collection. Media files are not seeded.')
  }
} finally {
  rmSync(directory, { recursive: true, force: true })
}
