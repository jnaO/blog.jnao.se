import { describe, expect, it, vi } from 'vitest'
import { NEW_POST_OFFLINE, submitNewPost } from './newPost'

const respond = (status: number, body: unknown) =>
  vi.fn(
    async () =>
      new Response(
        typeof body === 'string'
          ? body
          : JSON.stringify(body),
        { status }
      )
  )

describe('submitNewPost', () => {
  it('posts the title as JSON to the create route', async () => {
    const fetcher = respond(201, { slug: 'hello' })
    expect(await submitNewPost('Hello', fetcher)).toEqual({
      slug: 'hello'
    })
    expect(fetcher).toHaveBeenCalledWith(
      '/admin/api/posts',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{"title":"Hello"}'
      }
    )
  })

  it.each([400, 409, 403])(
    'returns the server error for %i',
    async (status) => {
      expect(
        await submitNewPost(
          'Hello',
          respond(status, { error: 'Server says no.' })
        )
      ).toEqual({ error: 'Server says no.' })
    }
  )

  it('falls back when the error body is not JSON', async () => {
    expect(
      await submitNewPost('Hello', respond(500, '<html>'))
    ).toEqual({ error: NEW_POST_OFFLINE })
  })

  it('falls back when a 201 has no slug', async () => {
    expect(
      await submitNewPost('Hello', respond(201, {}))
    ).toEqual({ error: NEW_POST_OFFLINE })
  })

  it('falls back when the request fails', async () => {
    const fetcher = vi.fn(async () => {
      throw new TypeError('Failed to fetch')
    })
    expect(await submitNewPost('Hello', fetcher)).toEqual({
      error: NEW_POST_OFFLINE
    })
  })
})
