import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import type { JSONContent } from '@tiptap/core'
import { excerpt } from './excerpt'
import { measurePostImages } from './imageDimensions'
import { parseMarkdown } from './markdown'
import {
  isValidSlug,
  type PostMeta,
  parsePostFile
} from './postFile'

export type LoaderOptions = {
  includeDrafts?: boolean
  postsDir?: string
  publicDir?: string
}

export type Post = {
  meta: PostMeta
  markdown: string
  doc: JSONContent
}

export type PostSummary = {
  meta: PostMeta
  // The standfirst, else the first paragraph's excerpt.
  summary?: string
}

const resolveOptions = (options: LoaderOptions) => ({
  includeDrafts:
    options.includeDrafts ??
    process.env.NODE_ENV === 'development',
  postsDir:
    options.postsDir ??
    path.join(process.cwd(), 'content', 'posts'),
  publicDir:
    options.publicDir ?? path.join(process.cwd(), 'public')
})

const POST_EXTENSION = '.md'

const readPostFile = async (
  postsDir: string,
  slug: string
) =>
  parsePostFile(
    await readFile(
      /* turbopackIgnore: true */ path.join(
        postsDir,
        `${slug}${POST_EXTENSION}`
      ),
      'utf8'
    ),
    slug
  )

export const newestFirst = (a: PostMeta, b: PostMeta) =>
  b.date.localeCompare(a.date) ||
  a.slug.localeCompare(b.slug)

const readPosts = async (options: LoaderOptions) => {
  const { includeDrafts, postsDir } =
    resolveOptions(options)
  const slugs = (
    await readdir(/* turbopackIgnore: true */ postsDir)
  )
    .filter((file) => file.endsWith(POST_EXTENSION))
    .map((file) => file.slice(0, -POST_EXTENSION.length))
  const files = await Promise.all(
    slugs.map(async (slug) => {
      if (!isValidSlug(slug)) {
        throw new Error(
          `Post "${slug}": file name is not a valid slug`
        )
      }
      return readPostFile(postsDir, slug)
    })
  )
  return files
    .filter(({ meta }) => includeDrafts || !meta.draft)
    .sort((a, b) => newestFirst(a.meta, b.meta))
}

const parseBody = (slug: string, markdown: string) => {
  try {
    return parseMarkdown(markdown)
  } catch (error) {
    throw new Error(
      `Post "${slug}": ${(error as Error).message}`,
      { cause: error }
    )
  }
}

export const getPosts = async (
  options: LoaderOptions = {}
): Promise<PostMeta[]> =>
  (await readPosts(options)).map(({ meta }) => meta)

export const getPostSummaries = async (
  options: LoaderOptions = {}
): Promise<PostSummary[]> =>
  (await readPosts(options)).map(({ meta, markdown }) => ({
    meta,
    summary:
      meta.standfirst?.trim() ||
      excerpt(parseBody(meta.slug, markdown))
  }))

export const getPostSlugs = async (
  options: LoaderOptions = {}
) => (await getPosts(options)).map((meta) => meta.slug)

const isMissingFile = (error: unknown) =>
  (error as { code?: unknown }).code === 'ENOENT'

export const getPost = async (
  slug: string,
  options: LoaderOptions = {}
): Promise<Post | undefined> => {
  const { includeDrafts, postsDir, publicDir } =
    resolveOptions(options)
  if (!isValidSlug(slug)) return undefined
  let file: Awaited<ReturnType<typeof readPostFile>>
  try {
    file = await readPostFile(postsDir, slug)
  } catch (error) {
    if (isMissingFile(error)) return undefined
    throw error
  }
  if (file.meta.draft && !includeDrafts) return undefined
  const { meta, doc } = await measurePostImages(
    file.meta,
    parseBody(slug, file.markdown),
    publicDir
  )
  return { meta, markdown: file.markdown, doc }
}
