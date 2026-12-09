import { HTTPException } from 'hono/http-exception'
import { blogCategories, blogTags, projectTypes } from '../db/schema'

export type TaxonomyKind = 'categories' | 'tags' | 'work-types'

export function getTaxonomyTable(kind: string) {
  if (kind === 'categories') return blogCategories
  if (kind === 'tags') return blogTags
  if (kind === 'work-types') return projectTypes
  throw new HTTPException(404, { message: 'Taxonomy not found.' })
}
