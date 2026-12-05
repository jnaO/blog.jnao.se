import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest'
import {
  MAX_UPLOAD_BYTES,
  saveUpload
} from '@/admin/images'
import { POST } from './route.dev'

vi.mock('@/admin/images', () => ({
  MAX_UPLOAD_BYTES: 1000,
  saveUpload: vi.fn()
}))

const ORIGIN = 'http://localhost:3000'
const URL = `${ORIGIN}/admin/api/posts/trip/images`

const form = (file?: Blob | string, name = 'photo.jpg') => {
  const body = new FormData()
  if (typeof file === 'string') body.set('file', file)
  else if (file) body.set('file', file, name)
  return body
}

// Encodes the body first so the request carries Content-Length.
const post = async (
  body: BodyInit,
  headers: Record<string, string> = {}
) => {
  const encoded = new Request(URL, { method: 'POST', body })
  const bytes = await encoded.arrayBuffer()
  return POST(
    new Request(URL, {
      method: 'POST',
      body: bytes,
      headers: {
        host: 'localhost:3000',
        origin: ORIGIN,
        'content-type':
          encoded.headers.get('content-type') ?? '',
        'content-length': String(bytes.byteLength),
        ...headers
      }
    }),
    { params: Promise.resolve({ slug: 'trip' }) }
  )
}

const unreadable = () =>
  new ReadableStream({
    pull() {
      throw new Error('body was read')
    }
  })

const streamed = (headers: Record<string, string>) =>
  POST(
    new Request(URL, {
      method: 'POST',
      body: unreadable(),
      duplex: 'half',
      headers: {
        host: 'localhost:3000',
        origin: ORIGIN,
        'content-type': 'multipart/form-data; boundary=x',
        ...headers
      }
    } as RequestInit),
    { params: Promise.resolve({ slug: 'trip' }) }
  )

const jpegBlob = (size = 10) =>
  new Blob([new Uint8Array(size).fill(7)], {
    type: 'image/jpeg'
  })

beforeEach(() => {
  vi.stubEnv('NODE_ENV', 'development')
  vi.mocked(saveUpload).mockReset()
})
afterEach(() => {
  vi.unstubAllEnvs()
})

describe('POST /admin/api/posts/<slug>/images', () => {
  it('saves the upload and returns 201 with its src and size', async () => {
    vi.mocked(saveUpload).mockResolvedValue({
      ok: true,
      src: '/images/trip/photo.jpg',
      width: 10,
      height: 5
    })
    const response = await post(form(jpegBlob()))
    expect(response.status).toBe(201)
    expect(await response.json()).toEqual({
      src: '/images/trip/photo.jpg',
      width: 10,
      height: 5
    })
    const [slug, upload] =
      vi.mocked(saveUpload).mock.calls[0]
    expect(slug).toBe('trip')
    expect(upload.name).toBe('photo.jpg')
    expect([...upload.bytes]).toEqual(Array(10).fill(7))
  })

  it('returns 413 from Content-Length before reading the body', async () => {
    expect(MAX_UPLOAD_BYTES).toBe(1000)
    const body = new ReadableStream({
      pull() {
        throw new Error('body was read')
      }
    })
    const response = await POST(
      new Request(URL, {
        method: 'POST',
        body,
        duplex: 'half',
        headers: {
          host: 'localhost:3000',
          origin: ORIGIN,
          'content-type': 'multipart/form-data; boundary=x',
          'content-length': '1001'
        }
      } as RequestInit),
      { params: Promise.resolve({ slug: 'trip' }) }
    )
    expect(response.status).toBe(413)
    expect(await response.json()).toEqual({
      error:
        'This image is over 40 MB. Export a smaller copy.'
    })
    expect(saveUpload).not.toHaveBeenCalled()
  })

  it('returns 413 for a form over the limit', async () => {
    const response = await post(form(jpegBlob(1001)))
    expect(response.status).toBe(413)
    expect(saveUpload).not.toHaveBeenCalled()
  })

  it('returns 411 without Content-Length, before reading the body', async () => {
    const response = await streamed({})
    expect(response.status).toBe(411)
    expect(await response.json()).toEqual({
      error: expect.any(String)
    })
    expect(saveUpload).not.toHaveBeenCalled()
  })

  it.each(['abc', '', '-1', '1.5'])(
    'returns 411 for Content-Length %j',
    async (length) => {
      const response = await streamed({
        'content-length': length
      })
      expect(response.status).toBe(411)
    }
  )

  it('returns 415 for an unsupported image', async () => {
    vi.mocked(saveUpload).mockResolvedValue({
      ok: false,
      error: 'unsupported'
    })
    const response = await post(form(jpegBlob()))
    expect(response.status).toBe(415)
    expect(await response.json()).toEqual({
      error: 'Use a JPEG, PNG or WebP image.'
    })
  })

  it('returns 404 for an unknown post', async () => {
    vi.mocked(saveUpload).mockResolvedValue({
      ok: false,
      error: 'not-found'
    })
    const response = await post(form(jpegBlob()))
    expect(response.status).toBe(404)
  })

  it.each([
    ['no file field', form()],
    ['a text field', form('just text')]
  ])('returns 400 for %s', async (_label, body) => {
    const response = await post(body)
    expect(response.status).toBe(400)
    expect(saveUpload).not.toHaveBeenCalled()
  })

  it('returns 400 for a body that is not a form', async () => {
    const response = await post('{"file":1}', {
      'content-type': 'application/json'
    })
    expect(response.status).toBe(400)
    expect(saveUpload).not.toHaveBeenCalled()
  })

  it.each([
    [{ origin: 'http://evil.example' }, 403],
    [{ host: '192.168.1.10:3000' }, 403]
  ])(
    'runs the gate first: %j gives %i',
    async (headers, status) => {
      const response = await post(form(jpegBlob()), headers)
      expect(response.status).toBe(status)
      expect(saveUpload).not.toHaveBeenCalled()
    }
  )

  it('runs the gate before the size check', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    const response = await post(form(jpegBlob(1001)))
    expect(response.status).toBe(404)
  })
})
