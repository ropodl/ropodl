import { cloudflare } from '@cloudflare/vite-plugin'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [cloudflare()],
  resolve: {
    alias: {
      '~': '/src',
      '#shared': '/shared'
    }
  },
  environments: {
    client: {
      build: {
        manifest: true,
        rollupOptions: {
          input: {
            styles: '/styles/index.css',
            public: '/src/client/public.ts',
            article: '/src/client/article.ts',
            gallery: '/src/client/gallery.ts',
            contact: '/src/client/contact.ts',
            filters: '/src/client/filters.ts'
          },
          output: {
            assetFileNames: 'assets/[name][extname]',
            entryFileNames: 'assets/[name].js',
            chunkFileNames: 'assets/[name]-[hash].js'
          }
        }
      }
    }
  }
})
