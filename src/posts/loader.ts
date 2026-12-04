import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import type { JSONContent } from '@tiptap/core'
import {
  measureLeadImage,
  measurePostImages
} from './imageDimensions'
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

const readPostMetas = async (
  options: LoaderOptions
): Promise<PostMeta[]> => {
  const { includeDrafts, postsDir } =
    resolveOptions(options)
  const slugs = (
    await readdir(/* turbopackIgnore: true */ postsDir)
  )
    .filter((file) => file.endsWith(POST_EXTENSION))
    .map((file) => file.slice(0, -POST_EXTENSION.length))
  const metas = await Promise.all(
    slugs.map(async (slug) => {
      if (!isValidSlug(slug)) {
        throw new Error(
          `Post "${slug}": file name is not a valid slug`
        )
      }
      return (await readPostFile(postsDir, slug)).meta
    })
  )
  return metas
    .filter((meta) => includeDrafts || !meta.draft)
    .sort(newestFirst)
}

export const getPosts = async (
  options: LoaderOptions = {}
): Promise<PostMeta[]> => {
  const { publicDir } = resolveOptions(options)
  return Promise.all(
    (await readPostMetas(options)).map((meta) =>
      measureLeadImage(meta, publicDir)
    )
  )
}

export const getPostSlugs = async (
  options: LoaderOptions = {}
) => (await readPostMetas(options)).map((meta) => meta.slug)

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
  let parsed: JSONContent
  try {
    parsed = parseMarkdown(file.markdown)
  } catch (error) {
    throw new Error(
      `Post "${slug}": ${(error as Error).message}`,
      { cause: error }
    )
  }
  const { meta, doc } = await measurePostImages(
    file.meta,
    parsed,
    publicDir
  )
  return { meta, markdown: file.markdown, doc }
}
