import type { CloudflareBindings } from '../env'

interface ManifestEntry {
  file: string
}

type ViteManifest = Record<string, ManifestEntry>

let cachedManifest: ViteManifest | null = null

export async function getAssetManifest(assets?: CloudflareBindings['ASSETS']): Promise<ViteManifest | null> {
  if (cachedManifest) return cachedManifest
  if (!assets) return null
  try {
    const res = await assets.fetch(new Request('https://assets.local/.vite/manifest.json'))
    if (!res.ok) return null
    cachedManifest = (await res.json()) as ViteManifest
    return cachedManifest
  } catch {
    return null
  }
}

export function resolveAsset(manifest: ViteManifest | null, entry: string, fallback: string): string {
  const file = manifest?.[entry]?.file
  return file ? `/${file}` : fallback
}
