import { guardAdminRequest } from '@/admin/gate'
import { postExists, resolveDirs } from '@/admin/postWrites'
import {
  jsonError,
  postNotFound,
  readJsonBody
} from '@/admin/responses'
import { videoErrorCopy } from '@/admin/videos'
import { MEDIA_ORIGIN } from '@/constants'
import { videoId } from '@/posts/nodes/video'
import { VIDEO_ID_PREFIX } from '@/posts/videoPlayback'
import { replacePoster } from '@/video/publishVideo'

const BAD_SRC = `Pick a video published to ${new URL(MEDIA_ORIGIN).host}.`
const BAD_TIME = 'Type a poster time like 0:12.'

// The file stem of a src videoId accepts; undefined for any other value.
const stemOf = (src: unknown) => {
  if (typeof src !== 'string') return undefined
  try {
    return videoId(src).slice(VIDEO_ID_PREFIX.length)
  } catch {
    return undefined
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const denied = guardAdminRequest(request)
  if (denied) return denied
  const { slug } = await params
  if (!(await postExists(resolveDirs({}).postsDir, slug)))
    return postNotFound()
  const read = await readJsonBody(request)
  if (!read.ok) return read.response
  const { src, at } = (read.body ?? {}) as Record<
    string,
    unknown
  >
  const stem = stemOf(src)
  if (stem === undefined) return jsonError(400, BAD_SRC)
  if (
    typeof at !== 'number' ||
    !Number.isFinite(at) ||
    at < 0
  )
    return jsonError(400, BAD_TIME)
  try {
    const poster = await replacePoster({
      input: src as string,
      slug,
      stem,
      atSeconds: at,
      hint: 'Pick an earlier poster time.'
    })
    return Response.json({ poster })
  } catch (error) {
    return jsonError(502, videoErrorCopy(error, 'poster'))
  }
}
