import { createWriteStream } from 'node:fs'
import path from 'node:path'
import { Readable, Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import type { ReadableStream as WebReadableStream } from 'node:stream/web'
import { MEDIA_ORIGIN } from '@/constants'
import { slugify } from './postWrites'

export const MAX_VIDEO_BYTES = 4 * 1024 ** 3

// The stem publishVideo names the clip from: the file name's stem through slugify, else "video".
export const videoStem = (fileName: string) =>
  slugify(path.parse(fileName).name) || 'video'

export class VideoTooLargeError extends Error {
  constructor() {
    super('The video is over the size limit')
    this.name = 'VideoTooLargeError'
  }
}

// Streams the body into `file` and returns its size; throws VideoTooLargeError once more than maxBytes arrive.
export const receiveVideo = async (
  body: ReadableStream<Uint8Array> | null,
  file: string,
  maxBytes: number
) => {
  let received = 0
  const counter = new Transform({
    transform(chunk: Buffer, _encoding, done) {
      received += chunk.length
      if (received > maxBytes)
        done(new VideoTooLargeError())
      else done(null, chunk)
    }
  })
  const source = body
    ? Readable.fromWeb(
        body as WebReadableStream<Uint8Array>
      )
    : Readable.from([])
  await pipeline(source, counter, createWriteStream(file))
  return received
}

export type VideoResult = {
  src: string
  poster: string
  width: number
  height: number
}

export type VideoEvent =
  | { step: 'poster' | 'encode' | 'upload' }
  | { progress: number }
  | { video: VideoResult }
  | { error: string }

type Send = (event: VideoEvent) => void

// An onProgress for publishVideo that sends a progress event only when the whole percent changes.
export const percentSender = (send: Send) => {
  let shown = -1
  return (fraction: number) => {
    const percent = Math.floor(fraction * 100)
    if (percent === shown) return
    shown = percent
    send({ progress: percent / 100 })
  }
}

const encoder = new TextEncoder()

// A 200 application/x-ndjson response carrying each event `run` sends as one line. Events sent after the client has gone are dropped; `run` still runs to its end.
export const ndjsonResponse = (
  run: (send: Send) => Promise<void>
) => {
  let open = true
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send: Send = (event) => {
        if (!open) return
        try {
          controller.enqueue(
            encoder.encode(`${JSON.stringify(event)}\n`)
          )
        } catch {
          open = false
        }
      }
      try {
        await run(send)
      } finally {
        if (open) {
          open = false
          controller.close()
        }
      }
    },
    cancel() {
      open = false
    }
  })
  return new Response(stream, {
    status: 200,
    headers: {
      'content-type': 'application/x-ndjson; charset=utf-8',
      'cache-control': 'no-cache, no-transform'
    }
  })
}

const MEDIA_HOST = new URL(MEDIA_ORIGIN).host

export const VIDEO_COPY = {
  hdr: "This clip is HDR video, which can't be published here. Export an SDR (standard dynamic range) copy and insert that.",
  notVideo:
    "This file isn't a video ffmpeg can read. Use an MP4 or MOV file.",
  noFfmpeg:
    "ffmpeg isn't installed. Install it with Homebrew (brew install ffmpeg) and restart next dev.",
  noAws:
    "The AWS CLI isn't installed. Install it with Homebrew (brew install awscli) and restart next dev.",
  upload: `The clip was encoded but couldn't be uploaded to ${MEDIA_HOST}. Check your connection and try again.`,
  nameCheck: `Couldn't reach ${MEDIA_HOST} to check the clip's name. Check your connection and the R2 keys in .env.local, then try again.`,
  encode:
    "ffmpeg couldn't encode this clip. Export it again as an MP4 or MOV file and insert that.",
  posterRead: `Couldn't read the video from ${MEDIA_HOST}. Check your connection and try again.`,
  posterFrame:
    "Couldn't make a poster frame at that time. Check your connection, or pick an earlier poster time."
} as const

const MISSING_VARIABLES = 'Missing environment variable'

const listed = (names: string[]) =>
  names.length > 1
    ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`
    : names[0]

const missingVariablesCopy = (message: string) => {
  const names = message
    .slice(message.indexOf(':') + 1)
    .split(',')
    .map((name) => name.trim())
  return `Add ${listed(names)} to .env.local and restart next dev.`
}

const isPosterFrameError = (message: string) =>
  message.startsWith(
    'ffmpeg could not write a poster frame'
  ) || message.startsWith('No frame at')

// The author-facing copy for an error from publishVideo, replacePoster or readR2Env (src/video), matched by its name, code and message prefixes there.
export const videoErrorCopy = (
  error: unknown,
  context: 'insert' | 'poster'
) => {
  if (!(error instanceof Error)) return String(error)
  const { message, name } = error
  const { code, path: command } =
    error as NodeJS.ErrnoException
  if (name === 'HdrVideoError') return VIDEO_COPY.hdr
  if (code === 'ENOENT' && command === 'aws')
    return VIDEO_COPY.noAws
  if (
    code === 'ENOENT' &&
    (command === 'ffmpeg' || command === 'ffprobe')
  )
    return VIDEO_COPY.noFfmpeg
  if (message.startsWith(MISSING_VARIABLES))
    return missingVariablesCopy(message)
  if (message === 'The file has no video stream')
    return VIDEO_COPY.notVideo
  if (name === 'CommandError') {
    if (message.startsWith('aws s3 cp '))
      return VIDEO_COPY.upload
    if (message.startsWith('aws s3api head-object '))
      return VIDEO_COPY.nameCheck
    if (message.startsWith('ffprobe '))
      return context === 'poster'
        ? VIDEO_COPY.posterRead
        : VIDEO_COPY.notVideo
    if (message.startsWith('ffmpeg '))
      return VIDEO_COPY.encode
  }
  if (isPosterFrameError(message))
    return context === 'poster'
      ? VIDEO_COPY.posterFrame
      : VIDEO_COPY.encode
  return message
}
