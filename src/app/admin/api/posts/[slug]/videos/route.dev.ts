import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { guardAdminRequest } from '@/admin/gate'
import { postExists, resolveDirs } from '@/admin/postWrites'
import { jsonError, postNotFound } from '@/admin/responses'
import {
  MAX_VIDEO_BYTES,
  ndjsonResponse,
  percentSender,
  receiveVideo,
  VideoTooLargeError,
  videoErrorCopy,
  videoStem
} from '@/admin/videos'
import { publishVideo } from '@/video/publishVideo'
import { readR2Env } from '@/video/r2'

// Matches MAX_VIDEO_BYTES in src/admin/videos.ts.
const TOO_LARGE =
  'This clip is over 4 GB. Export a smaller copy.'
const BUSY =
  'Another clip is still being published. Wait for it to finish, then insert this one.'
const SHORT_CLIP_HINT =
  'Insert a clip at least a second long.'

// One publish at a time: pickStem and the upload race on the same name.
let busy = false

export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const denied = guardAdminRequest(request)
  if (denied) return denied
  const { slug } = await params
  if (!(await postExists(resolveDirs({}).postsDir, slug)))
    return postNotFound()
  const length = request.headers.get('content-length')
  if (length === null || !/^\d+$/.test(length)) {
    return jsonError(
      411,
      'Insert the clip from the editor, which sends its size.'
    )
  }
  if (Number(length) > MAX_VIDEO_BYTES) {
    return jsonError(413, TOO_LARGE)
  }
  try {
    readR2Env(process.env)
  } catch (error) {
    return jsonError(503, videoErrorCopy(error, 'insert'))
  }
  if (busy) return jsonError(409, BUSY)
  busy = true

  const name =
    new URL(request.url).searchParams.get('name') ?? ''
  let temp: string | undefined
  const release = async () => {
    if (temp)
      await rm(temp, { recursive: true, force: true })
    busy = false
  }
  try {
    temp = await mkdtemp(
      path.join(tmpdir(), 'video-insert-')
    )
    const input = path.join(temp, 'original')
    await receiveVideo(request.body, input, MAX_VIDEO_BYTES)
    return ndjsonResponse(async (send) => {
      try {
        const video = await publishVideo({
          input,
          slug,
          name: videoStem(name),
          hint: SHORT_CLIP_HINT,
          onStep: (step) => send({ step }),
          onProgress: percentSender(send)
        })
        send({
          video: {
            src: video.src,
            poster: video.poster,
            width: video.width,
            height: video.height
          }
        })
      } catch (error) {
        send({ error: videoErrorCopy(error, 'insert') })
      } finally {
        await release()
      }
    })
  } catch (error) {
    await release()
    if (error instanceof VideoTooLargeError)
      return jsonError(413, TOO_LARGE)
    return jsonError(
      400,
      "The clip didn't arrive in full. Insert it again."
    )
  }
}
