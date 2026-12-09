import { and, desc, eq, ilike, or } from 'drizzle-orm'
import { Hono } from 'hono'
import { blogs, projects, sitePages } from '../db/schema'
import type { AppEnv } from '../env'
import { RichContent } from '../views/components/RichContent'
import { Badge, Button, Card, Empty, FormField, Input, Pagination, Textarea } from '../views/components/ui'
import { ErrorPage } from '../views/layouts/ErrorPage'
import { PublicLayout } from '../views/layouts/PublicLayout'

export const publicRoutes = new Hono<AppEnv>()

const DEFAULT_CSS = '/assets/styles.css'

function isLocalRequest(c: { req: { url: string } }) {
  const host = new URL(c.req.url).hostname
  return host === 'localhost' || host === '127.0.0.1'
}

publicRoutes.get('/', async (c) => {
  const db = c.get('db')
  const [recentBlogs, featuredProjects] = await Promise.all([
    db.select().from(blogs).where(eq(blogs.status, 'published')).orderBy(desc(blogs.createdAt)).limit(4),
    db.select().from(projects).where(eq(projects.status, 'published')).orderBy(desc(projects.createdAt)).limit(4)
  ])

  return c.html(
    <PublicLayout
      title="Saroj Poudel - Full-stack developer & designer · ropodl"
      description="I'm a full-stack developer and designer based in Kathmandu, Nepal."
      currentPath="/"
      cssHref={DEFAULT_CSS}
      scripts={['/assets/public.js']}
    >
      <section style="padding-block: 3rem 3.5rem;">
        <img
          src="/saroj-poudel-320-v2.webp"
          alt="Saroj Poudel"
          width="144"
          height="144"
          style="width: 9rem; height: 9rem; border-radius: 9999px; object-fit: cover; margin-bottom: 2rem; border: 1px solid var(--border-default);"
        />
        <h1 style="font-size: clamp(2rem, 4.5vw, 3rem); font-weight: 700; letter-spacing: -0.025em; line-height: 1.15; color: var(--text-highlighted); margin: 0 0 1.25rem; max-width: 44rem;">
          Hi, I&apos;m Saroj Poudel.
          <br />
          I&apos;m a full-stack developer and designer based in Kathmandu, Nepal.
        </h1>
        <p style="font-family: var(--font-mono); max-width: 46rem; color: var(--text-muted); font-size: 0.95rem; line-height: 1.85; margin: 0 0 2rem;">
          I focus on creating digital experiences that are intuitive, enjoyable, and effective. I&apos;ve been building things with Vue, Drizzle, and Nuxt, combining design sense with strong engineering to deliver practical solutions. Explore my{' '}
          <a href="/projects" style="color: var(--text-highlighted); text-decoration: underline; text-decoration-color: var(--color-primary-400); text-underline-offset: 4px;">projects</a>.
        </p>
        <div>
          <Button href="/contact" variant="primary">Get in touch →</Button>
        </div>
      </section>

      <section style="margin-top: 2.5rem;">
        <div style="display: flex; align-items: baseline; justify-content: space-between; margin-bottom: 1.25rem;">
          <div>
            <div style="font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.08em; color: var(--color-primary-400); font-weight: 600; margin-bottom: 0.25rem;">Selected work</div>
            <h2 style="margin: 0; font-size: 1.5rem; font-weight: 700; color: var(--text-highlighted);">Projects</h2>
          </div>
          <a href="/projects" style="font-size: 0.875rem; color: var(--color-primary-400);">See all</a>
        </div>
        {featuredProjects.length === 0 ? (
          <Empty title="No projects yet" description="Published projects will appear here." />
        ) : (
          <div style="display: grid; gap: 1rem; grid-template-columns: repeat(auto-fit, minmax(18rem, 1fr));">
            {featuredProjects.map((project) => (
              <a href={`/projects/${project.slug}`}>
                <Card interactive>
                  <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; margin-bottom: 0.5rem; font-size: 0.75rem; color: var(--text-dimmed);">
                    <span>Web Development</span>
                    {(project.publishedAt || project.createdAt) && (
                      <span>{new Date(project.publishedAt || project.createdAt).getFullYear()}</span>
                    )}
                  </div>
                  <h3 style="margin: 0 0 0.5rem; font-size: 1.0625rem; color: var(--text-highlighted);">{project.title}</h3>
                  {project.summary && <p style="margin: 0 0 0.75rem; font-size: 0.875rem; color: var(--text-muted);">{project.summary}</p>}
                  <span style="font-size: 0.8125rem; font-weight: 500; color: var(--color-primary-400);">View project →</span>
                </Card>
              </a>
            ))}
          </div>
        )}
      </section>

      {recentBlogs.length > 0 && (
        <section style="margin-top: 3rem;">
          <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 1.25rem;">
            <h2 style="margin: 0; font-size: 1.5rem; font-weight: 700; color: var(--text-highlighted);">Recent Writing</h2>
            <a href="/blogs" style="font-size: 0.875rem; color: var(--color-primary-400);">View all</a>
          </div>
          <div style="display: grid; gap: 1rem; grid-template-columns: repeat(auto-fit, minmax(18rem, 1fr));">
            {recentBlogs.map((post) => (
              <a href={`/blogs/${post.slug}`}>
                <Card interactive>
                  <h3 style="margin: 0 0 0.5rem; font-size: 1.0625rem; color: var(--text-highlighted);">{post.title}</h3>
                  {post.summary && <p style="margin: 0; font-size: 0.875rem; color: var(--text-muted);">{post.summary}</p>}
                </Card>
              </a>
            ))}
          </div>
        </section>
      )}

      <section style="margin-top: 4rem;">
        <Card>
          <div style="display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 1.5rem; padding-block: 0.5rem;">
            <div>
              <div style="font-size: 0.875rem; color: var(--text-muted); margin-bottom: 0.25rem;">Have a project in mind?</div>
              <h2 style="margin: 0; font-size: 1.5rem; font-weight: 700; color: var(--text-highlighted);">Let&apos;s make something thoughtful.</h2>
            </div>
            <Button href="/contact" variant="primary">Start a conversation</Button>
          </div>
        </Card>
      </section>
    </PublicLayout>
  )
})

publicRoutes.get('/about', async (c) => {
  const db = c.get('db')
  const [page] = await db.select().from(sitePages).where(eq(sitePages.slug, 'about')).limit(1)

  const skills = [
    'Vue.js', 'Nuxt', 'TypeScript', 'Node.js', 'Express.js', 'Hono',
    'UI design', 'HTML', 'CSS', 'JavaScript', 'Git', 'Laravel',
    'SEO', 'Figma', 'Adobe XD', 'Illustrator', 'Photoshop',
    'Premiere Pro', 'DigitalOcean', 'cPanel'
  ]

  return c.html(
    <PublicLayout title={page?.seoTitle || 'About Saroj Poudel · ropodl'} description={page?.seoDescription || 'Developer by craft, designer by instinct.'} currentPath="/about" cssHref={DEFAULT_CSS} scripts={['/assets/public.js']}>
      <article style="max-width: 48rem; margin-inline: auto;">
        <div style="font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.08em; color: var(--color-primary-400); font-weight: 600; margin-bottom: 0.5rem;">
          A little about me
        </div>
        <h1 style="font-size: clamp(2rem, 4vw, 2.75rem); font-weight: 700; color: var(--text-highlighted); margin: 0 0 1.5rem;">
          Developer by craft, designer by instinct.
        </h1>
        {page?.content ? (
          <RichContent content={page.content} isLocal={isLocalRequest(c)} />
        ) : (
          <div style="display: flex; flex-direction: column; gap: 1rem; color: var(--text-muted); line-height: 1.75;">
            <p style="margin: 0;">
              I&apos;m Saroj, a frontend developer and designer. I enjoy turning ideas into intuitive digital experiences that are useful, thoughtful, and a pleasure to use.
            </p>
            <p style="margin: 0;">
              I work across the stack, building responsive interfaces with Vue and Nuxt, and creating backend services with tools like Express.js and Hono. I care about clear design, maintainable code, and the details that make a product feel complete.
            </p>
            <p style="margin: 0;">
              Over the years I&apos;ve worked with designers, product teams, and developers to shape new products and improve existing ones, bringing a practical mix of visual design and engineering to each project.
            </p>
          </div>
        )}

        <section style="margin-top: 2.5rem;">
          <h2 style="font-size: 1.125rem; font-weight: 600; color: var(--text-highlighted); margin: 0 0 1rem;">Tools &amp; Technologies</h2>
          <div style="display: flex; flex-wrap: wrap; gap: 0.5rem;">
            {skills.map((skill) => (
              <Badge>{skill}</Badge>
            ))}
          </div>
        </section>

        <div style="margin-top: 2rem;">
          <Button href="/contact" variant="primary">Get in touch ↗</Button>
        </div>

        <section style="margin-top: 3.5rem;">
          <div style="border: 1px solid rgb(239 68 68 / 25%); border-radius: var(--radius-xl); background: rgb(239 68 68 / 4%); padding: 2rem; display: grid; grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr)); gap: 1.5rem; align-items: center;">
            <div>
              <div style="font-family: var(--font-mono); font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.08em; color: var(--color-primary-400); font-weight: 600; margin-bottom: 0.5rem;">
                The value I bring
              </div>
              <h2 style="margin: 0; font-size: 1.5rem; font-weight: 700; line-height: 1.25; color: var(--text-highlighted);">
                Thoughtful design. Solid engineering. One complete experience.
              </h2>
            </div>
            <p style="font-family: var(--font-mono); margin: 0; font-size: 0.875rem; line-height: 1.75; color: var(--text-muted);">
              I connect visual design with full-stack development to help ideas become useful, polished products. From shaping the interface to building, launching, and maintaining it, I keep the details working together.
            </p>
          </div>
        </section>

        <section style="margin-top: 3.5rem;">
          <div style="font-family: var(--font-mono); font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.08em; color: var(--color-primary-400); font-weight: 600; margin-bottom: 0.25rem;">
            A considered process
          </div>
          <h2 style="margin: 0 0 0.75rem; font-size: 1.5rem; font-weight: 700; color: var(--text-highlighted);">How I work</h2>
          <p style="font-family: var(--font-mono); margin: 0 0 1.5rem; font-size: 0.875rem; color: var(--text-muted); line-height: 1.7;">
            Good work comes from understanding the problem, making deliberate choices, and following through beyond the first release.
          </p>
          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr)); gap: 1rem;">
            {[
              { n: '01', title: 'Understand the goal', desc: 'Align on the people, problem, and outcome before settling on a solution.' },
              { n: '02', title: 'Shape the experience', desc: 'Give the content, structure, and visual direction a clear purpose.' },
              { n: '03', title: 'Build it end to end', desc: 'Bring the interface and underlying functionality together with care.' },
              { n: '04', title: 'Launch and keep improving', desc: 'Prepare for search, deployment, and the practical work of keeping things running.' }
            ].map((step) => (
              <Card>
                <div style="display: flex; align-items: flex-start; gap: 0.875rem;">
                  <span style="font-family: var(--font-mono); font-size: 0.75rem; font-weight: 600; color: var(--color-primary-400); background: var(--color-primary-soft); padding: 0.25rem 0.5rem; border-radius: 0.375rem;">
                    {step.n}
                  </span>
                  <div>
                    <h3 style="margin: 0 0 0.35rem; font-size: 1rem; color: var(--text-highlighted);">{step.title}</h3>
                    <p style="font-family: var(--font-mono); margin: 0; font-size: 0.8125rem; color: var(--text-muted); line-height: 1.6;">{step.desc}</p>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </section>

        <section style="margin-top: 3.5rem;">
          <div style="font-family: var(--font-mono); font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.08em; color: var(--color-primary-400); font-weight: 600; margin-bottom: 0.25rem;">
            FAQ
          </div>
          <h2 style="margin: 0 0 1.25rem; font-size: 1.5rem; font-weight: 700; color: var(--text-highlighted);">Common questions</h2>
          <div style="display: flex; flex-direction: column; gap: 0.5rem;">
            {[
              { q: 'What do you specialize in?', a: 'Full-stack web applications and interfaces with Vue, Nuxt, TypeScript, Hono, and Drizzle.' },
              { q: 'Do you handle both design and development?', a: 'Yes — from UI/UX design in Figma to frontend, backend, database, and deployment.' },
              { q: 'Where are you based?', a: 'Kathmandu, Nepal, working with both local and remote teams.' },
              { q: 'How do engagements usually start?', a: 'With a quick conversation about your goals, timeline, and scope via the contact page.' }
            ].map((item) => (
              <details style="border: 1px solid var(--border-default); border-radius: var(--radius-lg); background: var(--bg-muted); padding: 1rem 1.25rem;">
                <summary style="cursor: pointer; font-weight: 600; color: var(--text-highlighted); list-style: none; display: flex; align-items: center; justify-content: space-between; gap: 1rem;">
                  <span>{item.q}</span>
                  <span style="color: var(--color-primary-400); font-family: var(--font-mono); font-size: 0.875rem;">+</span>
                </summary>
                <p style="margin: 0.75rem 0 0; font-size: 0.875rem; color: var(--text-muted); line-height: 1.65;">{item.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section style="margin-top: 3.5rem;">
          <div style="font-family: var(--font-mono); font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.08em; color: var(--color-primary-400); font-weight: 600; margin-bottom: 0.25rem;">
            The journey
          </div>
          <h2 style="margin: 0 0 0.75rem; font-size: 1.5rem; font-weight: 700; color: var(--text-highlighted);">Experience</h2>
          <p style="font-family: var(--font-mono); margin: 0 0 1.5rem; font-size: 0.875rem; color: var(--text-muted); line-height: 1.7;">
            A few of the teams and roles that have shaped how I approach design and development.
          </p>
          <div style="display: flex; flex-direction: column; gap: 1.5rem;">
            {[
              { role: 'Software Engineer', org: 'Aayulogic Pvt. Ltd.', period: '2024 - Present', bullets: [] },
              {
                role: 'Freelance Web Designer & Developer',
                org: 'API Technology Pvt. Ltd.',
                period: '2021 - 2024',
                bullets: [
                  'Designed, built, and maintained the company website on Nuxt 3 as its sole developer',
                  'Also produced video content for the company'
                ]
              },
              {
                role: 'Chief Technology Officer',
                org: 'SoftMahal Technologies',
                period: '2019 - 2023',
                bullets: [
                  'Led delivery of websites and admin panels for businesses, government, schools, and NGOs, including the Department of Drinking Water, Little Buddha College, and PHRD Nepal',
                  'Ran hosting and deployments for internal and client software across DigitalOcean, cPanel, and WHMCS'
                ]
              },
              {
                role: 'Graphic / Web Designer',
                org: 'Fivonest Technology',
                period: '2018 - 2019',
                bullets: [
                  'Designed graphics for client Facebook pages and websites such as Cakesewa',
                  'Started building front ends with Bootstrap, jQuery, and vanilla JavaScript'
                ]
              }
            ].map((job) => (
              <div style="border-bottom: 1px solid var(--border-muted); padding-bottom: 1.25rem;">
                <div style="display: flex; align-items: baseline; justify-content: space-between; gap: 1rem;">
                  <h3 style="margin: 0; font-size: 1.0625rem; color: var(--text-highlighted);">{job.role}</h3>
                  <span style="font-family: var(--font-mono); font-size: 0.75rem; color: var(--text-dimmed);">{job.period}</span>
                </div>
                <div style="font-size: 0.875rem; color: var(--color-primary-400); margin-top: 0.25rem;">{job.org}</div>
                {job.bullets.length > 0 && (
                  <ul style="font-family: var(--font-mono); margin: 0.625rem 0 0; padding-left: 1.25rem; font-size: 0.8125rem; color: var(--text-muted); line-height: 1.65;">
                    {job.bullets.map((b) => (
                      <li>{b}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </section>

        <section style="margin-top: 3.5rem;">
          <div style="border: 1px solid rgb(239 68 68 / 25%); border-radius: var(--radius-xl); background: rgb(239 68 68 / 4%); padding: 1.75rem 2rem; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 1.25rem;">
            <div>
              <div style="font-family: var(--font-mono); font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.08em; color: var(--color-primary-400); font-weight: 600; margin-bottom: 0.25rem;">
                Have a project in mind?
              </div>
              <h2 style="margin: 0; font-size: 1.5rem; font-weight: 700; color: var(--text-highlighted);">Let&apos;s make something thoughtful.</h2>
            </div>
            <Button href="/contact" variant="primary">Start a conversation ↗</Button>
          </div>
        </section>
      </article>
    </PublicLayout>
  )
})

publicRoutes.get('/contact', (c) => {
  const faqs = [
    {
      q: 'What kinds of projects do you take on?',
      a: 'Product websites, admin tools, and full-stack apps, especially Vue, Nuxt, and Laravel work that needs both design craft and solid engineering.'
    },
    {
      q: 'Do you work remotely?',
      a: 'Yes. I am based in Kathmandu, Nepal, and collaborate with local and remote teams.'
    },
    {
      q: 'How should I reach you?',
      a: 'Use the form on this page or email hello@ropodl.com. Include goals, timeline, and any links that help me understand the work.'
    },
    {
      q: 'How quickly do you reply?',
      a: 'I usually reply within a few business days. If the request is urgent, say so in the subject line.'
    }
  ]

  return c.html(
    <PublicLayout title="Contact Saroj Poudel · ropodl" description="Have a project in mind, want to collaborate, or just want to say hello?" currentPath="/contact" cssHref={DEFAULT_CSS} scripts={['/assets/public.js', '/assets/contact.js']}>
      <section style="max-width: 44rem; margin-inline: auto;">
        <div style="font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.08em; color: var(--color-primary-400); font-weight: 600; margin-bottom: 0.5rem;">
          Contact
        </div>
        <h1 style="font-size: clamp(2rem, 4vw, 2.75rem); font-weight: 700; color: var(--text-highlighted); margin: 0 0 0.75rem;">
          Let&apos;s make something good.
        </h1>
        <p style="color: var(--text-muted); margin: 0 0 1.5rem; line-height: 1.7;">
          Have a project in mind, want to collaborate, or just want to say hello? Send me a note and I&apos;ll get back to you.
        </p>

        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr)); gap: 1rem; margin-bottom: 1.5rem;">
          <Card>
            <div style="font-size: 0.75rem; color: var(--text-dimmed); margin-bottom: 0.25rem;">Email</div>
            <a href="mailto:hello@ropodl.com" style="font-weight: 600; color: var(--text-highlighted);">hello@ropodl.com</a>
          </Card>
          <Card>
            <div style="font-size: 0.75rem; color: var(--text-dimmed); margin-bottom: 0.25rem;">Based in</div>
            <div style="font-weight: 600; color: var(--text-highlighted);">Kathmandu, Nepal</div>
          </Card>
        </div>

        <Card>
          <form data-contact-form="true" style="display: flex; flex-direction: column; gap: 1rem;">
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr)); gap: 1rem;">
              <FormField label="Your name" forId="contact-name" required>
                <Input id="contact-name" name="name" required placeholder="Your name" />
              </FormField>
              <FormField label="Email address" forId="contact-email" required>
                <Input id="contact-email" name="email" type="email" required placeholder="you@example.com" />
              </FormField>
            </div>
            <FormField label="Subject" forId="contact-subject" required>
              <Input id="contact-subject" name="subject" required placeholder="What would you like to talk about?" />
            </FormField>
            <FormField label="Message" forId="contact-message" required>
              <Textarea id="contact-message" name="message" required rows={5} placeholder="Tell me a little about it..." />
            </FormField>
            <div data-contact-status="true" aria-live="polite" />
            <div style="display: flex; justify-content: flex-end;">
              <Button type="submit" variant="primary">Send a message ↗</Button>
            </div>
          </form>
        </Card>

        <section style="margin-top: 3rem;">
          <div style="font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.08em; color: var(--color-primary-400); font-weight: 600; margin-bottom: 0.25rem;">
            FAQ
          </div>
          <h2 style="font-size: 1.5rem; font-weight: 700; color: var(--text-highlighted); margin: 0 0 1.25rem;">Before you write</h2>
          <div style="display: flex; flex-direction: column; gap: 0.5rem;">
            {faqs.map((item) => (
              <details style="border: 1px solid var(--border-default); border-radius: var(--radius-lg); background: var(--bg-muted); padding: 1rem 1.25rem;">
                <summary style="cursor: pointer; font-weight: 600; color: var(--text-highlighted); list-style: none; display: flex; align-items: center; justify-content: space-between; gap: 1rem;">
                  <span>{item.q}</span>
                  <span style="color: var(--text-dimmed); font-family: var(--font-mono); font-size: 0.875rem;">+</span>
                </summary>
                <p style="margin: 0.75rem 0 0; font-size: 0.875rem; color: var(--text-muted); line-height: 1.65;">{item.a}</p>
              </details>
            ))}
          </div>
        </section>
      </section>
    </PublicLayout>
  )
})

publicRoutes.get('/blogs', async (c) => {
  const db = c.get('db')
  const q = c.req.query('q')?.trim() || ''
  const page = Math.max(1, Number(c.req.query('page') || 1))
  const pageSize = 12

  const where = q
    ? and(eq(blogs.status, 'published'), or(ilike(blogs.title, `%${q}%`), ilike(blogs.summary, `%${q}%`)))
    : eq(blogs.status, 'published')

  const rows = await db
    .select()
    .from(blogs)
    .where(where)
    .orderBy(desc(blogs.createdAt))
    .limit(pageSize + 1)
    .offset((page - 1) * pageSize)

  const hasMore = rows.length > pageSize
  const items = hasMore ? rows.slice(0, pageSize) : rows

  return c.html(
    <PublicLayout title="Blog · ropodl" currentPath="/blogs" cssHref={DEFAULT_CSS} scripts={['/assets/public.js', '/assets/filters.js']}>
      <div style="margin-bottom: 2rem;">
        <div style="font-family: var(--font-mono); font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.08em; color: var(--color-primary-400); font-weight: 600; margin-bottom: 0.5rem;">
          Blog
        </div>
        <div style="display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 1rem;">
          <div>
            <h1 style="margin: 0 0 0.75rem; font-size: clamp(2rem, 4vw, 2.75rem); font-weight: 700; color: var(--text-highlighted);">Blog</h1>
            <p style="font-family: var(--font-mono); margin: 0; max-width: 40rem; color: var(--text-muted); font-size: 0.9375rem; line-height: 1.7;">
              Writing about frontend development, design, and the process of making things for the web.
            </p>
          </div>
          <Button href="/feed.xml" variant="outline" size="sm">RSS</Button>
        </div>
      </div>

      {items.length === 0 ? (
        <div style="border: 1px solid var(--border-default); border-radius: var(--radius-lg); padding: 2.5rem 1.5rem; text-align: center; color: var(--text-muted); font-size: 0.9375rem;">
          {q ? `No posts matched "${q}".` : 'No published articles yet.'}
        </div>
      ) : (
        <div style="display: grid; gap: 1rem; grid-template-columns: repeat(auto-fit, minmax(18rem, 1fr));">
          {items.map((post) => (
            <a href={`/blogs/${post.slug}`}>
              <Card interactive>
                <h2 style="margin: 0 0 0.5rem; font-size: 1.125rem; color: var(--text-highlighted);">{post.title}</h2>
                {post.summary && <p style="margin: 0; font-size: 0.875rem; color: var(--text-muted);">{post.summary}</p>}
              </Card>
            </a>
          ))}
        </div>
      )}

      <Pagination page={page} totalPages={hasMore ? page + 1 : page} baseUrl={q ? `/blogs?q=${encodeURIComponent(q)}` : '/blogs'} />
    </PublicLayout>
  )
})

publicRoutes.get('/blogs/:slug', async (c) => {
  const db = c.get('db')
  const slug = c.req.param('slug')
  const preview = c.req.query('preview') === '1'
  const [post] = await db.select().from(blogs).where(eq(blogs.slug, slug)).limit(1)

  if (!post || (post.status !== 'published' && !preview)) {
    return c.html(<ErrorPage status={404} cssHref={DEFAULT_CSS} />, 404)
  }

  return c.html(
    <PublicLayout
      title={post.title}
      description={post.seoDescription || post.summary || undefined}
      ogType="article"
      currentPath="/blogs"
      cssHref={DEFAULT_CSS}
      scripts={['/assets/public.js', '/assets/article.js', '/assets/gallery.js']}
    >
      <article style="max-width: 48rem; margin-inline: auto;">
        <header style="margin-bottom: 2rem;">
          <div style="display: flex; align-items: center; gap: 0.5rem; margin-bottom: 0.75rem;">
            {post.status !== 'published' && <Badge variant="warning">Preview</Badge>}
            <button
              type="button"
              class="btn btn-outline btn-sm"
              data-bookmark-slug={post.slug}
              data-bookmark-title={post.title}
            >
              Save
            </button>
          </div>
          <h1 style="font-size: clamp(1.75rem, 3.5vw, 2.5rem); font-weight: 700; color: var(--text-highlighted); margin: 0 0 0.75rem;">
            {post.title}
          </h1>
          {post.summary && <p style="color: var(--text-muted); font-size: 1.0625rem; margin: 0;">{post.summary}</p>}
        </header>

        <RichContent content={post.content} isLocal={isLocalRequest(c)} />
      </article>
    </PublicLayout>
  )
})

publicRoutes.get('/projects', async (c) => {
  const db = c.get('db')
  const q = c.req.query('q')?.trim() || ''
  const where = q
    ? and(eq(projects.status, 'published'), or(ilike(projects.title, `%${q}%`), ilike(projects.summary, `%${q}%`)))
    : eq(projects.status, 'published')

  const items = await db.select().from(projects).where(where).orderBy(desc(projects.createdAt)).limit(24)

  return c.html(
    <PublicLayout title="Projects · ropodl" currentPath="/projects" cssHref={DEFAULT_CSS} scripts={['/assets/public.js', '/assets/filters.js']}>
      <div style="margin-bottom: 2rem;">
        <div style="font-family: var(--font-mono); font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.08em; color: var(--color-primary-400); font-weight: 600; margin-bottom: 0.5rem;">
          Selected work
        </div>
        <h1 style="margin: 0 0 0.75rem; font-size: clamp(2rem, 4vw, 2.75rem); font-weight: 700; color: var(--text-highlighted);">Projects</h1>
        <p style="font-family: var(--font-mono); margin: 0 0 1.5rem; max-width: 42rem; color: var(--text-muted); font-size: 0.9375rem; line-height: 1.7;">
          A selection of interfaces, experiments, and digital products shaped with care from the first sketch to the final detail.
        </p>
        <form method="get" action="/projects" data-filter-form="true" style="display: flex; flex-wrap: wrap; gap: 0.75rem; margin-bottom: 1rem;">
          <div style="flex: 1 1 18rem;">
            <Input name="q" value={q} placeholder="Search projects..." aria-label="Search projects" />
          </div>
          <Button type="submit" variant="secondary">Filter</Button>
        </form>
        <div style="font-size: 0.8125rem; color: var(--text-dimmed);">
          Showing 1–{items.length} of {items.length} projects
        </div>
      </div>

      {items.length === 0 ? (
        <Empty title="No matching projects" description="No published projects found." />
      ) : (
        <div style="display: flex; flex-direction: column; gap: 1.25rem;">
          {items.map((project, index) => (
            <a href={`/projects/${project.slug}`}>
              <Card interactive>
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr)); gap: 1.5rem; align-items: center;">
                  <div style="position: relative; border-radius: var(--radius-md); overflow: hidden; background: var(--bg-elevated); aspect-ratio: 16 / 10;">
                    {project.imageKey ? (
                      <img
                        src={`/api/media/${project.imageKey}`}
                        alt={project.title}
                        style="width: 100%; height: 100%; object-fit: cover;"
                      />
                    ) : (
                      <div style="width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; color: var(--text-dimmed); font-family: var(--font-mono); font-size: 0.875rem;">
                        {project.title}
                      </div>
                    )}
                    <span style="position: absolute; bottom: 0.625rem; right: 0.625rem; font-family: var(--font-mono); font-size: 0.75rem; background: rgb(9 9 11 / 80%); color: var(--text-highlighted); padding: 0.2rem 0.5rem; border-radius: 0.375rem;">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                  </div>
                  <div>
                    <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; margin-bottom: 0.75rem;">
                      <Badge>Web Development</Badge>
                      {(project.publishedAt || project.createdAt) && (
                        <span style="font-family: var(--font-mono); font-size: 0.75rem; color: var(--text-dimmed);">
                          {new Date(project.publishedAt || project.createdAt).getFullYear()}
                        </span>
                      )}
                    </div>
                    <h2 style="margin: 0 0 0.625rem; font-size: 1.375rem; font-weight: 700; color: var(--text-highlighted);">{project.title}</h2>
                    {project.summary && (
                      <p style="font-family: var(--font-mono); margin: 0 0 1rem; font-size: 0.875rem; color: var(--text-muted); line-height: 1.65;">
                        {project.summary}
                      </p>
                    )}
                    <span style="font-size: 0.875rem; font-weight: 500; color: var(--text-highlighted);">View case study ↗</span>
                  </div>
                </div>
              </Card>
            </a>
          ))}
        </div>
      )}

      <section style="margin-top: 3.5rem;">
        <div style="border: 1px solid rgb(239 68 68 / 25%); border-radius: var(--radius-xl); background: rgb(239 68 68 / 4%); padding: 1.75rem 2rem; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 1.25rem;">
          <div>
            <div style="font-family: var(--font-mono); font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.08em; color: var(--color-primary-400); font-weight: 600; margin-bottom: 0.25rem;">
              Have a project in mind?
            </div>
            <h2 style="margin: 0; font-size: 1.5rem; font-weight: 700; color: var(--text-highlighted);">Let&apos;s make something thoughtful.</h2>
          </div>
          <Button href="/contact" variant="primary">Start a conversation ↗</Button>
        </div>
      </section>
    </PublicLayout>
  )
})

publicRoutes.get('/projects/:slug', async (c) => {
  const db = c.get('db')
  const slug = c.req.param('slug')
  const [project] = await db.select().from(projects).where(eq(projects.slug, slug)).limit(1)

  if (!project || project.status !== 'published') {
    return c.html(<ErrorPage status={404} cssHref={DEFAULT_CSS} />, 404)
  }

  return c.html(
    <PublicLayout
      title={project.title}
      description={project.seoDescription || project.summary || undefined}
      currentPath="/projects"
      cssHref={DEFAULT_CSS}
      scripts={['/assets/public.js', '/assets/gallery.js']}
    >
      <article style="max-width: 48rem; margin-inline: auto;">
        <h1 style="font-size: clamp(1.75rem, 3.5vw, 2.5rem); font-weight: 700; color: var(--text-highlighted); margin: 0 0 0.75rem;">
          {project.title}
        </h1>
        {project.summary && <p style="color: var(--text-muted); font-size: 1.0625rem; margin: 0 0 2rem;">{project.summary}</p>}
        <RichContent content={project.content} isLocal={isLocalRequest(c)} />
      </article>
    </PublicLayout>
  )
})

publicRoutes.get('/saved', (c) => {
  return c.html(
    <PublicLayout title="Saved Articles" noindex={true} currentPath="/saved" cssHref={DEFAULT_CSS} scripts={['/assets/public.js', '/assets/article.js']}>
      <section style="max-width: 48rem; margin-inline: auto;">
        <h1 style="font-size: 2rem; font-weight: 700; color: var(--text-highlighted); margin-bottom: 1rem;">Saved Articles</h1>
        <div data-saved-list="true">
          <Empty title="No saved articles" description="Bookmark articles while reading to access them here." />
        </div>
      </section>
    </PublicLayout>
  )
})

publicRoutes.get('/login', (c) => {
  return c.html(
    <PublicLayout title="Sign In" noindex={true} currentPath="/login" cssHref={DEFAULT_CSS} scripts={['/assets/public.js']}>
      <section style="max-width: 24rem; margin-inline: auto; padding-block: 2rem;">
        <h1 style="font-size: 1.75rem; font-weight: 700; color: var(--text-highlighted); margin-bottom: 1.25rem;">Admin Sign In</h1>
        <Card>
          <form method="post" action="/api/auth/sign-in/email" style="display: flex; flex-direction: column; gap: 1rem;">
            <FormField label="Email" forId="login-email" required>
              <Input id="login-email" name="email" type="email" required autocomplete="email" />
            </FormField>
            <FormField label="Password" forId="login-password" required>
              <Input id="login-password" name="password" type="password" required autocomplete="current-password" />
            </FormField>
            <Button type="submit" variant="primary">Sign In</Button>
          </form>
        </Card>
      </section>
    </PublicLayout>
  )
})
