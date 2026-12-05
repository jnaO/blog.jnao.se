import { randomUUID } from 'node:crypto'
import {
  access,
  rename,
  unlink,
  writeFile
} from 'node:fs/promises'
import path from 'node:path'
import { measurePostImages } from '@/posts/imageDimensions'
import { parseMarkdown } from '@/posts/markdown'
import {
  DEFAULT_LANG,
  isValidSlug,
  type PostMeta,
  parsePostFile,
  serializePostFile
} from '@/posts/postFile'

export type WriteOptions = {
  postsDir?: string
  publicDir?: string
}

export const resolveDirs = (options: WriteOptions) => ({
  postsDir:
    options.postsDir ??
    path.join(process.cwd(), 'content', 'posts'),
  publicDir:
    options.publicDir ?? path.join(process.cwd(), 'public')
})

// Callers pass only slugs that pass isValidSlug.
export const postPath = (postsDir: string, slug: string) =>
  path.join(postsDir, `${slug}.md`)

export const postExists = async (
  postsDir: string,
  slug: string
) => {
  if (!isValidSlug(slug)) return false
  try {
    await access(postPath(postsDir, slug))
    return true
  } catch {
    return false
  }
}

export const MAX_SLUG_LENGTH = 80

// Letters that NFKD does not decompose into a base letter and a mark.
const TRANSLITERATIONS: Record<string, string> = {
  ß: 'ss',
  ẞ: 'SS',
  æ: 'ae',
  Æ: 'AE',
  ø: 'o',
  Ø: 'O',
  ł: 'l',
  Ł: 'L',
  đ: 'd',
  Đ: 'D',
  þ: 'th',
  Þ: 'TH'
}
const TRANSLITERATED = new RegExp(
  `[${Object.keys(TRANSLITERATIONS).join('')}]`,
  'g'
)

// At most MAX_SLUG_LENGTH characters, cut at the last hyphen within it when there is one; '' when nothing is left.
export const slugify = (text: string) => {
  const slug = text
    .replace(
      TRANSLITERATED,
      (letter) => TRANSLITERATIONS[letter]
    )
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  if (slug.length <= MAX_SLUG_LENGTH) return slug
  const cut = slug.slice(0, MAX_SLUG_LENGTH + 1)
  const hyphen = cut.lastIndexOf('-')
  return hyphen > 0
    ? cut.slice(0, hyphen)
    : slug.slice(0, MAX_SLUG_LENGTH)
}

export const slugFromTitle = (
  title: string
): string | undefined => {
  const slug = slugify(title)
  return isValidSlug(slug) ? slug : undefined
}

const pad = (value: number) =>
  String(value).padStart(2, '0')

export const localDate = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

const errorCode = (error: unknown) =>
  (error as { code?: unknown }).code

export type CreateResult =
  | { ok: true; slug: string }
  | { ok: false; error: 'invalid-title' }
  | { ok: false; error: 'exists'; slug: string }

export const createPost = async (
  title: string,
  options: WriteOptions & { today?: string } = {}
): Promise<CreateResult> => {
  const { postsDir } = resolveDirs(options)
  const slug = slugFromTitle(title)
  if (!slug) return { ok: false, error: 'invalid-title' }
  const meta: PostMeta = {
    slug,
    title: title.trim(),
    date: options.today ?? localDate(new Date()),
    lang: DEFAULT_LANG,
    draft: true
  }
  try {
    await writeFile(
      postPath(postsDir, slug),
      serializePostFile(meta, ''),
      { flag: 'wx' }
    )
  } catch (error) {
    if (errorCode(error) === 'EEXIST') {
      return { ok: false, error: 'exists', slug }
    }
    throw error
  }
  return { ok: true, slug }
}

export type SaveResult =
  | { ok: true }
  | { ok: false; error: 'not-found' }
  | { ok: false; error: 'invalid'; message: string }

const isRecord = (
  value: unknown
): value is Record<string, unknown> =>
  typeof value === 'object' &&
  value !== null &&
  !Array.isArray(value)

class InvalidPost extends Error {}

// Runs the checks next build runs on a post file; throws InvalidPost with the build's message.
const validatePost = async (
  slug: string,
  input: unknown,
  publicDir: string
) => {
  const fail = (message: string): never => {
    throw new InvalidPost(`Post "${slug}": ${message}`)
  }
  if (!isRecord(input) || !isRecord(input.meta)) {
    fail('meta must be an object')
  }
  const { meta, markdown } = input as {
    meta: Record<string, unknown>
    markdown: unknown
  }
  if (typeof markdown !== 'string') {
    fail('markdown must be a string')
  }
  // serializePostFile writes draft only when truthy; parsePostFile never sees a non-boolean draft.
  if (
    meta.draft !== undefined &&
    typeof meta.draft !== 'boolean'
  ) {
    fail('draft must be true or false')
  }
  const source = serializePostFile(
    { ...meta, slug } as PostMeta,
    markdown as string
  )
  try {
    const parsed = parsePostFile(source, slug)
    let doc: ReturnType<typeof parseMarkdown>
    try {
      doc = parseMarkdown(parsed.markdown)
    } catch (error) {
      return fail((error as Error).message)
    }
    await measurePostImages(parsed.meta, doc, publicDir)
    return parsed
  } catch (error) {
    if (error instanceof InvalidPost) throw error
    throw new InvalidPost((error as Error).message)
  }
}

export const savePost = async (
  slug: string,
  input: unknown,
  options: WriteOptions = {}
): Promise<SaveResult> => {
  const { postsDir, publicDir } = resolveDirs(options)
  if (!(await postExists(postsDir, slug))) {
    return { ok: false, error: 'not-found' }
  }
  let parsed: Awaited<ReturnType<typeof validatePost>>
  try {
    parsed = await validatePost(slug, input, publicDir)
  } catch (error) {
    if (error instanceof InvalidPost) {
      return {
        ok: false,
        error: 'invalid',
        message: error.message
      }
    }
    throw error
  }
  const target = postPath(postsDir, slug)
  // The loader reads only *.md files.
  const temporary = path.join(
    postsDir,
    `.${slug}.${randomUUID()}.tmp`
  )
  await writeFile(
    temporary,
    serializePostFile(parsed.meta, parsed.markdown),
    { flag: 'wx' }
  )
  try {
    await rename(temporary, target)
  } catch (error) {
    await unlink(temporary).catch(() => undefined)
    throw error
  }
  return { ok: true }
}
