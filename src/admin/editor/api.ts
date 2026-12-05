import type { JSONContent } from '@tiptap/core'
import type { Fetcher } from '@/admin/newPost'
import type { PostMeta } from '@/posts/postFile'
import { toMarkdown } from './toMarkdown'

export const SAVE_OFFLINE =
  "Couldn't save the post. Check that next dev is running, then try again."

// The frontmatter fields PUT /admin/api/posts/<slug> takes.
export type SaveMeta = Omit<PostMeta, 'slug'>

export type SaveResult =
  | { ok: true }
  | { ok: false; error: string }

export const saveMeta = ({
  slug: _slug,
  standfirst,
  image,
  ...rest
}: PostMeta): SaveMeta => ({
  ...rest,
  ...(standfirst?.trim() ? { standfirst } : {}),
  ...(image
    ? {
        image: {
          src: image.src,
          alt: image.alt,
          ...(image.caption === undefined
            ? {}
            : { caption: image.caption })
        }
      }
    : {})
})

export type SavePost = { meta: SaveMeta; markdown: string }

// The writer throws for a body Markdown cannot hold, such as a figure with no src.
export const buildSave = (
  meta: PostMeta,
  doc: JSONContent
):
  | { ok: true; post: SavePost }
  | { ok: false; error: string } => {
  try {
    return {
      ok: true,
      post: {
        meta: saveMeta(meta),
        markdown: toMarkdown(doc)
      }
    }
  } catch (error) {
    return { ok: false, error: (error as Error).message }
  }
}

const errorFrom = async (response: Response) => {
  try {
    const body = (await response.json()) as {
      error?: unknown
    }
    if (typeof body.error === 'string') return body.error
  } catch {
    // A body that is not JSON.
  }
  return undefined
}

export const submitPost = async (
  slug: string,
  post: SavePost,
  fetcher: Fetcher = fetch
): Promise<SaveResult> => {
  try {
    const response = await fetcher(
      `/admin/api/posts/${slug}`,
      {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(post)
      }
    )
    if (response.status === 204) return { ok: true }
    const error = await errorFrom(response)
    if (error) return { ok: false, error }
  } catch {
    // Network failure.
  }
  return { ok: false, error: SAVE_OFFLINE }
}

export const UPLOAD_OFFLINE =
  "Couldn't upload the image. Check that next dev is running, then try again."

export type UploadResult =
  | { ok: true; src: string; width: number; height: number }
  | { ok: false; error: string }

export const uploadImage = async (
  slug: string,
  file: File,
  fetcher: Fetcher = fetch
): Promise<UploadResult> => {
  const body = new FormData()
  body.append('file', file)
  try {
    const response = await fetcher(
      `/admin/api/posts/${slug}/images`,
      { method: 'POST', body }
    )
    if (response.status === 201) {
      const { src, width, height } =
        (await response.json()) as Record<string, unknown>
      if (
        typeof src === 'string' &&
        typeof width === 'number' &&
        typeof height === 'number'
      ) {
        return { ok: true, src, width, height }
      }
    } else {
      const error = await errorFrom(response)
      if (error) return { ok: false, error }
    }
  } catch {
    // Network failure or a body that is not JSON.
  }
  return { ok: false, error: UPLOAD_OFFLINE }
}
