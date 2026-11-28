<script setup lang="ts">
import { blogPostFormats, type BlogPostFormat } from '../../utils/blog-post-formats'

interface BlogPost {
  slug: string
  title: string
  summary: string
  imageUrl: string | null
  createdAt: string | number
  publishedAt: string | number | null
  postFormat: BlogPostFormat
  category?: { title: string, slug: string } | null
  tags?: { title: string, slug: string }[]
}

interface PaginatedResponse<T> { items: T[], page: number, totalItems: number, totalPages: number }
const postsPerPage = 10
const route = useRoute()
const router = useRouter()
const searchText = ref(typeof route.query.q === 'string' ? route.query.q : '')
const selectedFormat = ref(typeof route.query.format === 'string' ? route.query.format : '')
const selectedCategory = ref(typeof route.query.category === 'string' ? route.query.category : '')
const selectedTag = ref(typeof route.query.tag === 'string' ? route.query.tag : '')
const apiQuery = computed(() => ({
  page: route.query.page || 1,
  q: route.query.q || undefined,
  format: route.query.format || undefined,
  category: route.query.category || undefined,
  tag: route.query.tag || undefined
}))
// Independent requests start together so server rendering waits for one round trip instead of several.
const [{ data: response, pending, error }, { data: categories }, { data: page }] = await Promise.all([
  useFetch<PaginatedResponse<BlogPost>>('/api/blogs', { query: apiQuery, default: () => ({ items: [], page: 1, totalItems: 0, totalPages: 1 }) }),
  useFetch<{ title: string, slug: string }[]>('/api/blog-categories'),
  useFetch<{ content: Record<string, string>, seoTitle: string, seoDescription: string }>('/api/pages/blogs')
])
const posts = computed(() => response.value?.items ?? [])
const totalPages = computed(() => response.value?.totalPages ?? 1)
const currentPage = computed(() => response.value?.page ?? 1)
const totalItems = computed(() => response.value?.totalItems ?? 0)
const hasFilters = computed(() => Boolean(apiQuery.value.q || apiQuery.value.format || apiQuery.value.category || apiQuery.value.tag))
const pageStart = computed(() => totalItems.value ? (currentPage.value - 1) * postsPerPage + 1 : 0)
const pageEnd = computed(() => Math.min(currentPage.value * postsPerPage, totalItems.value))
let searchTimer: ReturnType<typeof setTimeout> | undefined
watch(searchText, (value) => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => updateQuery({ q: value.trim() || undefined }), 250)
})
watch([selectedFormat, selectedCategory, selectedTag], () => {
  updateQuery({
    format: selectedFormat.value || undefined,
    category: selectedCategory.value || undefined,
    tag: selectedTag.value || undefined
  })
})
watch(() => route.query, (query) => {
  searchText.value = typeof query.q === 'string' ? query.q : ''
  selectedFormat.value = typeof query.format === 'string' ? query.format : ''
  selectedCategory.value = typeof query.category === 'string' ? query.category : ''
  selectedTag.value = typeof query.tag === 'string' ? query.tag : ''
}, { deep: true })
function updateQuery(values: Record<string, string | undefined>) {
  const query: Record<string, string | string[] | null | undefined> = { ...route.query, page: undefined }
  for (const [key, value] of Object.entries(values)) query[key] = value
  void router.replace({ path: route.path, query })
}
onBeforeUnmount(() => clearTimeout(searchTimer))
const copy = computed(() => page.value?.content || {})
const siteOrigin = useSiteOrigin()
usePageSeo(() => ({
  title: page.value?.seoTitle || 'Blog - Saroj Poudel',
  description: page.value?.seoDescription || 'Notes, ideas, and things I have learned while building for the web.',
  schema: {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    'name': page.value?.seoTitle || 'Blog - Saroj Poudel',
    'description': page.value?.seoDescription || 'Notes, ideas, and things I have learned while building for the web.',
    'mainEntity': {
      '@type': 'ItemList',
      'itemListElement': posts.value.map((post, index) => ({
        '@type': 'ListItem',
        'position': index + 1,
        'url': `${siteOrigin}/blogs/${post.slug}`,
        'name': post.title
      }))
    }
  }
}))

function formatDate(value: string | number) {
  return new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(value))
}

function formatLabel(value: BlogPostFormat) {
  return value === 'standard' ? 'Post' : blogPostFormats.find(format => format.value === value)?.label || 'Post'
}
</script>

<template>
  <PublicPageMotion
    preset="blog-list"
    class="block space-y-12 py-8 sm:py-12"
  >
    <header class="flex max-w-2xl items-end justify-between gap-4">
      <div class="space-y-5">
        <p class="font-mono text-xs font-semibold uppercase tracking-[0.24em] text-primary">
          {{ copy.eyebrow || 'Blog' }}
        </p>
        <h1 class="text-4xl font-bold tracking-tight text-highlighted sm:text-5xl">
          {{ copy.heading || 'Blog' }}
        </h1>
        <p class="font-mono text-base leading-7 text-muted">
          {{ copy.description }}
        </p>
      </div>
      <a
        href="/feed.xml"
        class="mb-1 inline-flex shrink-0 items-center gap-2 rounded-lg border border-default px-3 py-2 text-xs text-muted transition-colors hover:border-primary/40 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      ><UIcon
        name="i-lucide-rss"
        class="size-4"
      />RSS</a>
    </header>

    <section
      aria-label="Recent blog posts"
      class="space-y-4"
    >
      <div
        v-if="!pending && !error && (totalItems || hasFilters)"
        class="grid gap-3 sm:grid-cols-3"
      >
        <label
          class="sr-only"
          for="blog-search"
        >Search blog posts</label>
        <input
          id="blog-search"
          v-model="searchText"
          maxlength="100"
          type="search"
          placeholder="Search blog posts…"
          class="min-h-11 rounded-lg border border-default bg-elevated/40 px-3 text-sm text-highlighted outline-none transition-colors placeholder:text-muted focus:border-primary"
        >
        <label
          class="sr-only"
          for="blog-format-filter"
        >Filter by post format</label>
        <select
          id="blog-format-filter"
          v-model="selectedFormat"
          class="min-h-11 rounded-lg border border-default bg-elevated/40 px-3 text-sm text-highlighted outline-none transition-colors focus:border-primary"
        >
          <option value="">
            All post formats
          </option>
          <option
            v-for="format in blogPostFormats"
            :key="format.value"
            :value="format.value"
          >
            {{ format.label }}
          </option>
        </select>
        <label
          class="sr-only"
          for="blog-category-filter"
        >Filter by category</label>
        <select
          id="blog-category-filter"
          v-model="selectedCategory"
          class="min-h-11 rounded-lg border border-default bg-elevated/40 px-3 text-sm text-highlighted outline-none transition-colors focus:border-primary"
        >
          <option value="">
            All categories
          </option>
          <option
            v-for="category in categories"
            :key="category.slug"
            :value="category.slug"
          >
            {{ category.title }}
          </option>
        </select>
      </div>
      <div
        v-if="pending"
        class="rounded-xl border border-default bg-elevated/40 p-6 text-sm text-muted"
      >
        Loading articles…
      </div>
      <div
        v-else-if="error"
        class="rounded-xl border border-default bg-elevated/40 p-6 text-sm text-muted"
      >
        Articles are temporarily unavailable.
      </div>
      <div
        v-else-if="!totalItems && !hasFilters"
        class="rounded-xl border border-default bg-elevated/40 p-8 text-center text-sm text-muted"
      >
        No published articles yet.
      </div>
      <div
        v-else-if="!posts.length"
        class="rounded-xl border border-default bg-elevated/40 p-8 text-center text-sm text-muted"
      >
        No blog posts match these filters.
      </div>
      <p
        v-if="totalItems"
        class="text-xs text-muted"
        aria-live="polite"
      >
        Showing {{ pageStart }}–{{ pageEnd }} of {{ totalItems }} blog posts
      </p>

      <Motion
        v-for="(post, index) in posts"
        :key="post.slug"
        as="div"
        :while-hover="{ y: -2 }"
        :while-press="{ scale: 0.985 }"
        :transition="{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }"
      >
        <NuxtLink
          prefetch-on="interaction"
          :to="`/blogs/${post.slug}`"
          :aria-label="`Read blog post: ${post.title}`"
          :title="`Read ${post.title}`"
          class="group block rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <UCard
            class="bg-elevated/50 transition-colors group-hover:bg-elevated"
            :ui="{ body: 'p-6 sm:p-8' }"
          >
            <div class="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
              <div
                v-if="post.imageUrl"
                class="overflow-hidden rounded-lg sm:order-2 sm:w-48"
              >
                <NuxtImg
                  :src="post.imageUrl"
                  :alt="`${post.title} cover image`"
                  width="768"
                  height="480"
                  sizes="sm:100vw md:192px"
                  format="webp"
                  quality="76"
                  :loading="currentPage === 1 && index === 0 ? 'eager' : 'lazy'"
                  :fetchpriority="currentPage === 1 && index === 0 ? 'high' : 'auto'"
                  decoding="async"
                  :style="{ viewTransitionName: `blog-cover-${post.slug}` }"
                  class="aspect-[16/10] w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.025]"
                />
              </div>
              <div class="max-w-2xl space-y-4">
                <div class="flex flex-wrap items-center gap-x-3 gap-y-2 font-mono text-xs text-muted">
                  <UBadge
                    color="primary"
                    variant="subtle"
                    size="sm"
                  >
                    {{ formatLabel(post.postFormat || 'standard') }}
                  </UBadge>
                  <time :datetime="new Date(post.publishedAt || post.createdAt).toISOString()">{{ formatDate(post.publishedAt || post.createdAt) }}</time>
                  <span
                    v-if="currentPage === 1 && index === 0"
                    class="text-primary"
                  >Featured</span>
                </div>
                <h2 class="text-xl font-semibold tracking-tight text-highlighted transition-colors group-hover:text-primary sm:text-2xl">
                  {{ post.title }}
                </h2>
                <p
                  v-if="post.summary"
                  class="font-mono text-sm leading-7 text-muted"
                >
                  {{ post.summary }}
                </p>
              </div>
              <span
                class="inline-flex shrink-0 items-center gap-2 text-sm text-muted transition-colors group-hover:text-primary sm:order-3"
              >
                Read
                <UIcon
                  name="i-lucide-arrow-up-right"
                  class="size-4"
                />
              </span>
            </div>
          </UCard>
        </NuxtLink>
      </Motion>
      <ContentPagination
        v-if="totalItems"
        :page="currentPage"
        :total-pages="totalPages"
      />
    </section>
    <LazyContactCta hydrate-on-visible />
  </PublicPageMotion>
</template>
