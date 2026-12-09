import { parseInline } from '#shared/content-blocks'
import type { ContentBlock } from '#shared/blocks/types'
import { CfImage } from '../components/CfImage'

export interface RenderBlocksProps {
  blocks: ContentBlock[]
  isLocal?: boolean
}

function InlineNodes({ nodes }: { nodes: ReturnType<typeof parseInline> }) {
  return (
    <>
      {nodes.map((node) => {
        if (node.type === 'text') return node.text
        if (node.type === 'strong') return <strong><InlineNodes nodes={node.children} /></strong>
        if (node.type === 'em') return <em><InlineNodes nodes={node.children} /></em>
        if (node.type === 'code') return <code>{node.text}</code>
        if (node.type === 'link') return <a href={node.href}><InlineNodes nodes={node.children} /></a>
        return null
      })}
    </>
  )
}

function Inline({ text }: { text: string }) {
  return <InlineNodes nodes={parseInline(text)} />
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

function renderBlock(block: ContentBlock, isLocal: boolean) {
  switch (block.type) {
    case 'paragraph':
      return <p><Inline text={block.text} /></p>

    case 'heading': {
      const id = slugify(block.text)
      return block.level === 2
        ? <h2 id={id}>{block.text}</h2>
        : <h3 id={id}>{block.text}</h3>
    }

    case 'list':
      return block.style === 'numbered' ? (
        <ol>{block.items.map((item) => <li><Inline text={item} /></li>)}</ol>
      ) : (
        <ul>{block.items.map((item) => <li><Inline text={item} /></li>)}</ul>
      )

    case 'quote':
      return (
        <blockquote>
          <p><Inline text={block.text} /></p>
          {block.attribution && <cite style="font-size: 0.875rem; color: var(--text-muted);">— {block.attribution}</cite>}
        </blockquote>
      )

    case 'callout':
      return (
        <div class={`content-alert content-alert-${block.tone === 'danger' ? 'warning' : block.tone}`}>
          {block.title && <div style="font-weight: 600; margin-bottom: 0.25rem;">{block.title}</div>}
          <p><Inline text={block.text} /></p>
        </div>
      )

    case 'code':
      return (
        <div style="margin: 1.5rem 0; border: 1px solid var(--border-default); border-radius: var(--radius-lg); overflow: hidden; background: var(--bg-muted);">
          <div style="display: flex; align-items: center; justify-content: space-between; padding: 0.5rem 0.875rem; border-bottom: 1px solid var(--border-default); font-size: 0.75rem; color: var(--text-muted);">
            <span>{block.filename || block.language || 'code'}</span>
            <button type="button" class="btn btn-ghost btn-sm" data-copy-code={block.code}>Copy</button>
          </div>
          <pre style="margin: 0; padding: 1rem; overflow-x: auto; font-family: var(--font-mono); font-size: 0.875rem;">
            <code>{block.code}</code>
          </pre>
        </div>
      )

    case 'divider':
      return <hr style="margin: 2rem 0; border: 0; border-top: 1px solid var(--border-default);" />

    case 'image':
      return (
        <figure style="margin: 1.5rem 0;">
          <button type="button" aria-label={`Open image ${block.image.alt || 'image'}`} data-gallery-item={block.image.src} style="border: 0; background: transparent; padding: 0; width: 100%; cursor: zoom-in;">
            <CfImage src={block.image.src} alt={block.image.alt || ''} isLocal={isLocal} />
          </button>
          {block.image.caption && <figcaption style="text-align: center; font-size: 0.8125rem; color: var(--text-muted); margin-top: 0.5rem;">{block.image.caption}</figcaption>}
        </figure>
      )

    case 'gallery':
      return (
        <div class="content-gallery">
          {block.images.map((img) => (
            <button type="button" aria-label={`Open image ${img.alt || 'gallery image'}`} data-gallery-item={img.src} style="border: 0; background: transparent; padding: 0; cursor: zoom-in;">
              <CfImage src={img.src} alt={img.alt || ''} isLocal={isLocal} />
            </button>
          ))}
        </div>
      )

    case 'embed':
      return (
        <figure style="margin: 1.5rem 0;">
          <iframe src={block.url} title={block.caption || 'Embedded content'} style="width: 100%; aspect-ratio: 16/9; border: 1px solid var(--border-default); border-radius: var(--radius-lg);" loading="lazy" allowfullscreen />
          {block.caption && <figcaption style="font-size: 0.8125rem; color: var(--text-muted); margin-top: 0.5rem;">{block.caption}</figcaption>}
        </figure>
      )

    case 'audio':
      return (
        <div class="card" style="margin: 1.5rem 0;">
          {block.title && <div style="font-weight: 600; margin-bottom: 0.5rem;">{block.title}</div>}
          <audio controls src={block.url} style="width: 100%;" preload="metadata" />
        </div>
      )

    case 'columns':
      return (
        <div style={`display: grid; gap: 1rem; margin: 1.5rem 0; grid-template-columns: repeat(${Math.max(1, block.columns.length)}, minmax(0, 1fr));`}>
          {block.columns.map((col) => (
            <div><RenderBlocks blocks={col.blocks} isLocal={isLocal} /></div>
          ))}
        </div>
      )

    case 'mediaText':
      return (
        <div style="display: grid; gap: 1.25rem; margin: 1.5rem 0; grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr)); align-items: center;">
          {block.imagePosition !== 'right' && <CfImage src={block.image.src} alt={block.image.alt || ''} isLocal={isLocal} />}
          <div>
            {block.heading && <h3 style="margin-top: 0;">{block.heading}</h3>}
            <p><Inline text={block.text} /></p>
          </div>
          {block.imagePosition === 'right' && <CfImage src={block.image.src} alt={block.image.alt || ''} isLocal={isLocal} />}
        </div>
      )

    case 'button':
      return (
        <p>
          <a href={block.url} data-content-button="true" class={`btn ${block.style === 'primary' ? 'btn-primary' : 'btn-secondary'}`}>
            {block.label}
          </a>
        </p>
      )

    case 'link':
      return (
        <p><a href={block.url}>{block.label || block.url}</a></p>
      )

    case 'table':
      return (
        <div style="margin: 1.5rem 0; overflow-x: auto;">
          <table style="width: 100%; border-collapse: collapse; font-size: 0.875rem;">
            {block.caption && <caption style="margin-bottom: 0.5rem; color: var(--text-muted); text-align: left;">{block.caption}</caption>}
            {block.hasHeader && block.rows[0] && (
              <thead>
                <tr>
                  {block.rows[0].map((cell) => (
                    <th style="border-bottom: 1px solid var(--border-accented); padding: 0.5rem 0.75rem; text-align: left; color: var(--text-highlighted);"><Inline text={cell} /></th>
                  ))}
                </tr>
              </thead>
            )}
            <tbody>
              {(block.hasHeader ? block.rows.slice(1) : block.rows).map((row) => (
                <tr>
                  {row.map((cell) => (
                    <td style="border-bottom: 1px solid var(--border-default); padding: 0.5rem 0.75rem;"><Inline text={cell} /></td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )

    case 'checklist':
      return (
        <div class="card" style="margin: 1.5rem 0;">
          {block.title && <div style="font-weight: 600; margin-bottom: 0.5rem;">{block.title}</div>}
          <ul style="list-style: none; padding-left: 0; margin: 0;">
            {block.items.map((item) => (
              <li style="display: flex; align-items: center; gap: 0.5rem;">
                <input type="checkbox" checked={item.checked} disabled aria-label={item.text} />
                <span><Inline text={item.text} /></span>
              </li>
            ))}
          </ul>
        </div>
      )

    case 'stats':
      return (
        <div style="margin: 1.5rem 0;">
          {block.title && <div style="font-weight: 600; margin-bottom: 0.75rem;">{block.title}</div>}
          <div style="display: grid; gap: 0.75rem; grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr));">
            {block.items.map((item) => (
              <div class="card">
                <div style="font-size: 1.5rem; font-weight: 700; color: var(--text-highlighted);">{item.value}</div>
                <div style="font-size: 0.875rem; color: var(--text-muted);">{item.label}</div>
                {item.detail && <div style="font-size: 0.75rem; color: var(--text-dimmed); margin-top: 0.25rem;">{item.detail}</div>}
              </div>
            ))}
          </div>
        </div>
      )

    case 'testimonial':
      return (
        <blockquote class="card" style="margin: 1.5rem 0;">
          <p><Inline text={block.quote} /></p>
          <footer style="font-size: 0.875rem; color: var(--text-muted);">
            <strong>{block.name}</strong>{block.role ? ` — ${block.role}` : ''}
          </footer>
        </blockquote>
      )

    case 'techStack':
      return (
        <div class="card" style="margin: 1.5rem 0;">
          {block.title && <div style="font-weight: 600; margin-bottom: 0.75rem;">{block.title}</div>}
          <div style="display: flex; flex-wrap: wrap; gap: 0.5rem;">
            {block.items.map((item) => <span class="badge">{item}</span>)}
          </div>
        </div>
      )

    case 'beforeAfter':
      return (
        <figure style="margin: 1.5rem 0;">
          <div style="display: grid; gap: 0.75rem; grid-template-columns: repeat(2, minmax(0, 1fr));">
            <CfImage src={block.before.src} alt={block.before.alt || 'Before'} isLocal={isLocal} />
            <CfImage src={block.after.src} alt={block.after.alt || 'After'} isLocal={isLocal} />
          </div>
          {block.caption && <figcaption style="font-size: 0.8125rem; color: var(--text-muted); margin-top: 0.5rem;">{block.caption}</figcaption>}
        </figure>
      )

    case 'file':
      return (
        <div class="card" style="margin: 1.5rem 0; display: flex; align-items: center; justify-content: space-between; gap: 1rem;">
          <div>
            <div style="font-weight: 600;">{block.label || 'Download'}</div>
            {block.description && <div style="font-size: 0.8125rem; color: var(--text-muted);">{block.description}</div>}
            {block.meta && <div style="font-size: 0.75rem; color: var(--text-dimmed);">{block.meta}</div>}
          </div>
          <a href={block.url} class="btn btn-secondary btn-sm" download>Download</a>
        </div>
      )

    default:
      return null
  }
}

export function RenderBlocks({ blocks, isLocal = false }: RenderBlocksProps) {
  return <>{blocks.map((block) => renderBlock(block, isLocal))}</>
}
