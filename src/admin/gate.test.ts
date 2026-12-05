import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest'
import {
  adminGate,
  guardAdminPage,
  guardAdminRequest
} from './gate'

const notFound = vi.hoisted(() =>
  vi.fn(() => {
    throw new Error('NEXT_NOT_FOUND')
  })
)
const headerValues = vi.hoisted(
  () => new Map<string, string>()
)

vi.mock('next/navigation', () => ({ notFound }))
vi.mock('next/headers', () => ({
  headers: async () => new Headers([...headerValues])
}))

const dev = {
  nodeEnv: 'development',
  method: 'GET',
  host: 'localhost:3000',
  origin: null
}

describe('adminGate', () => {
  it.each(['production', 'test', undefined])(
    'is not found under NODE_ENV %s',
    (nodeEnv) => {
      expect(adminGate({ ...dev, nodeEnv })).toBe(
        'not-found'
      )
      expect(
        adminGate({
          ...dev,
          nodeEnv,
          method: 'POST',
          origin: 'http://localhost:3000'
        })
      ).toBe('not-found')
    }
  )

  it.each([
    'localhost:3000',
    '127.0.0.1:3000',
    '[::1]:3000',
    'localhost'
  ])('lets GET on %s through', (host) => {
    expect(adminGate({ ...dev, host })).toBe('ok')
  })

  it.each([
    '192.168.1.10:3000',
    '10.0.0.2:3000',
    'evil.example:3000',
    'localhost.evil.example:3000',
    'evil.localhost:3000',
    'evil127.0.0.1:3000',
    'localhost:3000@evil.example',
    'localhost.:3000',
    'LOCALHOST:3000',
    '127.0.0.2:3000',
    '[::2]:3000',
    '0.0.0.0:3000',
    ''
  ])('forbids host %j', (host) => {
    expect(adminGate({ ...dev, host })).toBe('forbidden')
  })

  it('forbids a missing host', () => {
    expect(adminGate({ ...dev, host: null })).toBe(
      'forbidden'
    )
  })

  it('lets HEAD through with no Origin', () => {
    expect(adminGate({ ...dev, method: 'HEAD' })).toBe('ok')
  })

  it.each(['POST', 'PUT', 'PATCH', 'DELETE'])(
    'forbids %s with no Origin',
    (method) => {
      expect(adminGate({ ...dev, method })).toBe(
        'forbidden'
      )
    }
  )

  it.each([
    'http://localhost:3001',
    'http://localhost',
    'https://localhost:3000',
    'http://127.0.0.1:3000',
    'http://evil.example',
    'null',
    'http://localhost:3000/'
  ])('forbids POST with Origin %s', (origin) => {
    expect(
      adminGate({ ...dev, method: 'POST', origin })
    ).toBe('forbidden')
  })

  it.each([
    ['localhost:3000', 'http://localhost:3000'],
    ['127.0.0.1:3000', 'http://127.0.0.1:3000'],
    ['[::1]:3000', 'http://[::1]:3000']
  ])(
    'lets POST on %s with Origin %s through',
    (host, origin) => {
      expect(
        adminGate({ ...dev, method: 'POST', host, origin })
      ).toBe('ok')
    }
  )

  it('forbids a matching Origin on a LAN host', () => {
    expect(
      adminGate({
        ...dev,
        method: 'POST',
        host: '192.168.1.10:3000',
        origin: 'http://192.168.1.10:3000'
      })
    ).toBe('forbidden')
  })
})

const request = (
  init: RequestInit & { host?: string } = {}
) => {
  const { host = 'localhost:3000', ...rest } = init
  const headers = new Headers(rest.headers)
  headers.set('host', host)
  return new Request('http://localhost:3000/admin/api/x', {
    ...rest,
    headers
  })
}

describe('guardAdminRequest', () => {
  beforeEach(() => {
    vi.stubEnv('NODE_ENV', 'development')
  })
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('returns undefined for an allowed request', () => {
    expect(guardAdminRequest(request())).toBeUndefined()
    expect(
      guardAdminRequest(
        request({
          method: 'POST',
          headers: { origin: 'http://localhost:3000' }
        })
      )
    ).toBeUndefined()
  })

  it('returns a 404 JSON response outside development', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    const response = guardAdminRequest(request())
    expect(response?.status).toBe(404)
    expect(response?.headers.get('content-type')).toMatch(
      /^application\/json/
    )
    expect(await response?.json()).toEqual({
      error: expect.any(String)
    })
  })

  it('returns a 403 JSON response for a LAN host', async () => {
    const response = guardAdminRequest(
      request({ host: '192.168.1.10:3000' })
    )
    expect(response?.status).toBe(403)
    expect(await response?.json()).toEqual({
      error: expect.any(String)
    })
  })

  it('returns 403 for a POST with no Origin', () => {
    expect(
      guardAdminRequest(request({ method: 'POST' }))?.status
    ).toBe(403)
  })
})

describe('guardAdminPage', () => {
  beforeEach(() => {
    vi.stubEnv('NODE_ENV', 'development')
    headerValues.clear()
    notFound.mockClear()
  })
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('returns on localhost under development', async () => {
    headerValues.set('host', 'localhost:3000')
    await guardAdminPage()
    expect(notFound).not.toHaveBeenCalled()
  })

  it('calls notFound for a LAN host', async () => {
    headerValues.set('host', '192.168.1.10:3000')
    await expect(guardAdminPage()).rejects.toThrow(
      'NEXT_NOT_FOUND'
    )
  })

  it('calls notFound outside development', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    headerValues.set('host', 'localhost:3000')
    await expect(guardAdminPage()).rejects.toThrow(
      'NEXT_NOT_FOUND'
    )
  })
})
