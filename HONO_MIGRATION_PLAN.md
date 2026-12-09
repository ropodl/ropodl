# Nuxt 4 → Hono + `hono/jsx` + Vanilla CSS Migration Plan

## 1. Current Architecture Inventory

### Pages, Layouts & Error Handling
- **Layout & Shell (`app/app.vue`, `app/error.vue`)**: No `app/layouts/` directory. `app.vue` renders `<UApp>` and switches on `route.path.startsWith('/admin')` between `<NuxtPage />` (where admin pages wrap themselves in `<AdminShell>`) and the public shell (skip link, fixed blurred `<header>` nav + `<LazySiteSearch>`, `<main id="main-content">`, social/RSS/bookmark `<footer>`). Forces dark mode (`colorMode.preference: 'dark'`, `data-color-mode-forced="dark"`), self-hosts Ubuntu WOFF2 fonts (`/fonts/ubuntu-{400,500,700}-latin.woff2`), emits global JSON-LD (`Person` + `WebSite`), and registers `/sw.js` via `app/plugins/pwa.client.ts`.
- **Pages (`app/pages/`, 26 files)**:
  - **Public (9)**: `index.vue`, `about.vue`, `contact.vue` (Turnstile + FAQ), `blogs/index.vue`, `blogs/[slug].vue` (formats: `standard|aside|status|link|quote|image|video|audio|chat`, `?preview=1`), `projects/index.vue`, `projects/[slug].vue`, `saved.vue` (`localStorage` bookmarks, `noindex`), `login.vue` (`noindex`).
  - **Auth Redirect (1)**: `dashboard.vue` (`middleware: 'auth'`, redirects to `/admin`).
  - **Admin CMS (16, all guarded by `app/middleware/auth.ts`)**: `admin/index.vue`, `admin/pages/{index,[slug]}.vue`, `admin/blogs/{index,create,categories,tags,[slug]/edit}.vue`, `admin/projects/{index,create,types,[slug]/edit}.vue`, `admin/media.vue`, `admin/contacts/index.vue`, `admin/audit.vue`, `admin/settings/profile.vue`.

### Components, Composables & Shared Modules
- **Components (`app/components/`, 76 `.vue` files + 4 `.ts` helpers)**:
  - **Public/Interactive (14)**: `SiteSearch.vue` (native `<dialog>`, `/` & `⌘K`), `ContentImageGallery.vue` (native `<dialog>` lightbox with zoom/pan/rotate), `BlogReadingTools.vue` (TOC), `BlogTextToSpeech.vue`, `ArticleBookmarkButton.vue`, `ArticleFeedback.vue`, `ContentShareActions.vue`, `ContentPagination.vue`, `ContactCta.vue`, `RelatedContent.vue`, `RichContent.vue`, `Motion.vue`, `PublicPageMotion.vue`, `AnimatePresence.vue` (powered by pure-DOM WAAPI helper `app/utils/motion.ts`).
  - **Admin Shell/CMS (7)**: `AdminShell.vue`, `AdminPageHeader.vue`, `AdminPageSize.vue`, `AdminSection.vue`, `AdminContentForm.vue`, `AdminContentBlocks.vue`, `AdminTaxonomyManager.vue`.
  - **Block System (`app/components/blocks/`)**: `RenderBlocks.vue` + `registry.ts` + **24** public renderers (`render/Block*.vue`), and `BlockList.vue` + `BlockItems.vue` + `BlockPicker.vue` + `ImageField.vue` + `InlineText.vue` + `InlineTextarea.vue` + `editors.ts` + **24** block editors (`edit/Edit*.vue`).
- **`@nuxt/ui` v4.11.3 + Tailwind v4 Usage (`app/assets/css/main.css`, `app/app.config.ts`)**:
  - 20 distinct `<U*>` components: `UIcon` (88), `UButton` (72), `UInput` (59), `UFormField` (45), `UAlert` (22), `USelect` (13), `UTextarea` (11), `UEmpty` (11), `UBadge` (11), `UCard` (7), `UModal` (4), `UTooltip` (2), `UApp` (2), `USwitch`, `USelectMenu`, `UInputTags`, `UFieldGroup`, `UDropdownMenu`, `UCommandPalette`, `UCheckbox` (1 each).
  - 105 unique `i-lucide-*` icons bundled via `@iconify-json/lucide`; `useToast()` used once (`app/pages/admin/pages/[slug].vue`); `<NuxtImg>` (`@nuxt/image` Cloudflare provider) used in 8 files.
- **Shared Pure-TS Modules (`shared/`)**: `shared/content-blocks.ts` + `shared/blocks/*` (24-block schema, validation, sanitization, inline markup parser), `shared/site-pages.ts`, `shared/types/blog-post-format.ts`. Already framework-free and directly reusable on server and client.

### Server API, Middleware, Auth, Database & Deployment
- **Server Routes (`server/api/`, 41 files; `server/routes/`, 2 files; `server/plugins/`, 1 file)**:
  - Auth: `api/auth/[...all].ts` (`LOGIN_LIMITER` on `/sign-in/email` → Better Auth handler).
  - Public APIs (12): `blogs/index.get.ts`, `blogs/[slug].get.ts`, `blogs/[slug]/audio.get.ts` (Workers AI `@cf/deepgram/aura-2-en` + R2 MP3 cache + Range + `AUDIO_LIMITER`), `blog-{categories,tags}/index.get.ts`, `projects/{index,[slug]}.get.ts`, `project-types/index.get.ts`, `pages/[slug].get.ts`, `search.get.ts`, `uploads/[...path].get.ts` (R2 read), `contact.post.ts` (Turnstile `siteverify`, honeypot, `CONTACT_LIMITER`, `EMAIL.send`, DB + `site_metrics`), `feedback.post.ts` (`FEEDBACK_LIMITER`, `site_metrics`).
  - Protected Uploads & Admin APIs (28): `uploads.post.ts` (`UPLOADS_LIMITER`, `IMAGES` binding → WebP ≤1920px → R2 `UPLOADS`), `uploads/[...path].delete.ts`, plus 26 `/api/admin/**` CRUD/media/metrics/audit/profile/password routes guarded by `requireContentAdmin`.
  - Non-API: `server/routes/feed.xml.get.ts`, `server/routes/og.svg.get.ts` (`ASSETS.fetch` base64 embedding), `server/plugins/sitemap.ts` (`@nuxtjs/sitemap` dynamic DB hook).
  - Server middleware: `canonical-host.ts` (`www.ropodl.com` → 301 `ropodl.com`), `cache-policy.ts` (noindex/no-store on private/preview, `immutable` on uploads, SWR on public APIs, `CDN-Cache-Control: no-store` on HTML for Void ISR).
- **Auth (`server/utils/auth.ts`, `server/utils/password.ts`)**: `better-auth` v1.7.11 with `drizzleAdapter(db, { provider: 'pg', schema })`, `emailAndPassword` (`disableSignUp: true`, custom `@noble/hashes/scrypt`), optional GitHub OAuth (`disableSignUp: true`). Client uses `better-auth/vue`.
- **Database (`db/schema.ts`, `server/db/`, `db/migrations/`, `db/migrations-d1/`)**:
  - Active codebase schema uses `void/schema-pg` (`user`, `session`, `account`, `verification`, `blogs`, `projects`, `blog_categories`, `blog_tags`, `blog_category_links`, `blog_tag_links`, `project_types`, `project_type_links`, `contact_messages`, `audit_logs`, `site_pages`, `site_metrics`) and `void/db` (Hyperdrive in prod / `DATABASE_URL` in local & staging).
  - Legacy `db/migrations-d1/` and `scripts/migrate-d1-to-postgres.mjs` remain; `MIGRATION_PLAN.md` notes prod originally ran D1 while Hyperdrive provisioning was pending—verify prod DB binding status before cutover.
- **Void / Cloudflare (`void.config.ts`, `void.lock.json`, `scripts/void-command.mjs`)**:
  - Void 1.11.0 wraps Nitro (`preset: 'cloudflare-module'`, `modules: ['void/nitro']`), materializes `.void-wrangler.jsonc` with `nodejs_compat`, `smart` placement, `routing.revalidate` (60s host-scoped ISR on `/`, `/about`, `/contact`, `/blogs/*`, `/projects/*`), and bindings: `APP_KV`, `ISR_CACHE`, `UPLOADS`, `AI`, `IMAGES`, `ASSETS`, `HYPERDRIVE` (prod), `EMAIL` (prod), and 5 `ratelimits` (`CONTACT_LIMITER`, `LOGIN_LIMITER`, `UPLOADS_LIMITER`, `AUDIO_LIMITER`, `FEEDBACK_LIMITER`).

---

## 2. Target Architecture (Hono + `hono/jsx` + Vanilla CSS on Cloudflare Workers)

### Proposed Repository Layout
```text
src/
  index.ts                 # Worker entrypoint: Hono app + canonical-host + cache/security middleware
  env.ts                   # Typed CloudflareBindings (Hono Env generic) + request DB/auth helpers
  db/
    index.ts               # Per-request Drizzle pg Pool (max: 1) via HYPERDRIVE or DATABASE_URL
    schema.ts              # Direct drizzle-orm/pg-core schema (ported 1:1 from server/db/schema.ts)
  lib/
    auth.ts                # better-auth instance (drizzleAdapter + @noble/hashes/scrypt)
    content.ts             # requireContentAdmin, sanitizeRichContent, parseContentInput, blog formats
    services/              # Reusable DB query loaders (shared directly by SSR pages & JSON APIs!)
      blogs.ts, projects.ts, pages.ts, taxonomies.ts, search.ts, metrics.ts, audit.ts
    cloudflare.ts          # Rate limits, R2 helpers, Images WebP conversion, Turnstile, Email
  routes/
    api/                   # Thin Hono route groups mirroring all 41 /api/** endpoints
    feeds.ts               # GET /feed.xml, GET /sitemap.xml, GET /og.svg
    public.tsx             # SSR pages: /, /about, /contact, /blogs, /blogs/:slug, /projects, /projects/:slug, /saved, /login
    admin.tsx              # Auth-guarded SSR pages: /admin/**, /dashboard -> 302 /admin
  views/
    layouts/
      Document.tsx         # <!DOCTYPE html>, <head> SEO/JSON-LD/fonts/CSS, asset manifest tags
      PublicLayout.tsx     # Skip link, header nav, SiteSearch dialog, <main>, footer
      AdminLayout.tsx      # Sidebar, top bar, live-region toast container, <main>
      ErrorPage.tsx        # Status-mapped error UI (400..504)
    components/            # hono/jsx UI primitives, Icon.tsx (inline SVG), CfImage.tsx, RichContent.tsx
    blocks/render/         # 24 pure hono/jsx block renderers
    pages/                 # Public + Admin JSX page templates
  client/                  # Minimal vanilla TS modules bundled by Vite into public/assets/*.js & *.css
    public.ts              # Nav menu, idle session check, SiteSearch dialog, WAAPI motion, SW register
    article.ts             # TOC, TTS audio fetch/player, bookmarks (localStorage), feedback, share, code copy, before/after slider
    gallery.ts             # Lightbox dialog (zoom/pan/rotate/keyboard)
    contact.ts             # Turnstile explicit widget + contact form fetch
    filters.ts             # /blogs & /projects filter URL sync
    admin/
      editor.ts            # AdminContentBlocks (24 block editors, DnD, slash-command dialog picker, preview)
      forms.ts             # Content form, uploads, taxonomy modal, media explorer, contacts modal, toast
styles/                    # Layered Vanilla CSS (bundled/minified by Vite with content-hashed filenames)
  tokens.css               # :root & :root:has(.admin-workspace) design tokens
  base.css                 # @font-face (Ubuntu), reset, focus-visible, .skip-link, view-transitions, reduced-motion
  primitives.css           # .btn, .badge, .card, .alert, .field, .input, .select, .modal, .toast, .empty
  layout.css               # Public header/nav/footer + Admin shell/sidebar
  rich-content.css         # .rich-content + 24 content block styles
  pages.css                # Home hero glow, project window chrome, about gradient, media grid
```

### SSR, Streaming & Caching Strategy
- **Direct Loader Calls (No Self-Fetch Overhead)**: Public SSR handlers (`src/routes/public.tsx`) call `src/lib/services/*` directly in `Promise.all(...)` rather than HTTP self-fetching `/api/*`. Keep `/api/*` endpoints intact for client-side interactivity (`SiteSearch`, admin CRUD, audio, contact, feedback, smoke tests).
- **`hono/jsx` SSR + Streaming**:
  - Use `jsxRenderer` for `Document.tsx` shell and `c.html(...)` for ISR/edge-cached public pages (buffered HTML gives deterministic `Content-Length`, clean 404 status before headers flush, and compatibility with Cache API / KV caching).
  - Optionally use `renderToReadableStream` + `<Suspense>` (`hono/jsx/streaming`) for uncached dynamic routes (`/blogs?q=...`, `/admin/**`) to flush `<head>` + CSS/font preloads immediately while DB queries run.
- **Edge Caching / ISR Replacement**: Implement a small Hono middleware using Cloudflare `caches.default` (or `APP_KV`) on public `GET` routes (`/`, `/about`, `/contact`, `/blogs/*`, `/projects/*`) **after** `canonical-host` middleware, explicitly keying the cache URL by `url.hostname`, bypassing on `Cookie`, `Authorization`, `?preview=1`, or unlisted query params, and purging keys on admin `POST`/`PUT`/`DELETE` mutations.

### Vanilla CSS Organization
- Replace Tailwind + `@nuxt/ui` entirely with semantic tokens in `styles/tokens.css`:
  - Public palette: `--bg-default: #09090b` (zinc-950), `--bg-muted`, `--bg-elevated`, `--border-default`, `--text-highlighted`, `--text-muted`, `--text-dimmed`, `--color-primary` (red `#ef4444` / `#ff777c`), `--color-success`, `--color-error`, `--font-sans: 'Ubuntu', sans-serif`, `--font-mono`.
  - Admin token remap: preserve `:root:has(.admin-workspace)` overrides (`#0b0c0f`, `#111216`, `#16171c`, `#1e1f25`, white-alpha borders) directly from `app/assets/css/main.css`.
- Replace `@iconify-json/lucide` with an inline `<Icon name="..." />` JSX component containing only the ~105 used Lucide SVG paths (or an SVG sprite), eliminating icon CSS/JS runtime bloat.
- Replace `<NuxtImg>` with `<CfImage>` emitting `/cdn-cgi/image/width=...,format=webp,quality=.../<src>` (and direct `/api/uploads/...` when running locally without Cloudflare Image Resizing).

### Client-Side Interactivity (Minimal Vanilla JS)
- **Public Bundle Split (~4–8 KB gzipped total)**:
  - `public.js` (loaded with `defer` on public pages): mobile nav toggle, `requestIdleCallback` `/api/auth/get-session` check to reveal the `Admin` link, `SiteSearch` native `<dialog>` + `/` / `⌘K` + debounced `fetch('/api/search')`, WAAPI enter/exit helper (reusing `app/utils/motion.ts` logic), and `/sw.js` registration.
  - Route-scoped scripts loaded only where needed: `article.js` (TOC heading IDs, TTS `<audio>` blob/playback, `localStorage` `ropodl:article-bookmarks:v1` + `/saved` list hydration, feedback POST, `navigator.share`/clipboard, `BlockCode` copy, `BlockBeforeAfter` range CSS var `--pos`), `gallery.js`, `contact.js` (Turnstile), `filters.js` (`/blogs` & `/projects` query updates).
- **Admin CMS Bundle (`admin/*.ts`)**:
  - Server-render admin shell, lists, pagination, and initial form values in `hono/jsx`.
  - Hydrate interactive admin controls via progressive vanilla TS (`dataset`-driven mounts) reusing `shared/content-blocks` directly for block creation, sanitization, and inline validation.

---

## 3. Step-by-Step Phased Migration Plan

### Phase 1: Core Hono Runtime, Worker Config, DB & Auth
1. **Deployment & Build Setup**: Standard Hono + Vite (`@cloudflare/vite-plugin`) + `wrangler.jsonc` (keeping staging/production safety checks in `scripts/`), avoiding Void's `.void/entry.ts` Nuxt/ISR coupling.
2. **DB Layer (`src/db/`)**: Move `server/db/schema.ts` to `drizzle-orm/pg-core` (removing `void/schema-pg`). Create per-request `getDb(env)` using `drizzle-orm/node-postgres` + `pg` (`Pool` with `max: 1`, `idleTimeoutMillis: 1000`) from `env.HYPERDRIVE?.connectionString ?? env.DATABASE_URL`. Keep `db/migrations/` and Drizzle config pointing at `./src/db/schema.ts`.
3. **Auth (`src/lib/auth.ts`)**: Port `server/utils/auth.ts` + `server/utils/password.ts` (`@noble/hashes/scrypt`). Mount `app.on(['GET', 'POST'], '/api/auth/*', ...)` with `LOGIN_LIMITER` on `/sign-in/email`. Add Hono auth middleware (`requireAuth` / `optionalAuth`) using `auth.api.getSession({ headers })`.
4. **Server API & Utility Parity**: Port all 41 `/api/**` handlers, `canonical-host` middleware, `cache-policy` middleware, `feed.xml`, `og.svg`, and add explicit `GET /sitemap.xml`.
   - **Exit Gate**: Local Miniflare + staging Worker pass all existing `scripts/smoke-void-local.mjs` API endpoints, `scripts/smoke-void-staging-auth.mjs` login + `/api/admin/blogs`, R2 upload/read/delete, Turnstile contact, and TTS narration.

### Phase 2: Vanilla CSS Design System & Layouts
1. **Design Tokens & Primitives**: Extract colors, spacing, typography, `@font-face`, `.skip-link`, `:focus-visible`, view-transitions, and `.rich-content` rules from `app/assets/css/main.css` into `styles/tokens.css`, `styles/base.css`, `styles/primitives.css`, `styles/layout.css`, `styles/rich-content.css`.
2. **JSX Primitives & Layouts**: Implement `Document.tsx`, `PublicLayout.tsx`, `AdminLayout.tsx`, `ErrorPage.tsx`, `Icon.tsx` (105 Lucide paths), `CfImage.tsx`, plus reusable components (`Button`, `Badge`, `Card`, `Alert`, `Input`, `Textarea`, `Select`, `FormField`, `Empty`, `Pagination`).
3. **Asset Pipeline**: Configure Vite to emit fingerprinted CSS/JS into `dist/client/assets/` (served by Workers Static Assets `ASSETS`), and update `public/_headers` from `/_nuxt/*` to `/assets/*`.
   - **Exit Gate**: Visual baseline screenshots of layouts, navigation, focus rings, and error pages match current Nuxt UI dark/admin themes at desktop & mobile viewports.

### Phase 3: Pages, Content Blocks & Interactivity
1. **Public SSR Pages (Slice 1)**: `Home` (`/`), `About` (`/about`), `Contact` (`/contact` + `contact.js`), `Blogs` (`/blogs` + `filters.js`), `BlogDetail` (`/blogs/:slug` + `RichContent` + 24 `render/` JSX blocks + `article.js` + `gallery.js`), `Projects` (`/projects`), `ProjectDetail` (`/projects/:slug`), `Saved` (`/saved` + `localStorage` client render), `Login` (`/login`).
2. **Admin CMS & Block Editor (Slice 2)**:
   - Server-rendered admin lists/tables/forms (`/admin`, `/admin/pages`, `/admin/blogs`, `/admin/projects`, `/admin/taxonomies`, `/admin/contacts`, `/admin/audit`, `/admin/settings/profile`, `/admin/media`).
   - Port `AdminContentBlocks` + 24 `edit/` editors + `BlockList` DnD + `BlockPicker` (native `<dialog>` + fuzzy filter replacing `UCommandPalette`) + `UDropdownMenu` replacement (Popover API / `<details>`) + `USelectMenu` / `UInputTags` vanilla equivalents, sharing `shared/content-blocks.ts` validation.
   - **Exit Gate**: Full E2E CRUD pass on staging: create/edit/publish/preview/delete blog & project with all 24 blocks, upload/delete R2 WebP media, manage taxonomies, change password, submit contact & feedback, verify keyboard & screen-reader accessibility.

### Phase 4: Cutover, Cleanup & Performance Verification
1. **Cutover Prep**: Bump `CACHE_NAME` in `public/sw.js` (`ropodl-pwa-v6` → `ropodl-pwa-v7`) so clients drop cached Nuxt HTML/assets. Confirm production DB target (Hyperdrive PG vs D1; if D1 is still live, run `vp run db:sync:production-data` and verify PG data parity per `MIGRATION_PLAN.md`).
2. **Staged Deploy**: Deploy to staging (`workers.dev`) first, run HTTP parity + auth smoke + Lighthouse/CWV benchmarks against baseline Nuxt deployment. Deploy production via versioned Worker update (`ropodl.com/*`, `www.ropodl.com/*`).
3. **Cleanup**: Remove `nuxt`, `@nuxt/ui`, `@nuxt/image`, `@nuxtjs/sitemap`, `@nuxt/eslint`, `tailwindcss`, `vue-tsc`, `nitropack`, `app/`, `server/`, `nuxt.config.ts`, and obsolete `.nuxt/` artifacts once rollback window closes.
4. **Verification**: Compare HTML/JS/CSS transfer bytes, TTFB, LCP, INP, CLS, and Worker CPU time against baseline.

---

## 4. Key Risks & Gotchas

1. **`void.config.ts` & `void/db` Coupling**:
   - `void.config.ts` currently sets `cloudflare.main: '.output/server/index.mjs'` and `assets.directory: '.output/public'` (Nitro paths), and `scripts/void-command.mjs` invokes `nuxt` directly.
   - **Critical trap**: `server/db/index.ts` imports `void/db`, which only resolves to Postgres/Hyperdrive via Void's Vite/Nitro virtual module. Outside Void's Nuxt/native Vite plugin, `void/db` loads a D1 fallback stub that throws `"Missing Cloudflare binding 'DB'"`. **Mitigation**: Replace `void/db` and `void/schema-pg` with explicit `drizzle-orm/node-postgres` + `drizzle-orm/pg-core` using `c.env.HYPERDRIVE?.connectionString ?? c.env.DATABASE_URL`.
   - Confirm live production DB bindings (Hyperdrive PG vs D1) before deploying PG-only code.
2. **Better Auth in Hono & Cloudflare Workers**:
   - Replace `better-auth/vue` with framework-agnostic `better-auth/client` (or direct `fetch` calls to `/api/auth/*`).
   - Instantiate `betterAuth(...)` with request/env bindings (not at module top level where `c.env` is unavailable in Workers), ensure `canonical-host` (`www` → apex 301) runs **before** Better Auth so origin/CSRF checks match `ropodl.com`, and benchmark `@noble/hashes/scrypt` (`N: 16384, r: 16, p: 1`) CPU time under Workers limits.
   - In `search.get.ts` and `blogs/index.get.ts`, Drizzle `like()` is case-sensitive in Postgres (unlike SQLite/D1); switch to `ilike()` if moving from D1 to PG.
3. **Replacing `@nuxt/ui` & Nuxt Modules**:
   - Most components are trivial CSS primitives, **except 5 admin widgets**: `UCommandPalette` (Fuse.js fuzzy search in `BlockPicker.vue`), `UDropdownMenu` (keyboard-navigable action menu in `BlockList.vue`), `USelectMenu` (multi-select tags in `AdminContentForm.vue`), `UInputTags` (`EditTechStack.vue`), and `UModal` (4 dialogs). Using native `<dialog>`, the HTML Popover API, and a ~40-line fuzzy filter avoids pulling any UI library.
   - `app/utils/motion.ts` is already pure WAAPI; `SiteSearch.vue` and `ContentImageGallery.vue` already use native `<dialog>`, making extraction to vanilla JS straightforward.
   - Replacing `@nuxt/image` (`<NuxtImg>`) with `/cdn-cgi/image/...` requires Cloudflare Image Transformations enabled on `ropodl.com` and a raw-URL fallback in local dev (`localhost` / `127.0.0.1`).
4. **Edge Caching, Host Scoping & Streaming**:
   - Never cache HTML across `www.ropodl.com` and `ropodl.com`, and never cache `?preview=1`, `/admin/**`, `/login`, `/saved`, or requests with `Cookie` headers.
   - Void's `routing.revalidate` ISR only runs inside Void's Nitro/native wrapper; moving off Void requires implementing explicit `caches.default` / KV caching in Hono middleware and updating `public/_headers` + `public/sw.js`.
   - If using `hono/jsx/streaming`, resolve critical 404/auth lookups before starting the stream (status codes/headers cannot change once streaming begins), or buffer public cacheable pages.
