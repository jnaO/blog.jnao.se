import { stat } from 'node:fs/promises'
import {
  runChecked,
  runCommand,
  stderrTail
} from './run.ts'

export type Probe = {
  width: number
  height: number
  duration: number
  videoBitrate?: number
  hasAudio: boolean
  hdr: boolean
}

export type Size = { width: number; height: number }

export type EncodeResult = Size & { duration: number }

export type EncodeOptions = {
  onProgress?: (fraction: number) => void
}

export class HdrVideoError extends Error {
  constructor() {
    super(
      'HDR video is not supported. Export or record the clip in SDR (standard dynamic range) and run again.'
    )
    this.name = 'HdrVideoError'
  }
}

const HDR_TRANSFERS = ['smpte2084', 'arib-std-b67']
const MAX_SHORT_EDGE = 1080
const MAX_LONG_EDGE = 1920
const HIGH_RATE = 5_000_000
const LOW_RATE = 3_000_000
const HIGH_RATE_ABOVE_SHORT_EDGE = 720

type RawStream = {
  disposition?: { attached_pic?: number }
  codec_type?: string
  width?: number
  height?: number
  bit_rate?: string
  duration?: string
  color_transfer?: string
  tags?: { rotate?: string }
  side_data_list?: { rotation?: number }[]
}

type RawProbe = {
  streams?: RawStream[]
  format?: { duration?: string }
}

const rotationOf = (video: RawStream) => {
  const fromMatrix = video.side_data_list?.find(
    (data) => typeof data.rotation === 'number'
  )?.rotation
  const degrees =
    fromMatrix ?? Number(video.tags?.rotate ?? 0)
  return Math.abs(Math.round(degrees)) % 180 === 90
}

const positive = (value: string | undefined) => {
  const number = Number(value)
  return Number.isFinite(number) && number > 0
    ? number
    : undefined
}

// Parses `ffprobe -show_streams -show_format -of json`.
export const parseProbe = (json: unknown): Probe => {
  const { streams = [], format } = json as RawProbe
  const video = streams.find(
    (candidate) =>
      candidate.codec_type === 'video' &&
      candidate.disposition?.attached_pic !== 1
  )
  if (!video?.width || !video.height)
    throw new Error('The file has no video stream')
  const turned = rotationOf(video)
  const videoBitrate = positive(video.bit_rate)
  return {
    width: turned ? video.height : video.width,
    height: turned ? video.width : video.height,
    duration:
      positive(format?.duration) ??
      positive(video.duration) ??
      0,
    ...(videoBitrate === undefined ? {} : { videoBitrate }),
    hasAudio: streams.some(
      (candidate) => candidate.codec_type === 'audio'
    ),
    hdr: HDR_TRANSFERS.includes(video.color_transfer ?? '')
  }
}

const even = (value: number) =>
  Math.max(2, Math.round(value / 2) * 2)

// Short edge at most 1080 and long edge at most 1920, aspect kept, both even.
export const outputSize = ({
  width,
  height
}: Size): Size => {
  const short = Math.min(width, height)
  const long = Math.max(width, height)
  const scale = Math.min(
    1,
    MAX_SHORT_EDGE / short,
    MAX_LONG_EDGE / long
  )
  return {
    width: even(width * scale),
    height: even(height * scale)
  }
}

// 5 Mbit/s above a 720 short edge, 3 Mbit/s otherwise, and never above the source's video bitrate.
export const maxrateBps = (
  size: Size,
  sourceBitrate?: number
) => {
  const rule =
    Math.min(size.width, size.height) >
    HIGH_RATE_ABOVE_SHORT_EDGE
      ? HIGH_RATE
      : LOW_RATE
  return sourceBitrate === undefined
    ? rule
    : Math.min(rule, Math.round(sourceBitrate))
}

export const encodeArgs = (
  input: string,
  output: string,
  probe: Probe
) => {
  const size = outputSize(probe)
  const maxrate = maxrateBps(size, probe.videoBitrate)
  return [
    '-y',
    '-nostdin',
    '-v',
    'error',
    '-i',
    input,
    '-map',
    '0:V:0',
    '-map',
    '0:a:0?',
    '-map_metadata',
    '-1',
    '-map_chapters',
    '-1',
    '-vf',
    `scale=${size.width}:${size.height}`,
    '-c:v',
    'libx264',
    '-preset',
    'slow',
    '-crf',
    '23',
    '-profile:v',
    'high',
    '-pix_fmt',
    'yuv420p',
    '-maxrate',
    String(maxrate),
    '-bufsize',
    String(maxrate * 2),
    '-c:a',
    'aac',
    '-b:a',
    '128k',
    '-ac',
    '2',
    '-movflags',
    '+faststart',
    '-progress',
    'pipe:1',
    '-nostats',
    output
  ]
}

const MICROSECONDS = 1e6
const MS_PER_SECOND = 1000

// m:ss, or h:mm:ss from one hour, rounded to whole milliseconds in the given direction.
export const formatClock = (
  seconds: number,
  round: 'floor' | 'ceil'
) => {
  const micro = Math.round(seconds * MICROSECONDS)
  const ms = Math[round](micro / MS_PER_SECOND)
  const wholeSeconds = Math.floor(ms / MS_PER_SECOND)
  const fraction = String(ms % MS_PER_SECOND)
    .padStart(3, '0')
    .replace(/0+$/, '')
  const hours = Math.floor(wholeSeconds / 3600)
  const minutes = Math.floor((wholeSeconds % 3600) / 60)
  const rest = String(wholeSeconds % 60).padStart(2, '0')
  const tail = `${rest}${fraction ? `.${fraction}` : ''}`
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, '0')}:${tail}`
    : `${minutes}:${tail}`
}

export const assertPosterTime = (
  atSeconds: number,
  duration: number,
  hint = ''
) => {
  if (duration > 0 && atSeconds >= duration)
    throw new Error(
      `The video is ${formatClock(duration, 'floor')} long, so it has no frame at ${formatClock(atSeconds, 'ceil')}.${hint ? ` ${hint}` : ''}`
    )
}

export const posterArgs = (
  input: string,
  output: string,
  atSeconds: number,
  size: Size
) => [
  '-y',
  '-nostdin',
  '-v',
  'error',
  '-ss',
  String(atSeconds),
  '-i',
  input,
  '-map',
  '0:V:0',
  '-map_metadata',
  '-1',
  '-frames:v',
  '1',
  '-vf',
  `scale=${size.width}:${size.height}`,
  '-q:v',
  '2',
  output
]

export const probeVideo = async (input: string) => {
  const { stdout } = await runChecked('ffprobe', [
    '-v',
    'error',
    '-show_streams',
    '-show_format',
    '-of',
    'json',
    input
  ])
  return parseProbe(JSON.parse(stdout))
}

const PROGRESS_LINE = /^out_time_us=(\d+)$/

const progressReader =
  (
    duration: number,
    onProgress?: (fraction: number) => void
  ) =>
  (line: string) => {
    const match = PROGRESS_LINE.exec(line)
    if (!match || !onProgress || duration <= 0) return
    onProgress(
      Math.min(1, Number(match[1]) / 1e6 / duration)
    )
  }

export const encodeVideo = async (
  input: string,
  output: string,
  { onProgress }: EncodeOptions = {}
): Promise<EncodeResult> => {
  const probe = await probeVideo(input)
  if (probe.hdr) throw new HdrVideoError()
  await runChecked(
    'ffmpeg',
    encodeArgs(input, output, probe),
    {
      onStdoutLine: progressReader(
        probe.duration,
        onProgress
      )
    }
  )
  onProgress?.(1)
  return { ...outputSize(probe), duration: probe.duration }
}

export const writePoster = async (
  input: string,
  output: string,
  atSeconds: number,
  size: Size
) => {
  const result = await runCommand(
    'ffmpeg',
    posterArgs(input, output, atSeconds, size)
  )
  const written = await stat(output).catch(() => undefined)
  const at = formatClock(atSeconds, 'floor')
  if (result.code !== 0)
    throw new Error(
      `ffmpeg could not write a poster frame at ${at} from ${input} (exit ${result.code}): ${stderrTail(result.stderr)}`
    )
  if (!written?.size)
    throw new Error(`No frame at ${at} in ${input}`)
}
