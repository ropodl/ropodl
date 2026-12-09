
export interface CfImageProps {
  src: string
  alt: string
  width?: number
  height?: number
  quality?: number
  class?: string
  loading?: 'lazy' | 'eager'
  decoding?: 'async' | 'sync' | 'auto'
  sizes?: string
  isLocal?: boolean
}

/**
 * Renders an optimized image via Cloudflare Image Resizing (/cdn-cgi/image/...)
 * in production, or falls back to the raw URL in local dev.
 */
export function CfImage({
  src,
  alt,
  width,
  height,
  quality = 82,
  class: className,
  loading = 'lazy',
  decoding = 'async',
  sizes,
  isLocal = false
}: CfImageProps) {
  const normalizedSrc = src.startsWith('/') ? src : `/${src}`
  const canTransform = !isLocal && !normalizedSrc.endsWith('.svg')

  const params: string[] = ['format=webp', `quality=${quality}`]
  if (width) params.push(`width=${width}`)
  if (height) params.push(`height=${height}`)

  const resolvedSrc = canTransform
    ? `/cdn-cgi/image/${params.join(',')}${normalizedSrc}`
    : normalizedSrc

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      width={width}
      height={height}
      class={className}
      loading={loading}
      decoding={decoding}
      sizes={sizes}
    />
  )
}
