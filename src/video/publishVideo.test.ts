import { existsSync } from 'node:fs'
import {
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  writeFile
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it
} from 'vitest'
import {
  type PublishDeps,
  pickStem,
  publishVideo,
  replacePoster
} from './publishVideo.ts'

describe('pickStem', () => {
  it('takes the name when free', async () => {
    expect(await pickStem('punka', async () => false)).toBe(
      'punka'
    )
  })
  it('counts up from -2 past taken stems', async () => {
    const taken = new Set(['punka', 'punka-2'])
    expect(
      await pickStem('punka', async (stem) =>
        taken.has(stem)
      )
    ).toBe('punka-3')
  })
})

const r2Env = {
  R2_ACCOUNT_ID: 'acc',
  R2_BUCKET: 'bkt',
  R2_ACCESS_KEY_ID: 'id',
  R2_SECRET_ACCESS_KEY: 'secret'
}

describe('publishVideo', () => {
  let publicDir: string
  let calls: string[]
  let uploaded: { file: string; key: string }[]
  let remote: Set<string>
  let deps: PublishDeps

  beforeEach(async () => {
    publicDir = await mkdtemp(
      path.join(tmpdir(), 'publish-')
    )
    calls = []
    uploaded = []
    remote = new Set()
    deps = {
      publicDir,
      writeFile,
      objectExists: async (_r2, key) => remote.has(key),
      probeVideo: async () => ({
        width: 1920,
        height: 1080,
        duration: 102,
        hasAudio: true,
        hdr: false
      }),
      encodeVideo: async (_in, out, options) => {
        calls.push('encode')
        await writeFile(out, 'mp4')
        options?.onProgress?.(0.5)
        return { width: 1920, height: 1080, duration: 102 }
      },
      uploadVideo: async (_r2, file, key) => {
        calls.push('upload')
        expect(await readFile(file, 'utf8')).toBe('mp4')
        uploaded.push({ file, key })
      },
      writePoster: async (_in, out, at, size) => {
        calls.push(
          `poster@${at}:${size.width}x${size.height}`
        )
        await writeFile(out, 'jpg')
      }
    }
  })

  afterEach(async () => {
    await rm(publicDir, { recursive: true, force: true })
  })

  const publish = (extra: object = {}) =>
    publishVideo(
      {
        input: '/in/Santa Teresa (1).mp4',
        slug: 'santa-teresa',
        name: 'punka',
        env: r2Env,
        ...extra
      },
      deps
    )

  it('encodes, uploads, then writes the poster', async () => {
    const progress: number[] = []
    const result = await publish({
      posterAt: 62,
      onProgress: (f: number) => progress.push(f)
    })
    expect(calls).toEqual([
      'poster@62:1920x1080',
      'encode',
      'upload'
    ])
    expect(uploaded[0].key).toBe(
      'videos/santa-teresa/punka.mp4'
    )
    expect(progress).toEqual([0.5])
    expect(result).toEqual({
      src: 'https://media.jnao.se/videos/santa-teresa/punka.mp4',
      poster: '/images/santa-teresa/punka.jpg',
      width: 1920,
      height: 1080,
      duration: 102
    })
    expect(
      await readFile(
        path.join(
          publicDir,
          'images/santa-teresa/punka.jpg'
        ),
        'utf8'
      )
    ).toBe('jpg')
  })

  it('defaults the poster to 1 s', async () => {
    await publish()
    expect(calls[0]).toBe('poster@1:1920x1080')
  })

  it('removes the temp directory', async () => {
    await publish()
    expect(existsSync(path.dirname(uploaded[0].file))).toBe(
      false
    )
  })

  it('names the missing variable before encoding', async () => {
    await expect(
      publish({ env: { ...r2Env, R2_BUCKET: '' } })
    ).rejects.toThrow('R2_BUCKET')
    expect(calls).toEqual([])
  })

  it('skips a stem whose remote object exists', async () => {
    remote.add('videos/santa-teresa/punka.mp4')
    const result = await publish()
    expect(result.src).toMatch(/punka-2\.mp4$/)
    expect(result.poster).toBe(
      '/images/santa-teresa/punka-2.jpg'
    )
  })

  it('skips a stem whose local poster exists', async () => {
    await mkdir(
      path.join(publicDir, 'images/santa-teresa'),
      {
        recursive: true
      }
    )
    await writeFile(
      path.join(publicDir, 'images/santa-teresa/punka.jpg'),
      'old'
    )
    const result = await publish()
    expect(result.poster).toBe(
      '/images/santa-teresa/punka-2.jpg'
    )
    expect(
      await readFile(
        path.join(
          publicDir,
          'images/santa-teresa/punka.jpg'
        ),
        'utf8'
      )
    ).toBe('old')
  })

  it('leaves nothing in the repo when the upload fails', async () => {
    deps.uploadVideo = async () => {
      throw new Error('upload failed')
    }
    await expect(publish()).rejects.toThrow('upload failed')
    expect(existsSync(path.join(publicDir, 'images'))).toBe(
      false
    )
  })

  it('writes nothing into the repo before the upload is done', async () => {
    let seen: boolean | undefined
    deps.uploadVideo = async () => {
      seen = existsSync(path.join(publicDir, 'images'))
    }
    await publish()
    expect(seen).toBe(false)
  })

  it('fails before encoding when the poster time is past the end', async () => {
    await expect(
      publish({ posterAt: 102 })
    ).rejects.toThrow(
      'The video is 1:42 long, so it has no frame at 1:42. Pick an earlier time with --poster m:ss.'
    )
    expect(calls).toEqual([])
  })

  it('ends the poster time error with a given hint', async () => {
    await expect(
      publish({ posterAt: 102, hint: 'Pick another.' })
    ).rejects.toThrow(
      /^The video is 1:42 long, so it has no frame at 1:42\. Pick another\.$/
    )
  })

  it('fails before encoding when a short clip has no frame at 1 s', async () => {
    deps.probeVideo = async () => ({
      width: 640,
      height: 360,
      duration: 0.8,
      hasAudio: false,
      hdr: false
    })
    await expect(publish()).rejects.toThrow(/0:00\.8 long/)
    expect(calls).toEqual([])
    expect(uploaded).toEqual([])
  })

  it('says the name collided when the poster path appears during the upload', async () => {
    const file = path.join(
      publicDir,
      'images/santa-teresa/punka.jpg'
    )
    deps.uploadVideo = async () => {
      await mkdir(path.dirname(file), { recursive: true })
      await writeFile(file, 'raced')
    }
    const failure = await publish().catch((error) => error)
    expect(failure.message).toBe(
      'The video is uploaded to https://media.jnao.se/videos/santa-teresa/punka.mp4, but /images/santa-teresa/punka.jpg was created meanwhile, so its poster was not saved. Run pnpm video again to publish under the next free name.'
    )
    expect(failure.cause).toBeInstanceOf(Error)
    expect(await readFile(file, 'utf8')).toBe('raced')
  })

  it('names the URL and the recovery command when the poster write fails, and removes the partial file', async () => {
    const file = path.join(
      publicDir,
      'images/santa-teresa/punka.jpg'
    )
    const full = Object.assign(new Error('no space left'), {
      code: 'ENOSPC'
    })
    deps.writeFile = async (target, data, options) => {
      await writeFile(target, 'part', options)
      throw full
    }
    const failure = await publish({ posterAt: 62.5 }).catch(
      (error) => error
    )
    expect(failure.message).toBe(
      "The video is uploaded to https://media.jnao.se/videos/santa-teresa/punka.mp4, but its poster could not be saved (no space left). Run `pnpm video poster '/in/Santa Teresa (1).mp4' santa-teresa punka 62.5` to write it."
    )
    expect(failure.cause).toBe(full)
    expect(existsSync(file)).toBe(false)
  })

  it('reports the write error even when the cleanup fails', async () => {
    const file = path.join(
      publicDir,
      'images/santa-teresa/punka.jpg'
    )
    deps.writeFile = async (target) => {
      await mkdir(path.join(String(target), 'inner'), {
        recursive: true
      })
      throw Object.assign(new Error('no space left'), {
        code: 'ENOSPC'
      })
    }
    await expect(publish()).rejects.toThrow(
      'its poster could not be saved (no space left)'
    )
    expect(existsSync(file)).toBe(true)
  })

  it('leaves a file alone when the failure was not the write', async () => {
    const file = path.join(
      publicDir,
      'images/santa-teresa/punka.jpg'
    )
    deps.uploadVideo = async (_r2, encoded) => {
      await mkdir(path.dirname(file), { recursive: true })
      await writeFile(file, 'other')
      await rm(
        path.join(path.dirname(encoded), 'punka.jpg')
      )
    }
    await expect(publish()).rejects.toThrow(
      'its poster could not be saved'
    )
    expect(await readFile(file, 'utf8')).toBe('other')
  })

  it('reports each step', async () => {
    const steps: string[] = []
    await publish({
      onStep: (step: string) => steps.push(step)
    })
    expect(steps).toEqual(['poster', 'encode', 'upload'])
  })

  it('never overwrites a poster that appears meanwhile', async () => {
    deps.encodeVideo = async (_in, out) => {
      await writeFile(out, 'mp4')
      await mkdir(
        path.join(publicDir, 'images/santa-teresa'),
        {
          recursive: true
        }
      )
      await writeFile(
        path.join(
          publicDir,
          'images/santa-teresa/punka.jpg'
        ),
        'raced'
      )
      return { width: 1920, height: 1080, duration: 102 }
    }
    await expect(publish()).rejects.toThrow()
    expect(uploaded).toEqual([])
    expect(
      await readFile(
        path.join(
          publicDir,
          'images/santa-teresa/punka.jpg'
        ),
        'utf8'
      )
    ).toBe('raced')
  })
})

describe('replacePoster', () => {
  let publicDir: string
  beforeEach(async () => {
    publicDir = await mkdtemp(
      path.join(tmpdir(), 'poster-')
    )
    await mkdir(path.join(publicDir, 'images/s'), {
      recursive: true
    })
  })
  afterEach(async () => {
    await rm(publicDir, { recursive: true, force: true })
  })

  const deps = (calls: string[]) => ({
    publicDir,
    probeVideo: async () => ({
      width: 3840,
      height: 2160,
      duration: 10,
      hasAudio: true,
      hdr: false
    }),
    writePoster: async (
      _in: string,
      out: string,
      at: number,
      size: { width: number; height: number }
    ) => {
      calls.push(`${at}:${size.width}x${size.height}`)
      await writeFile(out, 'new')
    }
  })

  it('replaces an existing poster at the video size', async () => {
    const file = path.join(publicDir, 'images/s/a.jpg')
    await writeFile(file, 'old')
    const calls: string[] = []
    const poster = await replacePoster(
      {
        input: '/in.mp4',
        slug: 's',
        stem: 'a',
        atSeconds: 5
      },
      deps(calls)
    )
    expect(poster).toBe('/images/s/a.jpg')
    expect(calls).toEqual(['5:1920x1080'])
    expect(await readFile(file, 'utf8')).toBe('new')
    expect(await readdir(path.dirname(file))).toEqual([
      'a.jpg'
    ])
  })

  it('refuses a poster time past the end', async () => {
    const file = path.join(publicDir, 'images/s/a.jpg')
    await writeFile(file, 'old')
    await expect(
      replacePoster(
        {
          input: '/in.mp4',
          slug: 's',
          stem: 'a',
          atSeconds: 10
        },
        deps([])
      )
    ).rejects.toThrow(
      'The video is 0:10 long, so it has no frame at 0:10. Pick an earlier time as the last argument.'
    )
    expect(await readFile(file, 'utf8')).toBe('old')
  })

  it('ends the poster time error with a given hint', async () => {
    await expect(
      replacePoster(
        {
          input: '/in.mp4',
          slug: 's',
          stem: 'a',
          atSeconds: 10,
          hint: 'Pick another.'
        },
        deps([])
      )
    ).rejects.toThrow(
      /^The video is 0:10 long, so it has no frame at 0:10\. Pick another\.$/
    )
  })

  it('creates the poster when none exists', async () => {
    const calls: string[] = []
    const poster = await replacePoster(
      {
        input: '/in.mp4',
        slug: 's',
        stem: 'nope',
        atSeconds: 5
      },
      deps(calls)
    )
    expect(poster).toBe('/images/s/nope.jpg')
    expect(
      await readFile(
        path.join(publicDir, 'images/s/nope.jpg'),
        'utf8'
      )
    ).toBe('new')
  })

  it('creates the poster directory when it is missing', async () => {
    await rm(path.join(publicDir, 'images'), {
      recursive: true
    })
    await replacePoster(
      {
        input: '/in.mp4',
        slug: 's',
        stem: 'a',
        atSeconds: 5
      },
      deps([])
    )
    expect(
      await readFile(
        path.join(publicDir, 'images/s/a.jpg'),
        'utf8'
      )
    ).toBe('new')
  })
})
