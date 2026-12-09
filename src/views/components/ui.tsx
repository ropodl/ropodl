import type { Child } from 'hono/jsx'
import { Icon } from './Icon'

export interface ButtonProps {
  variant?: 'primary' | 'secondary' | 'ghost' | 'outline' | 'danger'
  size?: 'sm' | 'md' | 'lg'
  href?: string
  type?: 'button' | 'submit' | 'reset'
  disabled?: boolean
  class?: string
  ariaLabel?: string
  children?: Child
  [key: string]: unknown
}

export function Button({
  variant = 'secondary',
  size = 'md',
  href,
  type = 'button',
  disabled,
  class: className = '',
  ariaLabel,
  children,
  ...rest
}: ButtonProps): Child {
  const sizeClass = size === 'sm' ? 'btn-sm' : size === 'lg' ? 'btn-lg' : ''
  const classes = `btn btn-${variant} ${sizeClass} ${className}`.trim()

  if (href) {
    return (
      <a href={href} class={classes} aria-label={ariaLabel} {...rest}>
        {children}
      </a>
    )
  }

  return (
    <button type={type} disabled={disabled} class={classes} aria-label={ariaLabel} {...rest}>
      {children}
    </button>
  )
}

export interface BadgeProps {
  variant?: 'default' | 'primary' | 'success' | 'warning' | 'error'
  class?: string
  children?: Child
}

export function Badge({ variant = 'default', class: className = '', children }: BadgeProps): Child {
  const variantClass = variant === 'default' ? '' : `badge-${variant}`
  return <span class={`badge ${variantClass} ${className}`.trim()}>{children}</span>
}

export interface CardProps {
  interactive?: boolean
  class?: string
  children?: Child
}

export function Card({ interactive = false, class: className = '', children }: CardProps): Child {
  return (
    <div class={`card ${interactive ? 'card-interactive' : ''} ${className}`.trim()}>
      {children}
    </div>
  )
}

export interface AlertProps {
  variant?: 'info' | 'success' | 'warning' | 'error'
  title?: string
  class?: string
  children?: Child
}

export function Alert({ variant = 'info', title, class: className = '', children }: AlertProps): Child {
  return (
    <div role="alert" class={`alert alert-${variant} ${className}`.trim()}>
      <Icon name="info" size={18} />
      <div>
        {title && <div style="font-weight: 600; margin-bottom: 0.25rem;">{title}</div>}
        <div>{children}</div>
      </div>
    </div>
  )
}

export interface FormFieldProps {
  label: string
  forId?: string
  required?: boolean
  hint?: string
  error?: string
  class?: string
  children?: Child
}

export function FormField({
  label,
  forId,
  required,
  hint,
  error,
  class: className = '',
  children
}: FormFieldProps): Child {
  return (
    <div class={`field ${className}`.trim()}>
      <label class="field-label" for={forId}>
        {label}
        {required && <span class="field-required" aria-hidden="true">*</span>}
      </label>
      {children}
      {error && <span class="field-error" role="alert">{error}</span>}
      {!error && hint && <span class="field-hint">{hint}</span>}
    </div>
  )
}

export interface InputProps {
  id?: string
  name?: string
  type?: string
  value?: string | number
  placeholder?: string
  required?: boolean
  disabled?: boolean
  autocomplete?: string
  class?: string
  [key: string]: unknown
}

export function Input({ class: className = '', type = 'text', ...rest }: InputProps): Child {
  return <input type={type} class={`input ${className}`.trim()} {...rest} />
}

export interface TextareaProps {
  id?: string
  name?: string
  value?: string
  placeholder?: string
  rows?: number
  required?: boolean
  disabled?: boolean
  class?: string
  [key: string]: unknown
}

export function Textarea({ class: className = '', rows = 4, value, ...rest }: TextareaProps): Child {
  return (
    <textarea rows={rows} class={`textarea ${className}`.trim()} {...rest}>
      {value ?? ''}
    </textarea>
  )
}

export interface SelectOption {
  label: string
  value: string
  disabled?: boolean
}

export interface SelectProps {
  id?: string
  name?: string
  value?: string
  options: SelectOption[]
  required?: boolean
  disabled?: boolean
  class?: string
  [key: string]: unknown
}

export function Select({ options, value, class: className = '', ...rest }: SelectProps): Child {
  return (
    <select class={`select ${className}`.trim()} {...rest}>
      {options.map((opt) => (
        <option value={opt.value} selected={opt.value === value} disabled={opt.disabled}>
          {opt.label}
        </option>
      ))}
    </select>
  )
}

export interface EmptyProps {
  icon?: string
  title: string
  description?: string
  class?: string
  children?: Child
}

export function Empty({ icon = 'folder', title, description, class: className = '', children }: EmptyProps): Child {
  return (
    <div class={`empty ${className}`.trim()}>
      <Icon name={icon} size={28} />
      <h3 class="empty-title">{title}</h3>
      {description && <p class="empty-description">{description}</p>}
      {children}
    </div>
  )
}

export interface PaginationProps {
  page: number
  totalPages: number
  baseUrl: string
  queryParam?: string
}

export function Pagination({
  page,
  totalPages,
  baseUrl,
  queryParam = 'page'
}: PaginationProps): Child | null {
  if (totalPages <= 1) return null

  const buildHref = (p: number) => {
    const sep = baseUrl.includes('?') ? '&' : '?'
    return `${baseUrl}${sep}${queryParam}=${p}`
  }

  return (
    <nav class="pagination" aria-label="Pagination">
      {page > 1 ? (
        <Button href={buildHref(page - 1)} variant="outline" size="sm" ariaLabel="Previous page">
          <Icon name="chevron-left" size={16} />
          <span>Previous</span>
        </Button>
      ) : (
        <Button variant="outline" size="sm" disabled ariaLabel="Previous page">
          <Icon name="chevron-left" size={16} />
          <span>Previous</span>
        </Button>
      )}
      <span style="font-size: 0.875rem; color: var(--text-muted);">
        Page {page} of {totalPages}
      </span>
      {page < totalPages ? (
        <Button href={buildHref(page + 1)} variant="outline" size="sm" ariaLabel="Next page">
          <span>Next</span>
          <Icon name="chevron-right" size={16} />
        </Button>
      ) : (
        <Button variant="outline" size="sm" disabled ariaLabel="Next page">
          <span>Next</span>
          <Icon name="chevron-right" size={16} />
        </Button>
      )}
    </nav>
  )
}
