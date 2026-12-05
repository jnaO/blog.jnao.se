import { spawnSync } from 'node:child_process'
import {
  mkdtemp,
  readFile,
  rm,
  writeFile
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { imageSize } from 'image-size'
import {
  afterAll,
  beforeAll,
  describe,
  expect,
  it
} from 'vitest'
import {
  assertPosterTime,
  encodeArgs,
  encodeVideo,
  HdrVideoError,
  maxrateBps,
  outputSize,
  parseProbe,
  posterArgs,
  probeVideo,
  writePoster
} from './encode.ts'

const stream = (extra: object = {}) => ({
  codec_type: 'video',
  width: 1920,
  height: 1080,
  ...extra
})

const probeJson = (
  streams: object[],
  format: object = { duration: '102.5' }
) => ({ streams, format })

describe('parseProbe', () => {
  it('reads size, duration, bitrate and audio', () => {
    expect(
      parseProbe(
        probeJson([
          stream({ bit_rate: '4500000' }),
          { codec_type: 'audio' }
        ])
      )
    ).toEqual({
      width: 1920,
      height: 1080,
      duration: 102.5,
      videoBitrate: 4500000,
      hasAudio: true,
      hdr: false
    })
  })

  it('leaves the bitrate out when unknown and reports no audio', () => {
    const probe = parseProbe(probeJson([stream()]))
    expect(probe.videoBitrate).toBeUndefined()
    expect(probe.hasAudio).toBe(false)
  })

  it('uses the first video stream and ignores data streams', () => {
    const probe = parseProbe(
      probeJson([
        { codec_type: 'data' },
        stream({ width: 1280, height: 720 }),
        stream({ width: 64, height: 64 })
      ])
    )
    expect([probe.width, probe.height]).toEqual([1280, 720])
  })

  it('swaps the size for a 90 or 270 degree rotation', () => {
    for (const rotation of [90, -90, 270]) {
      const probe = parseProbe(
        probeJson([
          stream({
            side_data_list: [
              { side_data_type: 'Display Matrix', rotation }
            ]
          })
        ])
      )
      expect([probe.width, probe.height]).toEqual([
        1080, 1920
      ])
    }
  })

  it('swaps the size for a rotate tag', () => {
    const probe = parseProbe(
      probeJson([stream({ tags: { rotate: '90' } })])
    )
    expect([probe.width, probe.height]).toEqual([
      1080, 1920
    ])
  })

  it('keeps the size for a 180 degree rotation', () => {
    const probe = parseProbe(
      probeJson([
        stream({
          side_data_list: [
            {
              side_data_type: 'Display Matrix',
              rotation: 180
            }
          ]
        })
      ])
    )
    expect([probe.width, probe.height]).toEqual([
      1920, 1080
    ])
  })

  it('flags HDR transfer functions', () => {
    for (const color_transfer of [
      'smpte2084',
      'arib-std-b67'
    ]) {
      expect(
        parseProbe(probeJson([stream({ color_transfer })]))
          .hdr
      ).toBe(true)
    }
    expect(
      parseProbe(
        probeJson([stream({ color_transfer: 'bt709' })])
      ).hdr
    ).toBe(false)
  })

  it('falls back to the stream duration', () => {
    expect(
      parseProbe(
        probeJson([stream({ duration: '13.2' })], {})
      ).duration
    ).toBe(13.2)
  })

  it('skips attached cover art', () => {
    const probe = parseProbe(
      probeJson([
        stream({
          width: 500,
          height: 500,
          disposition: { attached_pic: 1 }
        }),
        stream({ width: 1280, height: 720 })
      ])
    )
    expect([probe.width, probe.height]).toEqual([1280, 720])
  })

  it('throws without a video stream', () => {
    expect(() =>
      parseProbe(probeJson([{ codec_type: 'audio' }]))
    ).toThrow('no video stream')
  })
})

describe('outputSize', () => {
  const cases: [number, number, number, number][] = [
    [1920, 1080, 1920, 1080],
    [3840, 2160, 1920, 1080],
    [1080, 1920, 1080, 1920],
    [2160, 3840, 1080, 1920],
    [640, 640, 640, 640],
    [1278, 720, 1278, 720],
    [1279, 719, 1280, 720],
    [1920, 1920, 1080, 1080]
  ]
  it.each(cases)('%i×%i → %i×%i', (width, height, w, h) => {
    expect(outputSize({ width, height })).toEqual({
      width: w,
      height: h
    })
  })

  it('uses the rotated size', () => {
    const probe = parseProbe(
      probeJson([
        stream({
          width: 3840,
          height: 2160,
          side_data_list: [{ rotation: -90 }]
        })
      ])
    )
    expect(outputSize(probe)).toEqual({
      width: 1080,
      height: 1920
    })
  })
})

describe('maxrateBps', () => {
  const size = (width: number, height: number) => ({
    width,
    height
  })
  it('is 5 Mbit/s above a 720 short edge', () => {
    expect(maxrateBps(size(1920, 1080), undefined)).toBe(
      5_000_000
    )
  })
  it('is 3 Mbit/s at or below a 720 short edge', () => {
    expect(maxrateBps(size(1280, 720), undefined)).toBe(
      3_000_000
    )
    expect(maxrateBps(size(640, 640), undefined)).toBe(
      3_000_000
    )
  })
  it('is capped by a lower source bitrate', () => {
    expect(maxrateBps(size(1920, 1080), 4_500_000)).toBe(
      4_500_000
    )
    expect(maxrateBps(size(1280, 720), 1_200_000)).toBe(
      1_200_000
    )
  })
  it('ignores a higher source bitrate', () => {
    expect(maxrateBps(size(1280, 720), 9_000_000)).toBe(
      3_000_000
    )
  })
})

describe('encodeArgs', () => {
  const probe = {
    width: 1920,
    height: 1080,
    duration: 10,
    videoBitrate: 4_500_000,
    hasAudio: true,
    hdr: false
  }
  const args = encodeArgs(
    '/in/Santa Teresa (1).mp4',
    '/out.mp4',
    probe
  )
  const after = (flag: string) =>
    args[args.indexOf(flag) + 1]

  it('passes the paths as single arguments', () => {
    expect(after('-i')).toBe('/in/Santa Teresa (1).mp4')
    expect(args.at(-1)).toBe('/out.mp4')
  })
  it('maps one video and an optional audio stream, dropping metadata', () => {
    expect(args.join(' ')).toContain(
      '-map 0:V:0 -map 0:a:0?'
    )
    expect(after('-map_metadata')).toBe('-1')
    expect(after('-map_chapters')).toBe('-1')
  })
  it('encodes H.264 High yuv420p and AAC stereo', () => {
    expect(after('-c:v')).toBe('libx264')
    expect(after('-preset')).toBe('slow')
    expect(after('-crf')).toBe('23')
    expect(after('-profile:v')).toBe('high')
    expect(after('-pix_fmt')).toBe('yuv420p')
    expect(after('-c:a')).toBe('aac')
    expect(after('-b:a')).toBe('128k')
    expect(after('-ac')).toBe('2')
  })
  it('caps the rate at the lower of the rule and the source', () => {
    expect(after('-maxrate')).toBe('4500000')
    expect(after('-bufsize')).toBe('9000000')
  })
  it('scales to the output size and puts moov first', () => {
    expect(after('-vf')).toBe('scale=1920:1080')
    expect(after('-movflags')).toBe('+faststart')
  })
  it('reports progress on stdout', () => {
    expect(after('-progress')).toBe('pipe:1')
    expect(args).toContain('-nostats')
  })
})

describe('assertPosterTime', () => {
  it('accepts a time before the end', () => {
    expect(() => assertPosterTime(1, 3)).not.toThrow()
  })
  it('names the length and the time in m:ss', () => {
    expect(() => assertPosterTime(130, 102)).toThrow(
      'The video is 1:42 long, so it has no frame at 2:10.'
    )
  })
  it('does not contradict itself near the end', () => {
    expect(() => assertPosterTime(2.97, 2.97)).toThrow(
      'The video is 0:02.97 long, so it has no frame at 0:02.97.'
    )
    expect(() => assertPosterTime(3, 2.9996)).toThrow(
      'The video is 0:02.999 long, so it has no frame at 0:03.'
    )
  })
  it('is exact for values that are inexact in binary', () => {
    expect(() => assertPosterTime(4.03, 4.03)).toThrow(
      'no frame at 0:04.03.'
    )
    expect(() => assertPosterTime(2, 1.005)).toThrow(
      'The video is 0:01.005 long'
    )
  })
  it('shows h:mm:ss from one hour', () => {
    expect(() => assertPosterTime(4000, 3723)).toThrow(
      'The video is 1:02:03 long, so it has no frame at 1:06:40.'
    )
  })
  it('appends the caller hint', () => {
    expect(() =>
      assertPosterTime(9, 3, 'Pick an earlier time.')
    ).toThrow(/at 0:09\. Pick an earlier time\.$/)
  })
  it('skips the check for an unknown duration', () => {
    expect(() => assertPosterTime(99, 0)).not.toThrow()
  })
})

describe('HdrVideoError', () => {
  it('tells the user what to do', () => {
    expect(new HdrVideoError().message).toMatch(
      /SDR.*again/
    )
  })
})

describe('posterArgs', () => {
  const args = posterArgs('/in.mp4', '/p.jpg', 62.5, {
    width: 1280,
    height: 720
  })
  const after = (flag: string) =>
    args[args.indexOf(flag) + 1]
  it('seeks before the input and writes one JPEG frame', () => {
    expect(args.indexOf('-ss')).toBeLessThan(
      args.indexOf('-i')
    )
    expect(after('-ss')).toBe('62.5')
    expect(after('-frames:v')).toBe('1')
    expect(after('-q:v')).toBe('2')
    expect(after('-vf')).toBe('scale=1280:720')
    expect(args.at(-1)).toBe('/p.jpg')
  })
  it('maps the first video stream that is not cover art', () => {
    expect(after('-map')).toBe('0:V:0')
  })
  it('drops metadata', () => {
    expect(after('-map_metadata')).toBe('-1')
  })
})

const hasFfmpeg =
  spawnSync('ffmpeg', ['-version']).status === 0 &&
  spawnSync('ffprobe', ['-version']).status === 0

const ffmpeg = (args: string[]) => {
  const result = spawnSync('ffmpeg', [
    '-v',
    'error',
    '-y',
    ...args
  ])
  if (result.status !== 0)
    throw new Error(String(result.stderr))
}

const ffprobeJson = (file: string) =>
  JSON.parse(
    String(
      spawnSync('ffprobe', [
        '-v',
        'error',
        '-show_streams',
        '-show_format',
        '-of',
        'json',
        file
      ]).stdout
    )
  ) as {
    streams: {
      codec_type: string
      codec_name: string
      profile?: string
      pix_fmt?: string
      width?: number
      height?: number
      tags?: Record<string, string>
    }[]
    format: { tags?: Record<string, string> }
  }

const topLevelBoxes = async (file: string) => {
  const bytes = await readFile(file)
  const types: string[] = []
  for (let at = 0; at + 8 <= bytes.length; ) {
    let size = bytes.readUInt32BE(at)
    types.push(bytes.toString('latin1', at + 4, at + 8))
    if (size === 1)
      size = Number(bytes.readBigUInt64BE(at + 8))
    if (size === 0) break
    at += size
  }
  return types
}

describe.skipIf(!hasFfmpeg)('encodeVideo (ffmpeg)', () => {
  let dir: string
  let source: string
  let hdrSource: string

  beforeAll(async () => {
    dir = await mkdtemp(path.join(tmpdir(), 'video-test-'))
    const srt = path.join(dir, 'subs.srt')
    await writeFile(
      srt,
      '1\n00:00:00,000 --> 00:00:02,000\nhi\n'
    )
    source = path.join(dir, 'Clip (1).mp4')
    ffmpeg([
      '-f',
      'lavfi',
      '-i',
      'testsrc=duration=3:size=642x362:rate=25',
      '-f',
      'lavfi',
      '-i',
      'sine=frequency=440:duration=3',
      '-i',
      srt,
      '-map',
      '0:v',
      '-map',
      '1:a',
      '-map',
      '2:s',
      '-c:v',
      'libx264',
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'aac',
      '-c:s',
      'mov_text',
      '-metadata',
      'location=+59.3293+018.0686/',
      '-metadata',
      'creation_time=2026-01-02T03:04:05Z',
      source
    ])
    hdrSource = path.join(dir, 'hdr.mp4')
    ffmpeg([
      '-f',
      'lavfi',
      '-i',
      'testsrc=duration=1:size=320x240:rate=25',
      '-c:v',
      'libx264',
      '-pix_fmt',
      'yuv420p',
      '-vf',
      'setparams=color_trc=arib-std-b67',
      hdrSource
    ])
  })

  afterAll(async () => {
    await rm(dir, { recursive: true, force: true })
  })

  it('probes the source', async () => {
    const probe = await probeVideo(source)
    expect(probe.width).toBe(642)
    expect(probe.height).toBe(362)
    expect(probe.hasAudio).toBe(true)
    expect(probe.hdr).toBe(false)
  })

  it('encodes one H.264 High and one AAC stream with no tags', async () => {
    const output = path.join(dir, 'out.mp4')
    const progress: number[] = []
    const result = await encodeVideo(source, output, {
      onProgress: (fraction) => progress.push(fraction)
    })
    const info = ffprobeJson(output)
    expect(info.streams.map((s) => s.codec_type)).toEqual([
      'video',
      'audio'
    ])
    const [video, audio] = info.streams
    expect(video.codec_name).toBe('h264')
    expect(video.profile).toBe('High')
    expect(video.pix_fmt).toBe('yuv420p')
    expect(audio.codec_name).toBe('aac')
    expect([video.width, video.height]).toEqual([642, 362])
    expect(result).toMatchObject({
      width: 642,
      height: 362
    })
    expect(result.duration).toBeCloseTo(3, 0)

    const tags = [
      ...Object.keys(info.format.tags ?? {}),
      ...info.streams.flatMap((s) =>
        Object.keys(s.tags ?? {})
      )
    ]
    expect(tags).not.toContain('location')
    expect(tags).not.toContain('creation_time')

    expect(progress.length).toBeGreaterThan(0)
    expect(Math.max(...progress)).toBe(1)
    expect(Math.min(...progress)).toBeGreaterThanOrEqual(0)

    const boxes = await topLevelBoxes(output)
    expect(boxes.indexOf('moov')).toBeGreaterThanOrEqual(0)
    expect(boxes.indexOf('moov')).toBeLessThan(
      boxes.indexOf('mdat')
    )
  })

  it('writes a poster with the video size', async () => {
    const poster = path.join(dir, 'poster.jpg')
    await writePoster(source, poster, 1, {
      width: 642,
      height: 362
    })
    const size = imageSize(await readFile(poster))
    expect([size.width, size.height]).toEqual([642, 362])
  })

  it('rejects HDR input', async () => {
    await expect(
      encodeVideo(hdrSource, path.join(dir, 'hdr-out.mp4'))
    ).rejects.toBeInstanceOf(HdrVideoError)
  })

  it('fails when the poster time is past the end', async () => {
    await expect(
      writePoster(source, path.join(dir, 'late.jpg'), 99, {
        width: 642,
        height: 362
      })
    ).rejects.toThrow(
      /^ffmpeg could not write a poster frame at 1:39 /
    )
  })

  it('rejects a non-zero exit even when an output file exists', async () => {
    const output = path.join(dir, 'partial.jpg')
    await writeFile(output, 'partial')
    await expect(
      writePoster(
        path.join(dir, 'missing.mp4'),
        output,
        1,
        {
          width: 642,
          height: 362
        }
      )
    ).rejects.toThrow(/exit \d+\)[\s\S]*missing\.mp4/)
  })
})
