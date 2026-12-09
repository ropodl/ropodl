import { readContentBlockDocument } from '#shared/content-blocks'
import { RenderBlocks } from './RenderBlocks'

export interface RichContentProps {
  content: string
  class?: string
  isLocal?: boolean
}

export function RichContent({ content, class: className = '', isLocal = false }: RichContentProps) {
  const doc = readContentBlockDocument(content)
  const blocks = doc?.blocks ?? []

  return (
    <div id="content-body" class={`rich-content ${className}`.trim()}>
      <RenderBlocks blocks={blocks} isLocal={isLocal} />
    </div>
  )
}
