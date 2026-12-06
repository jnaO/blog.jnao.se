import type { JSONContent } from '@tiptap/core'
import type { Fetcher } from '@/admin/newPost'
import type {
  VideoEvent,
  VideoResult
} from '@/admin/videos'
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
          ...(image.caption?.trim()
            ? { caption: image.caption }
            : {})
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

// An upload's result: the uploaded item, or the error copy.
export type Uploaded<T> =
  | ({ ok: true } & T)
  | { ok: false; error: string }

export type UploadResult = Uploaded<{
  src: string
  width: number
  height: number
}>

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

export const VIDEO_OFFLINE =
  "Couldn't insert the clip. Check that next dev is running, then try again."

export type VideoProgress = Exclude<
  VideoEvent,
  { video: unknown } | { error: unknown }
>

// Calls onLine for each complete line of the body, and for a last line without a newline.
const readLines = async (
  body: ReadableStream<Uint8Array>,
  onLine: (line: string) => void
) => {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let pending = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    pending += decoder.decode(value, { stream: true })
    const lines = pending.split('\n')
    pending = lines.pop() ?? ''
    for (const line of lines) if (line.trim()) onLine(line)
  }
  pending += decoder.decode()
  if (pending.trim()) onLine(pending)
}

// Sends the file as the body of POST /admin/api/posts/<slug>/videos and reads its NDJSON events, reporting steps and progress to onEvent.
export const uploadVideo = async (
  slug: string,
  file: File,
  onEvent: (event: VideoProgress) => void,
  fetcher: Fetcher = fetch
): Promise<Uploaded<VideoResult>> => {
  try {
    const response = await fetcher(
      `/admin/api/posts/${slug}/videos?name=${encodeURIComponent(file.name)}`,
      { method: 'POST', body: file }
    )
    const type = response.headers.get('content-type') ?? ''
    if (
      response.status !== 200 ||
      !type.startsWith('application/x-ndjson') ||
      !response.body
    ) {
      const error = await errorFrom(response)
      return { ok: false, error: error ?? VIDEO_OFFLINE }
    }
    let result: Uploaded<VideoResult> | undefined
    await readLines(response.body, (line) => {
      const event = JSON.parse(line) as VideoEvent
      if ('video' in event)
        result = { ok: true, ...event.video }
      else if ('error' in event)
        result = { ok: false, error: event.error }
      else onEvent(event)
    })
    if (result) return result
  } catch {
    // Network failure, or a line that is not JSON.
  }
  return { ok: false, error: VIDEO_OFFLINE }
}

export const POSTER_OFFLINE =
  "Couldn't set the poster. Check that next dev is running, then try again."

// Asks POST /admin/api/posts/<slug>/videos/poster for a new poster frame of the published video at `at` seconds.
export const requestPoster = async (
  slug: string,
  src: string,
  at: number,
  fetcher: Fetcher = fetch
): Promise<Uploaded<{ poster: string }>> => {
  try {
    const response = await fetcher(
      `/admin/api/posts/${slug}/videos/poster`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ src, at })
      }
    )
    if (response.status === 200) {
      const { poster } = (await response.json()) as Record<
        string,
        unknown
      >
      if (typeof poster === 'string')
        return { ok: true, poster }
    } else {
      const error = await errorFrom(response)
      if (error) return { ok: false, error }
    }
  } catch {
    // Network failure or a body that is not JSON.
  }
  return { ok: false, error: POSTER_OFFLINE }
}
