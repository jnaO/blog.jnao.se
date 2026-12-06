import { describe, expect, it, vi } from 'vitest'
import type { PostMeta } from '@/posts/postFile'
import {
  buildSave,
  POSTER_OFFLINE,
  requestPoster,
  SAVE_OFFLINE,
  saveMeta,
  submitPost,
  UPLOAD_OFFLINE,
  uploadImage,
  uploadVideo,
  VIDEO_OFFLINE
} from './api'

const respond = (status: number, body?: unknown) =>
  vi.fn(
    async () =>
      new Response(
        body === undefined
          ? null
          : typeof body === 'string'
            ? body
            : JSON.stringify(body),
        { status }
      )
  )

const meta: PostMeta = {
  slug: 'hello',
  title: 'Hello',
  standfirst: 'A standfirst',
  date: '2026-03-04',
  lang: 'en',
  draft: true,
  image: {
    src: '/images/hello/a.jpg',
    alt: 'Alt',
    caption: 'Caption',
    width: 2400,
    height: 1600
  }
}

describe('saveMeta', () => {
  it('drops the slug and the image size', () => {
    expect(saveMeta(meta)).toEqual({
      title: 'Hello',
      standfirst: 'A standfirst',
      date: '2026-03-04',
      lang: 'en',
      draft: true,
      image: {
        src: '/images/hello/a.jpg',
        alt: 'Alt',
        caption: 'Caption'
      }
    })
  })

  it('drops a blank standfirst', () => {
    expect(
      saveMeta({ ...meta, standfirst: ' \n' })
    ).not.toHaveProperty('standfirst')
  })

  it('writes no image key without an image', () => {
    expect(
      saveMeta({ ...meta, image: undefined })
    ).not.toHaveProperty('image')
  })

  it('writes no caption key without a caption', () => {
    expect(
      saveMeta({
        ...meta,
        image: { src: '/a.jpg', alt: '' }
      }).image
    ).toEqual({ src: '/a.jpg', alt: '' })
  })

  it('writes no caption key for a blank caption', () => {
    expect(
      saveMeta({
        ...meta,
        image: { src: '/a.jpg', alt: 'A', caption: ' ' }
      }).image
    ).toEqual({ src: '/a.jpg', alt: 'A' })
  })
})

describe('submitPost', () => {
  it('puts meta and markdown as JSON to the post route', async () => {
    const fetcher = respond(204)
    expect(
      await submitPost(
        'hello',
        { meta: saveMeta(meta), markdown: 'Body' },
        fetcher
      )
    ).toEqual({ ok: true })
    expect(fetcher).toHaveBeenCalledWith(
      '/admin/api/posts/hello',
      {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          meta: saveMeta(meta),
          markdown: 'Body'
        })
      }
    )
  })

  it.each([400, 404, 403, 415])(
    'returns the server error for %i',
    async (status) => {
      expect(
        await submitPost(
          'hello',
          { meta: saveMeta(meta), markdown: '' },
          respond(status, { error: 'Server says no.' })
        )
      ).toEqual({ ok: false, error: 'Server says no.' })
    }
  )

  it('falls back when the error body is not JSON', async () => {
    expect(
      await submitPost(
        'hello',
        { meta: saveMeta(meta), markdown: '' },
        respond(500, '<html>')
      )
    ).toEqual({ ok: false, error: SAVE_OFFLINE })
  })

  it('falls back when the request fails', async () => {
    const fetcher = vi.fn(async () => {
      throw new TypeError('Failed to fetch')
    })
    expect(
      await submitPost(
        'hello',
        { meta: saveMeta(meta), markdown: '' },
        fetcher
      )
    ).toEqual({ ok: false, error: SAVE_OFFLINE })
  })
})

describe('buildSave', () => {
  it('pairs the save meta with the body Markdown', () => {
    expect(
      buildSave(meta, {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [{ type: 'text', text: 'Body' }]
          },
          { type: 'paragraph' }
        ]
      })
    ).toEqual({
      ok: true,
      post: { meta: saveMeta(meta), markdown: 'Body' }
    })
  })

  it('returns the writer error for a body it cannot write', () => {
    expect(
      buildSave(meta, {
        type: 'doc',
        content: [{ type: 'figure', attrs: { src: '' } }]
      })
    ).toEqual({
      ok: false,
      error: expect.stringContaining(
        'An image src must be non-empty'
      )
    })
  })
})

describe('uploadImage', () => {
  const file = new File(
    [new Uint8Array([1, 2, 3])],
    'a.jpg',
    {
      type: 'image/jpeg'
    }
  )

  it('posts the file as multipart form data to the images route', async () => {
    const fetcher = respond(201, {
      src: '/images/hello/a.jpg',
      width: 2400,
      height: 1600
    })
    expect(
      await uploadImage('hello', file, fetcher)
    ).toEqual({
      ok: true,
      src: '/images/hello/a.jpg',
      width: 2400,
      height: 1600
    })
    const [url, init] = fetcher.mock
      .calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('/admin/api/posts/hello/images')
    expect(init.method).toBe('POST')
    expect((init.body as FormData).get('file')).toBe(file)
  })

  it.each([400, 404, 411, 413, 415])(
    'returns the server error for %i',
    async (status) => {
      expect(
        await uploadImage(
          'hello',
          file,
          respond(status, { error: 'Server says no.' })
        )
      ).toEqual({ ok: false, error: 'Server says no.' })
    }
  )

  it('falls back when a 201 lacks the image fields', async () => {
    expect(
      await uploadImage(
        'hello',
        file,
        respond(201, { src: '/a.jpg' })
      )
    ).toEqual({ ok: false, error: UPLOAD_OFFLINE })
  })

  it('falls back when the body is not JSON', async () => {
    expect(
      await uploadImage(
        'hello',
        file,
        respond(500, '<html>')
      )
    ).toEqual({ ok: false, error: UPLOAD_OFFLINE })
  })

  it('falls back when the request fails', async () => {
    expect(
      await uploadImage(
        'hello',
        file,
        vi.fn(async () => {
          throw new TypeError('Failed to fetch')
        })
      )
    ).toEqual({ ok: false, error: UPLOAD_OFFLINE })
  })
})

describe('uploadVideo', () => {
  const file = new File(
    [new Uint8Array([1, 2, 3])],
    'My clip.mov',
    {
      type: 'video/quicktime'
    }
  )
  const VIDEO = {
    src: 'https://media.jnao.se/videos/hello/my-clip.mp4',
    poster: '/images/hello/my-clip.jpg',
    width: 1920,
    height: 1080
  }

  // An NDJSON 200 whose body arrives in the given chunks.
  const streamed = (...chunks: string[]) =>
    vi.fn(
      async () =>
        new Response(
          new ReadableStream({
            start(controller) {
              for (const chunk of chunks)
                controller.enqueue(
                  new TextEncoder().encode(chunk)
                )
              controller.close()
            }
          }),
          {
            status: 200,
            headers: {
              'content-type':
                'application/x-ndjson; charset=utf-8'
            }
          }
        )
    )

  it('posts the file as the body, named in the query, and reports each event', async () => {
    const fetcher = streamed(
      '{"step":"poster"}\n{"step":"enc',
      'ode"}\n{"progress":0.42}\n',
      '{"step":"upload"}\n',
      `${JSON.stringify({ video: VIDEO })}\n`
    )
    const events: unknown[] = []
    expect(
      await uploadVideo(
        'hello',
        file,
        (event) => events.push(event),
        fetcher
      )
    ).toEqual({ ok: true, ...VIDEO })
    expect(events).toEqual([
      { step: 'poster' },
      { step: 'encode' },
      { progress: 0.42 },
      { step: 'upload' }
    ])
    const [url, init] = fetcher.mock
      .calls[0] as unknown as [string, RequestInit]
    expect(url).toBe(
      '/admin/api/posts/hello/videos?name=My%20clip.mov'
    )
    expect(init.method).toBe('POST')
    expect(init.body).toBe(file)
  })

  it('returns an error line as the error', async () => {
    expect(
      await uploadVideo(
        'hello',
        file,
        () => undefined,
        streamed(
          '{"step":"poster"}\n{"error":"Export an SDR copy."}\n'
        )
      )
    ).toEqual({ ok: false, error: 'Export an SDR copy.' })
  })

  it('reads a last line without a newline', async () => {
    expect(
      await uploadVideo(
        'hello',
        file,
        () => undefined,
        streamed(JSON.stringify({ video: VIDEO }))
      )
    ).toEqual({ ok: true, ...VIDEO })
  })

  it.each([404, 409, 411, 413, 503])(
    'returns the server error for a JSON %i',
    async (status) => {
      expect(
        await uploadVideo(
          'hello',
          file,
          () => undefined,
          respond(status, { error: 'Server says no.' })
        )
      ).toEqual({ ok: false, error: 'Server says no.' })
    }
  )

  it('falls back when the stream ends without a video', async () => {
    expect(
      await uploadVideo(
        'hello',
        file,
        () => undefined,
        streamed('{"step":"poster"}\n')
      )
    ).toEqual({ ok: false, error: VIDEO_OFFLINE })
  })

  it('falls back when the request fails', async () => {
    expect(
      await uploadVideo(
        'hello',
        file,
        () => undefined,
        vi.fn(async () => {
          throw new TypeError('Failed to fetch')
        })
      )
    ).toEqual({ ok: false, error: VIDEO_OFFLINE })
  })
})

describe('requestPoster', () => {
  const SRC = 'https://media.jnao.se/videos/hello/a.mp4'

  it('posts the src and time as JSON and returns the poster', async () => {
    const fetcher = respond(200, {
      poster: '/images/hello/a.jpg'
    })
    expect(
      await requestPoster('hello', SRC, 12.5, fetcher)
    ).toEqual({ ok: true, poster: '/images/hello/a.jpg' })
    const [url, init] = fetcher.mock
      .calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('/admin/api/posts/hello/videos/poster')
    expect(init.method).toBe('POST')
    expect(
      new Headers(init.headers).get('content-type')
    ).toBe('application/json')
    expect(JSON.parse(init.body as string)).toEqual({
      src: SRC,
      at: 12.5
    })
  })

  it('returns the server error', async () => {
    expect(
      await requestPoster(
        'hello',
        SRC,
        99,
        respond(500, {
          error: 'Pick an earlier poster time.'
        })
      )
    ).toEqual({
      ok: false,
      error: 'Pick an earlier poster time.'
    })
  })

  it('falls back when a 200 lacks the poster', async () => {
    expect(
      await requestPoster('hello', SRC, 1, respond(200, {}))
    ).toEqual({ ok: false, error: POSTER_OFFLINE })
  })

  it('falls back when the request fails', async () => {
    expect(
      await requestPoster(
        'hello',
        SRC,
        1,
        vi.fn(async () => {
          throw new TypeError('Failed to fetch')
        })
      )
    ).toEqual({ ok: false, error: POSTER_OFFLINE })
  })
})
