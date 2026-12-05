import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest'
import { createPost, savePost } from '@/admin/postWrites'
import { PUT } from './[slug]/route.dev'
import { POST } from './route.dev'

vi.mock('@/admin/postWrites', () => ({
  createPost: vi.fn(),
  savePost: vi.fn()
}))

const ORIGIN = 'http://localhost:3000'

const request = (
  method: string,
  body: string,
  headers: Record<string, string> = {}
) =>
  new Request(`${ORIGIN}/admin/api/posts`, {
    method,
    body,
    headers: {
      host: 'localhost:3000',
      origin: ORIGIN,
      'content-type': 'application/json',
      ...headers
    }
  })

const params = (slug: string) => ({
  params: Promise.resolve({ slug })
})

beforeEach(() => {
  vi.stubEnv('NODE_ENV', 'development')
  vi.mocked(createPost).mockReset()
  vi.mocked(savePost).mockReset()
})
afterEach(() => {
  vi.unstubAllEnvs()
})

describe('POST /admin/api/posts', () => {
  const create = (body: unknown, headers = {}) =>
    POST(request('POST', JSON.stringify(body), headers))

  it('creates a post and returns its slug', async () => {
    vi.mocked(createPost).mockResolvedValue({
      ok: true,
      slug: 'hello'
    })
    const response = await create({ title: 'Hello' })
    expect(response.status).toBe(201)
    expect(await response.json()).toEqual({ slug: 'hello' })
    expect(createPost).toHaveBeenCalledWith('Hello')
  })

  it('returns 409 naming the existing post', async () => {
    vi.mocked(createPost).mockResolvedValue({
      ok: false,
      error: 'exists',
      slug: 'hello'
    })
    const response = await create({ title: 'Hello' })
    expect(response.status).toBe(409)
    expect(await response.json()).toEqual({
      error:
        "There's already a post at /hello. Choose a different title."
    })
  })

  it('returns 400 for a title with no usable slug', async () => {
    vi.mocked(createPost).mockResolvedValue({
      ok: false,
      error: 'invalid-title'
    })
    const response = await create({ title: '!!!' })
    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({
      error:
        'Give the post a title with letters or numbers in it.'
    })
  })

  it.each([{}, { title: 5 }, null, 'Hello'])(
    'returns 400 for body %j',
    async (body) => {
      const response = await create(body)
      expect(response.status).toBe(400)
      expect(createPost).not.toHaveBeenCalled()
    }
  )

  it('returns 400 for a body that is not JSON', async () => {
    const response = await POST(request('POST', '{'))
    expect(response.status).toBe(400)
    expect(createPost).not.toHaveBeenCalled()
  })

  it.each([
    'text/plain',
    'application/x-www-form-urlencoded',
    'multipart/form-data; boundary=x'
  ])('returns 415 for content-type %s', async (type) => {
    const response = await create(
      { title: 'Hello' },
      { 'content-type': type }
    )
    expect(response.status).toBe(415)
    expect(createPost).not.toHaveBeenCalled()
  })

  it('accepts a JSON content-type with a charset', async () => {
    vi.mocked(createPost).mockResolvedValue({
      ok: true,
      slug: 'hello'
    })
    const response = await create(
      { title: 'Hello' },
      { 'content-type': 'application/json; charset=utf-8' }
    )
    expect(response.status).toBe(201)
  })

  it.each([
    [{ origin: 'http://evil.example' }, 403],
    [{ host: '192.168.1.10:3000' }, 403]
  ])(
    'runs the gate first: %j gives %i',
    async (headers, status) => {
      const response = await create(
        { title: 'Hello' },
        headers
      )
      expect(response.status).toBe(status)
      expect(createPost).not.toHaveBeenCalled()
    }
  )

  it('returns 403 with no Origin', async () => {
    const response = await POST(
      new Request(`${ORIGIN}/admin/api/posts`, {
        method: 'POST',
        body: '{"title":"Hello"}',
        headers: {
          host: 'localhost:3000',
          'content-type': 'application/json'
        }
      })
    )
    expect(response.status).toBe(403)
    expect(createPost).not.toHaveBeenCalled()
  })

  it('returns 404 outside development', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    const response = await create({ title: 'Hello' })
    expect(response.status).toBe(404)
    expect(createPost).not.toHaveBeenCalled()
  })
})

describe('PUT /admin/api/posts/<slug>', () => {
  const input = { meta: { title: 'T' }, markdown: 'Body.' }
  const save = (
    body: unknown,
    slug = 'trip',
    headers = {}
  ) =>
    PUT(
      request('PUT', JSON.stringify(body), headers),
      params(slug)
    )

  it('saves and returns 204', async () => {
    vi.mocked(savePost).mockResolvedValue({ ok: true })
    const response = await save(input)
    expect(response.status).toBe(204)
    expect(await response.text()).toBe('')
    expect(savePost).toHaveBeenCalledWith('trip', input)
  })

  it('returns 400 with the validation message', async () => {
    vi.mocked(savePost).mockResolvedValue({
      ok: false,
      error: 'invalid',
      message: 'Post "trip": date must be a YYYY-MM-DD date'
    })
    const response = await save(input)
    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({
      error: 'Post "trip": date must be a YYYY-MM-DD date'
    })
  })

  it('returns 404 for an unknown slug', async () => {
    vi.mocked(savePost).mockResolvedValue({
      ok: false,
      error: 'not-found'
    })
    const response = await save(input, 'missing')
    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({
      error: expect.any(String)
    })
  })

  it('returns 415 for a non-JSON body', async () => {
    const response = await save(input, 'trip', {
      'content-type': 'text/plain'
    })
    expect(response.status).toBe(415)
    expect(savePost).not.toHaveBeenCalled()
  })

  it('returns 400 for a body that is not JSON', async () => {
    const response = await PUT(
      request('PUT', 'nope'),
      params('trip')
    )
    expect(response.status).toBe(400)
    expect(savePost).not.toHaveBeenCalled()
  })

  it('runs the gate first', async () => {
    const response = await save(input, 'trip', {
      origin: 'http://localhost:3001'
    })
    expect(response.status).toBe(403)
    expect(savePost).not.toHaveBeenCalled()
  })
})
