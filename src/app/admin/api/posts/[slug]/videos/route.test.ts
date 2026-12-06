import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest'
import { VIDEO_COPY } from '@/admin/videos'
import { publishVideo } from '@/video/publishVideo'
import { readR2Env } from '@/video/r2'
import { POST } from './route.dev'

vi.mock('@/video/publishVideo', () => ({
  publishVideo: vi.fn()
}))
vi.mock('@/video/r2', () => ({ readR2Env: vi.fn() }))

const ORIGIN = 'http://localhost:3000'
const url = (slug: string, name = 'Santa Teresa.MOV') =>
  `${ORIGIN}/admin/api/posts/${slug}/videos?name=${encodeURIComponent(name)}`

const HEADERS = { host: 'localhost:3000', origin: ORIGIN }

const post = (
  body: string,
  {
    slug = 'sample',
    headers = {}
  }: {
    slug?: string
    headers?: Record<string, string>
  } = {}
) =>
  POST(
    new Request(url(slug), {
      method: 'POST',
      body,
      headers: {
        ...HEADERS,
        'content-length': String(
          new TextEncoder().encode(body).byteLength
        ),
        ...headers
      }
    }),
    { params: Promise.resolve({ slug }) }
  )

// A body whose first read fails the test's expectations.
const unread = (
  headers: Record<string, string>,
  slug = 'sample'
) => {
  const body = new ReadableStream({
    pull() {
      throw new Error('body was read')
    }
  })
  return POST(
    new Request(url(slug), {
      method: 'POST',
      body,
      duplex: 'half',
      headers: { ...HEADERS, ...headers }
    } as RequestInit),
    { params: Promise.resolve({ slug }) }
  )
}

const lines = async (response: Response) =>
  (await response.text())
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line))

const VIDEO = {
  src: 'https://media.jnao.se/videos/sample/santa-teresa.mp4',
  poster: '/images/sample/santa-teresa.jpg',
  width: 1920,
  height: 1080,
  duration: 12
}

let input: string | undefined
let seen: string | undefined

beforeEach(() => {
  vi.stubEnv('NODE_ENV', 'development')
  input = undefined
  seen = undefined
  vi.mocked(readR2Env).mockReset()
  vi.mocked(publishVideo).mockReset()
  vi.mocked(publishVideo).mockImplementation(
    async (options) => {
      input = options.input
      seen = await readFile(options.input, 'utf8')
      options.onStep?.('poster')
      options.onStep?.('encode')
      options.onProgress?.(0.421)
      options.onProgress?.(0.429)
      options.onProgress?.(1)
      options.onStep?.('upload')
      return VIDEO
    }
  )
})
afterEach(() => {
  vi.unstubAllEnvs()
})

describe('POST /admin/api/posts/<slug>/videos', () => {
  it('streams the steps, whole-percent progress and the video as NDJSON', async () => {
    const response = await post('clip bytes')
    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe(
      'application/x-ndjson; charset=utf-8'
    )
    expect(response.headers.get('cache-control')).toBe(
      'no-cache, no-transform'
    )
    expect(await lines(response)).toEqual([
      { step: 'poster' },
      { step: 'encode' },
      { progress: 0.42 },
      { progress: 1 },
      { step: 'upload' },
      {
        video: {
          src: VIDEO.src,
          poster: VIDEO.poster,
          width: 1920,
          height: 1080
        }
      }
    ])
  })

  it('publishes the received body under the slugified file name, with the editor hint', async () => {
    await (await post('clip bytes')).text()
    expect(seen).toBe('clip bytes')
    expect(publishVideo).toHaveBeenCalledWith(
      expect.objectContaining({
        slug: 'sample',
        name: 'santa-teresa',
        hint: 'Insert a clip at least a second long.'
      })
    )
  })

  it('removes the temp directory after a publish', async () => {
    await (await post('clip bytes')).text()
    expect(input).toBeDefined()
    expect(existsSync(path.dirname(input as string))).toBe(
      false
    )
  })

  it('ends with the author copy and removes the temp directory after a failure', async () => {
    vi.mocked(publishVideo).mockImplementation(
      async (options) => {
        input = options.input
        options.onStep?.('poster')
        throw Object.assign(new Error('HDR'), {
          name: 'HdrVideoError'
        })
      }
    )
    const response = await post('clip bytes')
    expect(await lines(response)).toEqual([
      { step: 'poster' },
      { error: VIDEO_COPY.hdr }
    ])
    expect(existsSync(path.dirname(input as string))).toBe(
      false
    )
  })

  it('answers 409 while another clip publishes, then takes the next one', async () => {
    let finish = () => undefined as void
    vi.mocked(publishVideo).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = () => resolve(VIDEO)
        })
    )
    const first = await post('one')
    const second = await unread({ 'content-length': '3' })
    expect(second.status).toBe(409)
    expect(await second.json()).toEqual({
      error: expect.stringContaining(
        'Wait for it to finish'
      )
    })
    finish()
    await first.text()
    const third = await post('three')
    expect(third.status).toBe(200)
    await third.text()
  })

  it('answers 503 naming the missing R2 variables, before reading the body', async () => {
    vi.mocked(readR2Env).mockImplementation(() => {
      throw new Error(
        'Missing environment variables: R2_BUCKET, R2_SECRET_ACCESS_KEY'
      )
    })
    const response = await unread({
      'content-length': '10'
    })
    expect(response.status).toBe(503)
    expect(await response.json()).toEqual({
      error:
        'Add R2_BUCKET and R2_SECRET_ACCESS_KEY to .env.local and restart next dev.'
    })
    expect(publishVideo).not.toHaveBeenCalled()
  })

  it('answers 413 from Content-Length before reading the body', async () => {
    const response = await unread({
      'content-length': String(4 * 1024 ** 3 + 1)
    })
    expect(response.status).toBe(413)
    expect(await response.json()).toEqual({
      error:
        'This clip is over 4 GB. Export a smaller copy.'
    })
  })

  it.each<Record<string, string>>([
    {},
    { 'content-length': 'abc' },
    { 'content-length': '-1' }
  ])(
    'answers 411 for %j before reading the body',
    async (headers) => {
      const response = await unread(headers)
      expect(response.status).toBe(411)
    }
  )

  it.each(['nope', 'admin', '../etc'])(
    'answers 404 for the slug %j before reading the body',
    async (slug) => {
      const response = await unread(
        { 'content-length': '10' },
        slug
      )
      expect(response.status).toBe(404)
    }
  )

  it.each([
    [{ origin: 'http://evil.example' }, 403],
    [{ host: '192.168.1.10:3000' }, 403]
  ])(
    'runs the gate first: %j gives %i',
    async (headers, status) => {
      const response = await unread({
        'content-length': '10',
        ...headers
      })
      expect(response.status).toBe(status)
      expect(readR2Env).not.toHaveBeenCalled()
    }
  )

  it('runs the gate before the post check', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    const response = await unread({}, 'nope')
    expect(response.status).toBe(404)
    expect(await response.json()).not.toEqual({
      error: 'This post no longer exists. Reload the admin.'
    })
  })
})
