import { describe, expect, it, vi } from 'vitest'
import type { PostMeta } from '@/posts/postFile'
import {
  buildSave,
  SAVE_OFFLINE,
  saveMeta,
  submitPost,
  UPLOAD_OFFLINE,
  uploadImage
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
