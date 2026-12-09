import { Document } from './Document'
import { Button, Card } from '../components/ui'
import { Icon } from '../components/Icon'

export interface ErrorPageProps {
  status?: number
  title?: string
  message?: string
  cssHref?: string
}

const STATUS_MESSAGES: Record<number, { title: string; message: string }> = {
  400: { title: 'Bad Request', message: 'The request could not be understood.' },
  401: { title: 'Unauthorized', message: 'You need to sign in to access this page.' },
  403: { title: 'Forbidden', message: 'You do not have permission to access this resource.' },
  404: { title: 'Page Not Found', message: 'The page you are looking for does not exist or has been moved.' },
  500: { title: 'Server Error', message: 'Something went wrong on our end. Please try again later.' }
}

export function ErrorPage({
  status = 500,
  title,
  message,
  cssHref
}: ErrorPageProps) {
  const fallback = STATUS_MESSAGES[status] ?? STATUS_MESSAGES[500]!
  const resolvedTitle = title ?? fallback.title
  const resolvedMessage = message ?? fallback.message

  return (
    <Document title={`${status} ${resolvedTitle}`} noindex={true} cssHref={cssHref}>
      <main class="error-page">
        <Card class="error-card">
          <p class="error-code">{status}</p>
          <h1 class="error-title">{resolvedTitle}</h1>
          <p class="error-message">{resolvedMessage}</p>
          <div style="display: flex; justify-content: center; gap: 0.75rem;">
            <Button href="/" variant="primary">
              <Icon name="home" size={16} />
              <span>Go Home</span>
            </Button>
            <Button href="/blogs" variant="outline">
              <span>Browse Blogs</span>
            </Button>
          </div>
        </Card>
      </main>
    </Document>
  )
}
