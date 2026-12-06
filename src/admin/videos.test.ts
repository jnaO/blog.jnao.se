import {
  mkdtemp,
  readFile,
  rm,
  stat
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
  INSERT_HINT,
  MAX_VIDEO_BYTES,
  ndjsonResponse,
  percentSender,
  receiveVideo,
  VIDEO_COPY,
  type VideoEvent,
  VideoTooLargeError,
  videoErrorCopy,
  videoStem
} from './videos'

const chunks = (...parts: number[]) =>
  new ReadableStream<Uint8Array>({
    start(controller) {
      for (const size of parts)
        controller.enqueue(new Uint8Array(size).fill(7))
      controller.close()
    }
  })

const lines = async (response: Response) =>
  (await response.text())
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line))

const spawnMissing = (command: string) =>
  Object.assign(new Error(`spawn ${command} ENOENT`), {
    code: 'ENOENT',
    path: command,
    syscall: `spawn ${command}`
  })

const commandError = (message: string) =>
  Object.assign(new Error(message), {
    name: 'CommandError'
  })

describe('MAX_VIDEO_BYTES', () => {
  it('is 4 GiB, named in the too-large copy', () => {
    expect(MAX_VIDEO_BYTES).toBe(4 * 1024 ** 3)
    expect(VIDEO_COPY.tooLarge).toBe(
      'This clip is over 4 GB. Export a smaller copy.'
    )
  })
})

describe('INSERT_HINT', () => {
  it('asks for a clip longer than a second', () => {
    expect(INSERT_HINT).toBe(
      'Insert a clip longer than a second.'
    )
  })
})

describe('videoStem', () => {
  it.each([
    ['Santa Teresa (1).MOV', 'santa-teresa-1'],
    ['punka.mp4', 'punka'],
    ['Ærø.mov', 'aero'],
    ['.mp4', 'mp4'],
    ['', 'video'],
    ['—.mov', 'video'],
    ['no-extension', 'no-extension']
  ])('names %j %j', (name, stem) => {
    expect(videoStem(name)).toBe(stem)
  })
})

describe('receiveVideo', () => {
  let dir: string
  beforeEach(async () => {
    dir = await mkdtemp(path.join(tmpdir(), 'receive-'))
  })
  afterEach(async () => {
    await rm(dir, { recursive: true, force: true })
  })

  it('writes the body to the file and returns its size', async () => {
    const file = path.join(dir, 'original')
    expect(await receiveVideo(chunks(3, 4), file, 10)).toBe(
      7
    )
    expect([...(await readFile(file))]).toEqual(
      Array(7).fill(7)
    )
  })

  it('writes an empty file for no body', async () => {
    const file = path.join(dir, 'original')
    expect(await receiveVideo(null, file, 10)).toBe(0)
    expect((await stat(file)).size).toBe(0)
  })

  it('throws VideoTooLargeError past the cap, without reading on', async () => {
    let pulled = 0
    const endless = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulled++
        controller.enqueue(new Uint8Array(4))
      }
    })
    await expect(
      receiveVideo(endless, path.join(dir, 'original'), 10)
    ).rejects.toBeInstanceOf(VideoTooLargeError)
    expect(pulled).toBeLessThan(10)
  })

  it('takes exactly the cap', async () => {
    const file = path.join(dir, 'original')
    expect(await receiveVideo(chunks(5, 5), file, 10)).toBe(
      10
    )
  })
})

describe('percentSender', () => {
  it('sends the progress only when the whole percent changes', () => {
    const sent: VideoEvent[] = []
    const send = percentSender((event) => sent.push(event))
    for (const fraction of [
      0, 0.001, 0.004, 0.011, 0.5, 0.505, 1
    ])
      send(fraction)
    expect(sent).toEqual([
      { progress: 0 },
      { progress: 0.01 },
      { progress: 0.5 },
      { progress: 1 }
    ])
  })
})

describe('ndjsonResponse', () => {
  it('streams one JSON object per line, uncompressed and uncached', async () => {
    const response = ndjsonResponse(async (send) => {
      send({ step: 'poster' })
      send({ progress: 0.42 })
      send({ error: 'Nope.' })
    })
    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe(
      'application/x-ndjson; charset=utf-8'
    )
    expect(response.headers.get('cache-control')).toBe(
      'no-cache, no-transform'
    )
    expect(await lines(response)).toEqual([
      { step: 'poster' },
      { progress: 0.42 },
      { error: 'Nope.' }
    ])
  })

  it('sends each line as it happens', async () => {
    let finish = () => undefined as void
    const done = new Promise<void>((resolve) => {
      finish = resolve
    })
    const response = ndjsonResponse(async (send) => {
      send({ step: 'encode' })
      await done
    })
    const reader = (
      response.body as ReadableStream<Uint8Array>
    ).getReader()
    const first = await reader.read()
    expect(new TextDecoder().decode(first.value)).toBe(
      '{"step":"encode"}\n'
    )
    finish()
    expect((await reader.read()).done).toBe(true)
  })

  it('keeps running after the client goes away', async () => {
    let sentAfterCancel = false
    let release = () => undefined as void
    const cancelled = new Promise<void>((resolve) => {
      release = resolve
    })
    const finished = new Promise<void>((resolve) => {
      const response = ndjsonResponse(async (send) => {
        await cancelled
        send({ step: 'upload' })
        sentAfterCancel = true
        resolve()
      })
      ;(response.body as ReadableStream).cancel()
      release()
    })
    await finished
    expect(sentAfterCancel).toBe(true)
  })
})

describe('videoErrorCopy', () => {
  it('tells the author to export an SDR copy of an HDR clip', () => {
    const hdr = Object.assign(new Error('HDR'), {
      name: 'HdrVideoError'
    })
    expect(videoErrorCopy(hdr, 'insert')).toBe(
      "This clip is HDR video, which can't be published here. Export an SDR (standard dynamic range) copy and insert that."
    )
  })

  it.each([
    new Error('The file has no video stream'),
    commandError('ffprobe exited with code 1: Invalid data')
  ])(
    'says a file that is not a video must be MP4 or MOV: %s',
    (error) => {
      expect(videoErrorCopy(error, 'insert')).toBe(
        "This file isn't a video ffmpeg can read. Use an MP4 or MOV file."
      )
    }
  )

  it.each(['ffmpeg', 'ffprobe'])(
    'says how to install ffmpeg when %s is missing',
    (command) => {
      expect(
        videoErrorCopy(spawnMissing(command), 'insert')
      ).toBe(
        "ffmpeg isn't installed. Install it with Homebrew (brew install ffmpeg) and restart next dev."
      )
    }
  )

  it('says how to install the AWS CLI when aws is missing', () => {
    expect(
      videoErrorCopy(spawnMissing('aws'), 'insert')
    ).toBe(
      "The AWS CLI isn't installed. Install it with Homebrew (brew install awscli) and restart next dev."
    )
  })

  it.each([
    [
      'Missing environment variable: R2_BUCKET',
      'Add R2_BUCKET to .env.local and restart next dev.'
    ],
    [
      'Missing environment variables: R2_BUCKET, R2_ACCOUNT_ID',
      'Add R2_BUCKET and R2_ACCOUNT_ID to .env.local and restart next dev.'
    ],
    [
      'Missing environment variables: R2_ACCOUNT_ID, R2_BUCKET, R2_ACCESS_KEY_ID',
      'Add R2_ACCOUNT_ID, R2_BUCKET and R2_ACCESS_KEY_ID to .env.local and restart next dev.'
    ]
  ])(
    'names the missing R2 variables: %s',
    (message, copy) => {
      expect(
        videoErrorCopy(new Error(message), 'insert')
      ).toBe(copy)
    }
  )

  it('says an encoded clip failed to upload', () => {
    expect(
      videoErrorCopy(
        commandError('aws s3 cp exited with code 1: x'),
        'insert'
      )
    ).toBe(
      "The clip was encoded but couldn't be uploaded to media.jnao.se. Check your connection and try again."
    )
  })

  it('says media.jnao.se could not be reached for the name check', () => {
    expect(
      videoErrorCopy(
        commandError(
          'aws s3api head-object exited with code 255: x'
        ),
        'insert'
      )
    ).toBe(
      "Couldn't reach media.jnao.se to check the clip's name. Check your connection and the R2 keys in .env.local, then try again."
    )
  })

  it('says ffmpeg could not encode the clip', () => {
    expect(
      videoErrorCopy(
        commandError('ffmpeg exited with code 1: x'),
        'insert'
      )
    ).toBe(
      "ffmpeg couldn't encode this clip. Export it again as an MP4 or MOV file and insert that."
    )
  })

  it('says ffmpeg could not encode a clip whose poster frame failed on insert', () => {
    expect(
      videoErrorCopy(
        new Error(
          'ffmpeg could not write a poster frame at 0:01 from /tmp/x (exit 1): y'
        ),
        'insert'
      )
    ).toBe(
      "ffmpeg couldn't encode this clip. Export it again as an MP4 or MOV file and insert that."
    )
  })

  it.each([new Error('No frame at 0:01 in /tmp/x')])(
    'says an inserted clip is too short for a poster frame: %s',
    (error) => {
      expect(videoErrorCopy(error, 'insert')).toBe(
        'This clip is too short to take a poster frame from. Insert a clip longer than a second.'
      )
    }
  )

  it('says a clip whose poster name was taken during the upload can be inserted again', () => {
    const error = new Error(
      'The video is uploaded to https://media.jnao.se/videos/p/a.mp4, but /images/p/a.jpg was created meanwhile, so its poster was not saved. Run pnpm video again to publish under the next free name.',
      {
        cause: Object.assign(new Error('exists'), {
          code: 'EEXIST'
        })
      }
    )
    expect(videoErrorCopy(error, 'insert')).toBe(
      'The clip is uploaded to https://media.jnao.se/videos/p/a.mp4, but another clip took its poster name meanwhile. Insert the clip again; it will be published under the next free name.'
    )
  })

  it('says how to recover when the poster could not be written after the upload', () => {
    const error = new Error(
      'The video is uploaded to https://media.jnao.se/videos/p/a.mp4, but its poster could not be saved (ENOSPC). Run `pnpm video poster /tmp/video-insert-x/original p a 1` to write it.',
      {
        cause: Object.assign(new Error('full'), {
          code: 'ENOSPC'
        })
      }
    )
    const copy = videoErrorCopy(error, 'insert')
    expect(copy).toBe(
      "The clip is uploaded to https://media.jnao.se/videos/p/a.mp4, but its poster couldn't be saved. Check that the disk has space, then insert the clip again."
    )
    expect(copy).not.toContain('pnpm')
  })

  it('says the published video could not be read for a new poster', () => {
    expect(
      videoErrorCopy(
        commandError('ffprobe exited with code 1: x'),
        'poster'
      )
    ).toBe(
      "Couldn't read the video from media.jnao.se. Check your connection and try again."
    )
  })

  it.each([
    new Error(
      'ffmpeg could not write a poster frame at 0:09 from https://x (exit 1): y'
    ),
    new Error('No frame at 0:09 in https://x')
  ])(
    'says no poster frame could be made at that time: %s',
    (error) => {
      expect(videoErrorCopy(error, 'poster')).toBe(
        "Couldn't make a poster frame at that time. Check your connection, or pick an earlier poster time."
      )
    }
  )

  it('passes any other message through', () => {
    expect(
      videoErrorCopy(
        new Error(
          'The video is 0:10 long, so it has no frame at 0:12. Pick an earlier poster time.'
        ),
        'poster'
      )
    ).toBe(
      'The video is 0:10 long, so it has no frame at 0:12. Pick an earlier poster time.'
    )
    expect(videoErrorCopy('odd', 'insert')).toBe('odd')
  })
})
