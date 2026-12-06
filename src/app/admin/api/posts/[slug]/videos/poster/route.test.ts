import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest'
import { VIDEO_COPY } from '@/admin/videos'
import { replacePoster } from '@/video/publishVideo'
import { POST } from './route.dev'

vi.mock('@/video/publishVideo', () => ({
  replacePoster: vi.fn()
}))

const ORIGIN = 'http://localhost:3000'
const SRC =
  'https://media.jnao.se/videos/santa-teresa/punka.mp4'

const post = (
  body: unknown,
  {
    slug = 'santa-teresa',
    headers = {}
  }: {
    slug?: string
    headers?: Record<string, string>
  } = {}
) =>
  POST(
    new Request(
      `${ORIGIN}/admin/api/posts/${slug}/videos/poster`,
      {
        method: 'POST',
        body:
          typeof body === 'string'
            ? body
            : JSON.stringify(body),
        headers: {
          host: 'localhost:3000',
          origin: ORIGIN,
          'content-type': 'application/json',
          ...headers
        }
      }
    ),
    { params: Promise.resolve({ slug }) }
  )

beforeEach(() => {
  vi.stubEnv('NODE_ENV', 'development')
  vi.mocked(replacePoster).mockReset()
  vi.mocked(replacePoster).mockResolvedValue(
    '/images/santa-teresa/punka.jpg'
  )
})
afterEach(() => {
  vi.unstubAllEnvs()
})

describe('POST /admin/api/posts/<slug>/videos/poster', () => {
  it("writes the frame into the post's images from the published file, with the editor hint", async () => {
    const response = await post({ src: SRC, at: 12.5 })
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      poster: '/images/santa-teresa/punka.jpg'
    })
    expect(replacePoster).toHaveBeenCalledWith({
      input: SRC,
      slug: 'santa-teresa',
      stem: 'punka',
      atSeconds: 12.5,
      hint: 'Pick an earlier poster time.'
    })
  })

  it.each([
    'https://example.com/videos/sample/punka.mp4',
    'file:///etc/passwd',
    '/images/sample/punka.jpg',
    `${SRC}?x=1`,
    'https://media.jnao.se/videos/sample/../punka.mp4',
    42,
    undefined
  ])(
    'refuses the src %j without running ffmpeg',
    async (src) => {
      const response = await post({ src, at: 1 })
      expect(response.status).toBe(400)
      expect(await response.json()).toEqual({
        error: expect.stringContaining('media.jnao.se')
      })
      expect(replacePoster).not.toHaveBeenCalled()
    }
  )

  it("refuses another post's clip, whose frame would replace this post's poster", async () => {
    const response = await post(
      { src: SRC, at: 1 },
      { slug: 'sample' }
    )
    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({
      error:
        'This clip belongs to the post santa-teresa. Set its poster there.'
    })
    expect(replacePoster).not.toHaveBeenCalled()
  })

  it.each([-1, Number.NaN, '1:00', null, undefined])(
    'refuses the time %j',
    async (at) => {
      const response = await post({ src: SRC, at })
      expect(response.status).toBe(400)
      expect(await response.json()).toEqual({
        error: 'Type a poster time like 0:12.'
      })
      expect(replacePoster).not.toHaveBeenCalled()
    }
  )

  it('accepts a time of 0', async () => {
    expect((await post({ src: SRC, at: 0 })).status).toBe(
      200
    )
  })

  it('answers with the author copy when the file cannot be read', async () => {
    vi.mocked(replacePoster).mockRejectedValue(
      Object.assign(
        new Error('ffprobe exited with code 1: x'),
        { name: 'CommandError' }
      )
    )
    const response = await post({ src: SRC, at: 1 })
    expect(response.status).toBe(502)
    expect(await response.json()).toEqual({
      error: VIDEO_COPY.posterRead
    })
  })

  it('passes the poster time error through', async () => {
    vi.mocked(replacePoster).mockRejectedValue(
      new Error(
        'The video is 1:15 long, so it has no frame at 1:20. Pick an earlier poster time.'
      )
    )
    const response = await post({ src: SRC, at: 80 })
    expect(await response.json()).toEqual({
      error:
        'The video is 1:15 long, so it has no frame at 1:20. Pick an earlier poster time.'
    })
  })

  it('answers 415 for a body that is not JSON', async () => {
    const response = await post('src=x', {
      headers: { 'content-type': 'text/plain' }
    })
    expect(response.status).toBe(415)
  })

  it('answers 400 for unparseable JSON', async () => {
    expect((await post('{')).status).toBe(400)
  })

  it.each(['nope', 'admin'])(
    'answers 404 for the slug %j',
    async (slug) => {
      const response = await post(
        { src: SRC, at: 1 },
        { slug }
      )
      expect(response.status).toBe(404)
      expect(replacePoster).not.toHaveBeenCalled()
    }
  )

  it('runs the gate first', async () => {
    const response = await post(
      { src: SRC, at: 1 },
      { headers: { origin: 'http://evil.example' } }
    )
    expect(response.status).toBe(403)
    expect(replacePoster).not.toHaveBeenCalled()
  })
})
