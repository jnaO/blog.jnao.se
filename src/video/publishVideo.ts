import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import {
  mkdir,
  mkdtemp,
  readFile,
  rename,
  rm,
  writeFile
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import {
  assertPosterTime,
  type EncodeOptions,
  type EncodeResult,
  encodeVideo,
  HdrVideoError,
  outputSize,
  type Probe,
  probeVideo,
  type Size,
  writePoster
} from './encode.ts'
import {
  objectExists,
  objectKey,
  objectUrl,
  type R2Config,
  readR2Env,
  uploadVideo
} from './r2.ts'
import type { Env } from './run.ts'

export type PublishStep = 'poster' | 'encode' | 'upload'

export type PublishOptions = {
  input: string
  slug: string
  name: string
  posterAt?: number
  onProgress?: EncodeOptions['onProgress']
  onStep?: (step: PublishStep) => void
  env?: Env
}

export type PublishResult = Size & {
  src: string
  poster: string
  duration: number
}

export type PublishDeps = {
  publicDir: string
  objectExists: (
    r2: R2Config,
    key: string
  ) => Promise<boolean>
  probeVideo: (input: string) => Promise<Probe>
  encodeVideo: (
    input: string,
    output: string,
    options?: EncodeOptions
  ) => Promise<EncodeResult>
  uploadVideo: (
    r2: R2Config,
    file: string,
    key: string
  ) => Promise<void>
  writePoster: typeof writePoster
  writeFile: typeof writeFile
}

const defaultDeps = (): PublishDeps => ({
  publicDir: path.join(process.cwd(), 'public'),
  objectExists,
  probeVideo,
  encodeVideo,
  uploadVideo,
  writePoster,
  writeFile
})

const MAX_STEM_ATTEMPTS = 1000
const DEFAULT_POSTER_AT = 1
const CLOCK = /^(?:(?:(\d+):)?(\d+):)?(\d+(?:\.\d+)?)$/

// Reads "7", "1:42" and "1:02:03", with optional fractional seconds, as seconds.
export const parseClock = (text: string) => {
  const match = CLOCK.exec(text)
  if (!match)
    throw new Error(`"${text}" is not a time like 1:42`)
  const [, hours, minutes, seconds] = match
  const clock = hours !== undefined || minutes !== undefined
  if (
    (clock && Number(seconds) >= 60) ||
    (hours !== undefined && Number(minutes) >= 60)
  )
    throw new Error(`"${text}" is not a time like 1:42`)
  return (
    Number(hours ?? 0) * 3600 +
    Number(minutes ?? 0) * 60 +
    Number(seconds)
  )
}

export const pickStem = async (
  name: string,
  taken: (stem: string) => Promise<boolean>
) => {
  for (
    let attempt = 1;
    attempt <= MAX_STEM_ATTEMPTS;
    attempt++
  ) {
    const stem = attempt === 1 ? name : `${name}-${attempt}`
    if (!(await taken(stem))) return stem
  }
  throw new Error(`No free name for "${name}"`)
}

const shellQuote = (text: string) =>
  /^[\w@%+=:,./-]+$/.test(text)
    ? text
    : `'${text.replaceAll("'", "'\\''")}'`

const posterPath = (
  publicDir: string,
  slug: string,
  stem: string
) => path.join(publicDir, 'images', slug, `${stem}.jpg`)

const posterUrl = (slug: string, stem: string) =>
  `/images/${slug}/${stem}.jpg`

export const publishVideo = async (
  options: PublishOptions,
  overrides: Partial<PublishDeps> = {}
): Promise<PublishResult> => {
  const deps = { ...defaultDeps(), ...overrides }
  const { input, slug, name } = options
  const r2 = readR2Env(options.env ?? process.env)
  const stem = await pickStem(
    name,
    async (candidate) =>
      existsSync(
        posterPath(deps.publicDir, slug, candidate)
      ) ||
      (await deps.objectExists(
        r2,
        objectKey(slug, candidate)
      ))
  )
  const probe = await deps.probeVideo(input)
  if (probe.hdr) throw new HdrVideoError()
  const posterAt = options.posterAt ?? DEFAULT_POSTER_AT
  assertPosterTime(
    posterAt,
    probe.duration,
    'Pick an earlier time with --poster m:ss.'
  )
  const temp = await mkdtemp(path.join(tmpdir(), 'video-'))
  const destination = posterPath(deps.publicDir, slug, stem)
  try {
    options.onStep?.('poster')
    const frame = path.join(temp, `${stem}.jpg`)
    await deps.writePoster(
      input,
      frame,
      posterAt,
      outputSize(probe)
    )
    options.onStep?.('encode')
    const encoded = path.join(temp, `${stem}.mp4`)
    const size = await deps.encodeVideo(input, encoded, {
      onProgress: options.onProgress
    })
    if (existsSync(destination))
      throw new Error(
        `${posterUrl(slug, stem)} appeared during the encode; run again`
      )
    options.onStep?.('upload')
    await deps.uploadVideo(
      r2,
      encoded,
      objectKey(slug, stem)
    )
    const uploaded = `The video is uploaded to ${objectUrl(slug, stem)}, but`
    let writing = false
    try {
      await mkdir(path.dirname(destination), {
        recursive: true
      })
      const bytes = await readFile(frame)
      writing = true
      await deps.writeFile(destination, bytes, {
        flag: 'wx'
      })
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code
      if (code === 'EEXIST')
        throw new Error(
          `${uploaded} ${posterUrl(slug, stem)} was created meanwhile, so its poster was not saved. Run pnpm video again to publish under the next free name.`,
          { cause: error }
        )
      if (writing)
        await rm(destination, { force: true }).catch(
          () => undefined
        )
      const reason =
        error instanceof Error
          ? error.message
          : String(error)
      throw new Error(
        `${uploaded} its poster could not be saved (${reason}). Run \`pnpm video poster ${shellQuote(input)} ${slug} ${stem} ${posterAt}\` to write it.`,
        { cause: error }
      )
    }
    return {
      src: objectUrl(slug, stem),
      poster: posterUrl(slug, stem),
      width: size.width,
      height: size.height,
      duration: size.duration
    }
  } finally {
    await rm(temp, { recursive: true, force: true })
  }
}

export type ReplacePosterOptions = {
  input: string
  slug: string
  stem: string
  atSeconds: number
}

export type ReplacePosterDeps = {
  publicDir: string
  probeVideo: (input: string) => Promise<Probe>
  writePoster: typeof writePoster
}

export const replacePoster = async (
  { input, slug, stem, atSeconds }: ReplacePosterOptions,
  overrides: Partial<ReplacePosterDeps> = {}
) => {
  const deps: ReplacePosterDeps = {
    publicDir: path.join(process.cwd(), 'public'),
    probeVideo,
    writePoster,
    ...overrides
  }
  const destination = posterPath(deps.publicDir, slug, stem)
  const probe = await deps.probeVideo(input)
  assertPosterTime(
    atSeconds,
    probe.duration,
    'Pick an earlier time as the last argument.'
  )
  const size = outputSize(probe)
  const temp = path.join(
    path.dirname(destination),
    `.${stem}.${randomUUID()}.tmp.jpg`
  )
  try {
    await mkdir(path.dirname(destination), {
      recursive: true
    })
    await deps.writePoster(input, temp, atSeconds, size)
    await rename(temp, destination)
  } finally {
    await rm(temp, { force: true })
  }
  return posterUrl(slug, stem)
}
