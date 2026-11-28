<script setup lang="ts">
interface ProjectRecord {
  slug: string
  title: string
  summary: string
  imageUrl: string | null
  createdAt: string | number
  type?: { title: string, slug: string } | null
}

interface ProjectType { title: string, slug: string }
interface PaginatedResponse<T> { items: T[], page: number, totalItems: number, totalPages: number }
const route = useRoute()
const router = useRouter()
const searchText = ref(typeof route.query.q === 'string' ? route.query.q : '')
const selectedType = ref(typeof route.query.type === 'string' ? route.query.type : '')
const apiQuery = computed(() => ({ page: route.query.page || 1, q: route.query.q || undefined, type: route.query.type || undefined }))
// Independent requests start together so server rendering waits for one round trip instead of several.
const [{ data: response, pending, error }, { data: typeResponse, error: typeError }, { data: page }] = await Promise.all([
  useFetch<PaginatedResponse<ProjectRecord>>('/api/projects', { query: apiQuery, default: () => ({ items: [], page: 1, totalItems: 0, totalPages: 1 }) }),
  useFetch<ProjectType[]>('/api/project-types', { default: () => [] }),
  useFetch<{ content: Record<string, string>, seoTitle: string, seoDescription: string }>('/api/pages/projects')
])
const projects = computed(() => response.value?.items ?? [])
const allProjectTypes = computed(() => typeResponse.value ?? [])
const totalItems = computed(() => response.value?.totalItems ?? 0)
const totalPages = computed(() => response.value?.totalPages ?? 1)
const currentPage = computed(() => response.value?.page ?? 1)
const projectsPerPage = 10
const pageStart = computed(() => totalItems.value ? (currentPage.value - 1) * 10 + 1 : 0)
const pageEnd = computed(() => Math.min(currentPage.value * 10, totalItems.value))
const hasFilters = computed(() => Boolean(apiQuery.value.q || apiQuery.value.type))
let searchTimer: ReturnType<typeof setTimeout> | undefined
watch(searchText, (value) => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => updateQuery({ q: value.trim() || undefined }), 250)
})
watch(selectedType, value => updateQuery({ type: value || undefined }))
watch(() => route.query, (query) => {
  searchText.value = typeof query.q === 'string' ? query.q : ''
  selectedType.value = typeof query.type === 'string' ? query.type : ''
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
  title: page.value?.seoTitle || 'Projects - Saroj Poudel',
  description: page.value?.seoDescription || 'Selected digital products, websites, and creative work by Saroj Poudel.',
  schema: {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    'name': page.value?.seoTitle || 'Projects - Saroj Poudel',
    'description': page.value?.seoDescription || 'Selected digital products, websites, and creative work by Saroj Poudel.',
    'mainEntity': {
      '@type': 'ItemList',
      'itemListElement': projects.value.map((project, index) => ({
        '@type': 'ListItem',
        'position': index + 1,
        'url': `${siteOrigin}/projects/${project.slug}`,
        'name': project.title,
        'image': project.imageUrl ? new URL(project.imageUrl, siteOrigin).href : undefined
      }))
    }
  }
}))

function year(value: string | number) {
  return new Intl.DateTimeFormat('en', { year: 'numeric', timeZone: 'UTC' }).format(new Date(value))
}
</script>

<template>
  <PublicPageMotion
    preset="project-list"
    class="block space-y-12 py-8 sm:py-12"
  >
    <header class="max-w-2xl space-y-5">
      <p class="font-mono text-xs font-semibold uppercase tracking-[0.24em] text-primary">
        {{ copy.eyebrow || 'Selected work' }}
      </p>
      <h1 class="text-4xl font-bold tracking-tight text-highlighted sm:text-5xl">
        {{ copy.heading || 'Projects' }}
      </h1>
      <p class="font-mono text-base leading-7 text-muted">
        {{ copy.description }}
      </p>
    </header>

    <section
      aria-label="Selected projects"
      class="space-y-5"
    >
      <div
        v-if="!pending && !error && (totalItems || hasFilters)"
        class="grid gap-3 sm:grid-cols-[minmax(0,1fr)_14rem]"
      >
        <label
          class="sr-only"
          for="project-search"
        >Search projects</label>
        <input
          id="project-search"
          v-model="searchText"
          maxlength="100"
          type="search"
          placeholder="Search projects…"
          class="min-h-11 rounded-lg border border-default bg-elevated/40 px-3 text-sm text-highlighted outline-none transition-colors placeholder:text-muted focus:border-primary"
        >
        <label
          class="sr-only"
          for="project-type-filter"
        >Filter by work type</label>
        <select
          id="project-type-filter"
          v-model="selectedType"
          class="min-h-11 rounded-lg border border-default bg-elevated/40 px-3 text-sm text-highlighted outline-none transition-colors focus:border-primary"
        >
          <option value="">
            All work types
          </option>
          <option
            v-for="type in allProjectTypes"
            :key="type.slug"
            :value="type.slug"
          >
            {{ type.title }}
          </option>
        </select>
      </div>
      <div
        v-if="pending"
        class="rounded-xl border border-default bg-elevated/40 p-6 text-sm text-muted"
      >
        Loading projects…
      </div>
      <div
        v-else-if="error"
        class="rounded-xl border border-default bg-elevated/40 p-6 text-sm text-muted"
      >
        Projects are temporarily unavailable.
      </div>
      <div
        v-else-if="!totalItems && !hasFilters"
        class="rounded-xl border border-default bg-elevated/40 p-8 text-center text-sm text-muted"
      >
        No published projects yet.
      </div>
      <p
        v-if="typeError"
        role="alert"
        class="text-sm text-error"
      >
        Work-type filters are temporarily unavailable.
      </p>
      <div
        v-if="!pending && !error && !totalItems && hasFilters"
        class="rounded-xl border border-default bg-elevated/40 p-8 text-center text-sm text-muted"
      >
        No projects match these filters.
      </div>

      <p
        v-if="totalItems"
        class="text-xs text-muted"
        aria-live="polite"
      >
        Showing {{ pageStart }}–{{ pageEnd }} of {{ totalItems }} projects
      </p>

      <Motion
        v-for="(project, index) in projects"
        :key="project.slug"
        as="div"
        :while-hover="{ y: -2 }"
        :while-press="{ scale: 0.985 }"
        :transition="{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }"
      >
        <NuxtLink
          :to="`/projects/${project.slug}`"
          prefetch-on="interaction"
          :aria-label="`View project case study: ${project.title}`"
          :title="`View ${project.title}`"
          class="group block overflow-hidden rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <article class="grid overflow-hidden rounded-xl border border-default bg-elevated/50 transition-colors group-hover:bg-elevated md:grid-cols-2">
            <div class="relative aspect-[16/10] min-h-48 overflow-hidden border-b border-default bg-zinc-950 md:aspect-auto md:border-b-0 md:border-r md:h-full">
              <NuxtImg
                v-if="project.imageUrl"
                :src="project.imageUrl"
                :alt="project.title"
                width="960"
                height="640"
                sizes="sm:100vw md:50vw"
                format="webp"
                quality="78"
                :loading="index === 0 ? 'eager' : 'lazy'"
                :fetchpriority="index === 0 ? 'high' : 'auto'"
                decoding="async"
                :style="{ viewTransitionName: `project-cover-${project.slug}` }"
                class="absolute inset-0 size-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.025]"
              />
              <div
                v-else
                class="absolute inset-0 flex items-center justify-center bg-[radial-gradient(ellipse_at_top_left,rgba(239,68,68,0.22),transparent_55%)]"
              >
                <div class="flex size-24 items-center justify-center rounded-3xl border border-white/10 bg-zinc-900/70 text-primary shadow-2xl shadow-black/30">
                  <UIcon
                    name="i-lucide-panels-top-left"
                    class="size-10"
                  />
                </div>
              </div>
              <span class="absolute bottom-4 right-4 rounded-full border border-white/10 bg-black/40 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.18em] text-white/70">{{ String((currentPage - 1) * projectsPerPage + index + 1).padStart(2, '0') }}</span>
            </div>

            <div class="flex flex-col items-start p-6 sm:p-8 lg:p-10">
              <div class="mb-5 flex w-full items-center justify-between gap-3">
                <UBadge
                  color="primary"
                  variant="subtle"
                >{{ project.type?.title || 'Featured project' }}</UBadge>
                <span class="font-mono text-xs text-muted">{{ year(project.createdAt) }}</span>
              </div>
              <h2 class="line-clamp-3 text-2xl font-bold tracking-tight text-highlighted transition-colors group-hover:text-primary sm:text-3xl">{{ project.title }}</h2>
              <p
                v-if="project.summary"
                class="mt-4 line-clamp-3 font-mono text-sm leading-7 text-muted"
              >{{ project.summary }}</p>
              <span class="mt-6 inline-flex items-center gap-2 text-sm text-muted transition-colors group-hover:text-primary">View case study <UIcon
                name="i-lucide-arrow-up-right"
                class="size-4"
              /></span>
            </div>
          </article>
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
