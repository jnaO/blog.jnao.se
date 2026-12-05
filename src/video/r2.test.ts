import { describe, expect, it } from 'vitest'
import {
  awsEnv,
  headObjectArgs,
  objectExists,
  objectKey,
  objectUrl,
  type RunFn,
  readR2Env,
  uploadArgs,
  uploadVideo
} from './r2.ts'

const env = {
  R2_ACCOUNT_ID: 'acc123',
  R2_BUCKET: 'blog-media',
  R2_ACCESS_KEY_ID: 'AKID',
  R2_SECRET_ACCESS_KEY: 'SECRETVALUE'
}

const r2 = readR2Env(env)

describe('readR2Env', () => {
  it('maps the variables', () => {
    expect(r2).toEqual({
      accountId: 'acc123',
      bucket: 'blog-media',
      accessKeyId: 'AKID',
      secretAccessKey: 'SECRETVALUE'
    })
  })

  for (const name of Object.keys(env)) {
    it(`names ${name} when it is missing`, () => {
      const partial: Record<string, string> = { ...env }
      delete partial[name]
      expect(() => readR2Env(partial)).toThrow(name)
    })
    it(`names ${name} when it is blank`, () => {
      expect(() =>
        readR2Env({ ...env, [name]: ' ' })
      ).toThrow(name)
    })
  }

  it('names every missing variable', () => {
    expect(() => readR2Env({})).toThrow(
      /R2_ACCOUNT_ID.*R2_BUCKET.*R2_ACCESS_KEY_ID.*R2_SECRET_ACCESS_KEY/
    )
  })
})

describe('objectKey and objectUrl', () => {
  it('lays objects out as videos/<slug>/<stem>.mp4', () => {
    expect(objectKey('santa-teresa', 'punka')).toBe(
      'videos/santa-teresa/punka.mp4'
    )
  })
  it('serves them from MEDIA_ORIGIN', () => {
    expect(objectUrl('santa-teresa', 'punka')).toBe(
      'https://media.jnao.se/videos/santa-teresa/punka.mp4'
    )
  })
})

describe('awsEnv', () => {
  const base = {
    PATH: '/usr/bin',
    HOME: '/home/x',
    AWS_PROFILE: 'old',
    AWS_ACCESS_KEY_ID: 'inherited',
    AWS_SESSION_TOKEN: 'inherited',
    AWS_DEFAULT_REGION: 'eu-north-1',
    AWS_CONFIG_FILE: '/home/x/.aws/config'
  }
  const child = awsEnv(r2, base)

  it('maps the R2 credentials and region auto', () => {
    expect(child.AWS_ACCESS_KEY_ID).toBe('AKID')
    expect(child.AWS_SECRET_ACCESS_KEY).toBe('SECRETVALUE')
    expect(child.AWS_REGION).toBe('auto')
    expect(child.AWS_DEFAULT_REGION).toBe('auto')
  })
  it('points both profile files at /dev/null', () => {
    expect(child.AWS_CONFIG_FILE).toBe('/dev/null')
    expect(child.AWS_SHARED_CREDENTIALS_FILE).toBe(
      '/dev/null'
    )
  })
  it('drops every inherited AWS_ variable but keeps the rest', () => {
    expect(child.AWS_PROFILE).toBeUndefined()
    expect(child.AWS_SESSION_TOKEN).toBeUndefined()
    expect(child.PATH).toBe('/usr/bin')
    expect(child.HOME).toBe('/home/x')
  })
  it('asks for checksums only when required', () => {
    expect(child.AWS_REQUEST_CHECKSUM_CALCULATION).toBe(
      'when_required'
    )
    expect(child.AWS_RESPONSE_CHECKSUM_VALIDATION).toBe(
      'when_required'
    )
  })
  it('does not change the base environment', () => {
    expect(base.AWS_PROFILE).toBe('old')
  })
})

const endpoint = 'https://acc123.r2.cloudflarestorage.com'

describe('aws argv', () => {
  const key = 'videos/s/a b (1).mp4'
  it('heads an object through the S3 API', () => {
    expect(headObjectArgs(r2, key)).toEqual([
      's3api',
      'head-object',
      '--bucket',
      'blog-media',
      '--key',
      key,
      '--endpoint-url',
      endpoint,
      '--region',
      'auto'
    ])
  })
  it('uploads with a content type and a cache control', () => {
    expect(uploadArgs(r2, '/tmp/x y.mp4', key)).toEqual([
      's3',
      'cp',
      '/tmp/x y.mp4',
      `s3://blog-media/${key}`,
      '--endpoint-url',
      endpoint,
      '--region',
      'auto',
      '--content-type',
      'video/mp4',
      '--cache-control',
      'public, max-age=31536000, immutable',
      '--only-show-errors'
    ])
  })
  it('keeps the secrets out of every argv', () => {
    const all = [
      ...headObjectArgs(r2, key),
      ...uploadArgs(r2, '/f', key)
    ].join(' ')
    expect(all).not.toContain('SECRETVALUE')
    expect(all).not.toContain('AKID')
  })
})

const result = (code: number, stderr = '') => ({
  code,
  stdout: '',
  stderr
})

describe('objectExists', () => {
  it('runs aws with the child environment', async () => {
    const calls: Parameters<RunFn>[] = []
    const run: RunFn = async (...args) => {
      calls.push(args)
      return result(0)
    }
    expect(await objectExists(r2, 'k', run, {})).toBe(true)
    const [command, args, options] = calls[0]
    expect(command).toBe('aws')
    expect(args).toEqual(headObjectArgs(r2, 'k'))
    expect(options?.env?.AWS_ACCESS_KEY_ID).toBe('AKID')
    expect(options?.env?.AWS_CONFIG_FILE).toBe('/dev/null')
  })
  it('is false for a 404', async () => {
    const run: RunFn = async () =>
      result(
        254,
        'An error occurred (404) when calling HeadObject: Not Found'
      )
    expect(await objectExists(r2, 'k', run, {})).toBe(false)
  })
  it('throws for any other failure', async () => {
    const run: RunFn = async () =>
      result(
        254,
        'An error occurred (403) when calling HeadObject: Forbidden'
      )
    await expect(
      objectExists(r2, 'k', run, {})
    ).rejects.toThrow('403')
  })
})

describe('uploadVideo', () => {
  it('runs aws s3 cp and throws on failure', async () => {
    const calls: Parameters<RunFn>[] = []
    const ok: RunFn = async (...args) => {
      calls.push(args)
      return result(0)
    }
    await uploadVideo(r2, '/f.mp4', 'k', ok, {})
    expect(calls[0][1]).toEqual(
      uploadArgs(r2, '/f.mp4', 'k')
    )
    const bad: RunFn = async () => result(1, 'boom')
    await expect(
      uploadVideo(r2, '/f.mp4', 'k', bad, {})
    ).rejects.toThrow('boom')
  })
})
