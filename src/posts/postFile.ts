import { parse, stringify } from 'yaml'

// This module has no fs or Tiptap imports.

export type PostImage = {
  src: string
  alt: string
  caption?: string
  // Set by the loader from the file; never read from or written to frontmatter.
  width?: number
  height?: number
}

export type PostMeta = {
  slug: string
  title: string
  standfirst?: string
  date: string
  lang: string
  draft: boolean
  image?: PostImage
}

export const DEFAULT_LANG = 'en'

export const SLUG_SOURCE = '[a-z0-9]+(?:-[a-z0-9]+)*'
const SLUG_PATTERN = new RegExp(`^${SLUG_SOURCE}$`)
const RESERVED_SLUGS = new Set(['admin'])

export const isValidSlug = (slug: string) =>
  SLUG_PATTERN.test(slug) && !RESERVED_SLUGS.has(slug)

const FRONTMATTER_PATTERN =
  /^---[ \t]*\n([\s\S]*?)\n---[ \t]*(?:\n|$)/
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/

const isCalendarDate = (value: string) => {
  const match = DATE_PATTERN.exec(value)
  if (!match) return false
  const [year, month, day] = match.slice(1).map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  )
}

const isLanguageTag = (value: string) => {
  try {
    Intl.getCanonicalLocales(value)
    return true
  } catch {
    return false
  }
}

const isNonEmptyString = (
  value: unknown
): value is string =>
  typeof value === 'string' && value.trim() !== ''

const parseImage = (
  value: unknown,
  fail: (field: string, problem: string) => never
): PostImage | undefined => {
  if (value === undefined || value === null)
    return undefined
  if (typeof value !== 'object' || Array.isArray(value)) {
    fail('image', 'must be a mapping with src and alt')
  }
  const { src, alt, caption } = value as Record<
    string,
    unknown
  >
  if (!isNonEmptyString(src))
    fail('image.src', 'is required')
  if (typeof alt !== 'string')
    fail('image.alt', 'is required')
  if (
    caption !== undefined &&
    typeof caption !== 'string'
  ) {
    fail('image.caption', 'must be a string')
  }
  return caption === undefined
    ? { src, alt }
    : { src, alt, caption }
}

export const parsePostFile = (
  source: string,
  slug: string
): { meta: PostMeta; markdown: string } => {
  const fail = (field: string, problem: string): never => {
    throw new Error(`Post "${slug}": ${field} ${problem}`)
  }
  const normalised = source
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
  const match = FRONTMATTER_PATTERN.exec(normalised)
  if (!match) fail('frontmatter', 'is missing')
  const [block, yamlSource] = match as RegExpExecArray
  let data: unknown
  try {
    data = parse(yamlSource) ?? {}
  } catch (error) {
    fail(
      'frontmatter',
      `is not valid YAML: ${(error as Error).message}`
    )
  }
  if (typeof data !== 'object' || Array.isArray(data)) {
    fail('frontmatter', 'must be a mapping')
  }
  const fields = data as Record<string, unknown>

  const { title, standfirst, date, lang, draft } = fields
  if (!isNonEmptyString(title)) fail('title', 'is required')
  if (typeof date !== 'string' || !isCalendarDate(date)) {
    fail('date', 'must be a YYYY-MM-DD date')
  }
  if (
    standfirst !== undefined &&
    typeof standfirst !== 'string'
  ) {
    fail('standfirst', 'must be a string')
  }
  if (
    lang !== undefined &&
    (typeof lang !== 'string' || !isLanguageTag(lang))
  ) {
    fail('lang', 'must be a BCP 47 language tag')
  }
  if (draft !== undefined && typeof draft !== 'boolean') {
    fail('draft', 'must be true or false')
  }
  const image = parseImage(fields.image, fail)

  const meta: PostMeta = {
    slug,
    title: title as string,
    ...(standfirst === undefined
      ? {}
      : { standfirst: standfirst as string }),
    date: date as string,
    lang: (lang as string | undefined) ?? DEFAULT_LANG,
    draft: (draft as boolean | undefined) ?? false,
    ...(image ? { image } : {})
  }
  const markdown = normalised
    .slice(block.length)
    .replace(/^\n+/, '')
    .replace(/\n+$/, '')
  return { meta, markdown }
}

export const serializePostFile = (
  meta: PostMeta,
  markdown: string
) => {
  const frontmatter: Record<string, unknown> = {
    title: meta.title
  }
  if (meta.standfirst !== undefined) {
    frontmatter.standfirst = meta.standfirst
  }
  frontmatter.date = meta.date
  if (meta.lang !== DEFAULT_LANG)
    frontmatter.lang = meta.lang
  if (meta.draft) frontmatter.draft = true
  if (meta.image) {
    const { src, alt, caption } = meta.image
    frontmatter.image =
      caption === undefined
        ? { src, alt }
        : { src, alt, caption }
  }
  const yamlSource = stringify(frontmatter, {
    lineWidth: 0
  })
  return `---\n${yamlSource}---\n\n${markdown}\n`
}
