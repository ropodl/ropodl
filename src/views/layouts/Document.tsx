import type { Child } from 'hono/jsx'
import { raw } from 'hono/html'

export interface DocumentProps {
  title: string
  description?: string
  canonicalUrl?: string
  noindex?: boolean
  ogImage?: string
  ogType?: 'website' | 'article'
  cssHref?: string
  scripts?: string[]
  jsonLd?: Record<string, unknown> | Record<string, unknown>[]
  children?: Child
}

const DEFAULT_DESCRIPTION =
  'Software engineer and builder sharing notes on web architecture, Cloudflare Workers, and full-stack engineering.'

export function Document({
  title,
  description = DEFAULT_DESCRIPTION,
  canonicalUrl,
  noindex = false,
  ogImage = '/social-card-v2.png',
  ogType = 'website',
  cssHref = '/assets/styles.css',
  scripts = [],
  jsonLd,
  children
}: DocumentProps) {
  const fullTitle = title.includes('ropodl') ? title : `${title} — ropodl`

  return (
    <>
      {raw('<!DOCTYPE html>')}
      <html lang="en" class="dark" data-color-mode-forced="dark">
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1" />
          <title>{fullTitle}</title>
          <meta name="description" content={description} />
          {noindex && <meta name="robots" content="noindex, nofollow" />}
          {canonicalUrl && <link rel="canonical" href={canonicalUrl} />}

          <meta property="og:title" content={fullTitle} />
          <meta property="og:description" content={description} />
          <meta property="og:type" content={ogType} />
          {canonicalUrl && <meta property="og:url" content={canonicalUrl} />}
          {ogImage && <meta property="og:image" content={ogImage} />}
          <meta name="twitter:card" content={ogImage ? 'summary_large_image' : 'summary'} />
          {ogImage && <meta name="twitter:image" content={ogImage} />}

          <link rel="icon" href="/favicon-v2.ico" sizes="any" />
          <link rel="icon" href="/icon-v2.svg" type="image/svg+xml" />
          <link rel="apple-touch-icon" href="/apple-touch-icon-v2.png" />
          <link rel="manifest" href="/manifest.webmanifest" />
          <link rel="alternate" type="application/rss+xml" title="ropodl RSS Feed" href="/feed.xml" />

          <link
            rel="preload"
            href="/fonts/ubuntu-400-latin.woff2"
            as="font"
            type="font/woff2"
            crossorigin="anonymous"
          />
          <link
            rel="preload"
            href="/fonts/ubuntu-500-latin.woff2"
            as="font"
            type="font/woff2"
            crossorigin="anonymous"
          />
          <link
            rel="preload"
            href="/fonts/ubuntu-700-latin.woff2"
            as="font"
            type="font/woff2"
            crossorigin="anonymous"
          />

          <link rel="stylesheet" href={cssHref} />

          {jsonLd && (
            <script type="application/ld+json">
              {raw(JSON.stringify(jsonLd))}
            </script>
          )}
        </head>
        <body>
          {children}
          {scripts.map((src) => (
            <script type="module" src={src} defer />
          ))}
        </body>
      </html>
    </>
  )
}
