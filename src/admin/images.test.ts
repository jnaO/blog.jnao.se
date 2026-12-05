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
import sharp from 'sharp'
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it
} from 'vitest'
import { MAX_EDGE, saveUpload } from './images'

let root: string
let postsDir: string
let publicDir: string

const blank = (width: number, height: number) =>
  sharp({
    create: {
      width,
      height,
      channels: 3,
      background: { r: 200, g: 120, b: 40 }
    }
  })

const jpeg = (width: number, height: number) =>
  blank(width, height).jpeg().toBuffer()

const upload = (
  name: string,
  bytes: Buffer,
  slug = 'trip'
) =>
  saveUpload(slug, { name, bytes }, { postsDir, publicDir })

const imagesDir = () =>
  path.join(publicDir, 'images', 'trip')

const filesUnder = async (dir: string): Promise<string[]> =>
  (
    await readdir(dir, {
      recursive: true,
      withFileTypes: true
    })
  )
    .filter((entry) => entry.isFile())
    .map((entry) =>
      path.relative(
        root,
        path.join(entry.parentPath, entry.name)
      )
    )
    .sort()

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'uploads-'))
  postsDir = path.join(root, 'content', 'posts')
  publicDir = path.join(root, 'public')
  await mkdir(postsDir, { recursive: true })
  await mkdir(publicDir, { recursive: true })
  await writeFile(
    path.join(postsDir, 'trip.md'),
    '---\ntitle: Trip\ndate: 2026-12-01\n---\n\nBody.\n'
  )
})

afterEach(async () => {
  await rm(root, { recursive: true })
})

describe('saveUpload', () => {
  it('fits a large JPEG inside MAX_EDGE', async () => {
    expect(MAX_EDGE).toBe(2400)
    const result = await upload(
      'Big.jpg',
      await jpeg(4000, 3000)
    )
    expect(result).toEqual({
      ok: true,
      src: '/images/trip/big.jpg',
      width: 2400,
      height: 1800
    })
    const written = await sharp(
      path.join(imagesDir(), 'big.jpg')
    ).metadata()
    expect([
      written.format,
      written.width,
      written.height
    ]).toEqual(['jpeg', 2400, 1800])
  })

  it('fits a tall image by its height', async () => {
    const result = await upload(
      't.jpg',
      await jpeg(1000, 3000)
    )
    expect(result).toMatchObject({
      width: 800,
      height: 2400
    })
  })

  it('never enlarges a small image', async () => {
    const result = await upload(
      'small.jpg',
      await jpeg(800, 600)
    )
    expect(result).toMatchObject({
      width: 800,
      height: 600
    })
  })

  it('bakes in EXIF orientation 6', async () => {
    const rotated = await blank(40, 20)
      .withMetadata({ orientation: 6 })
      .jpeg()
      .toBuffer()
    expect(
      (await sharp(rotated).metadata()).orientation
    ).toBe(6)
    const result = await upload('r.jpg', rotated)
    expect(result).toMatchObject({ width: 20, height: 40 })
    const written = await sharp(
      path.join(imagesDir(), 'r.jpg')
    ).metadata()
    expect([written.width, written.height]).toEqual([
      20, 40
    ])
    expect(written.orientation).toBeUndefined()
  })

  it('strips EXIF, GPS included', async () => {
    const tagged = await blank(60, 40)
      .withExif({
        IFD0: { Copyright: 'Owner' },
        IFD3: {
          GPSLatitudeRef: 'N',
          GPSLatitude: '59/1 19/1 0/1'
        }
      })
      .jpeg()
      .toBuffer()
    const exif = (await sharp(tagged).metadata()).exif
    // 0x8825 is the GPS IFD pointer tag.
    const gpsPointer = [
      Buffer.from([0x88, 0x25]),
      Buffer.from([0x25, 0x88])
    ]
    expect(
      gpsPointer.some((tag) => exif?.includes(tag))
    ).toBe(true)
    expect(exif?.toString('latin1')).toContain('Owner')
    await upload('gps.jpg', tagged)
    const bytes = await readFile(
      path.join(imagesDir(), 'gps.jpg')
    )
    expect(
      (await sharp(bytes).metadata()).exif
    ).toBeUndefined()
    expect(bytes.toString('latin1')).not.toContain('Owner')
    expect(bytes.toString('latin1')).not.toContain('Exif')
  })

  it.each([
    ['png', 'png', '.png'],
    ['webp', 'webp', '.webp']
  ] as const)(
    'keeps a %s a %s',
    async (format, expected, ext) => {
      const bytes = await blank(30, 20)
        .toFormat(format)
        .toBuffer()
      const result = await upload(`pic.${format}`, bytes)
      expect(result).toMatchObject({
        ok: true,
        src: `/images/trip/pic${ext}`
      })
      const written = await sharp(
        path.join(imagesDir(), `pic${ext}`)
      ).metadata()
      expect(written.format).toBe(expected)
    }
  )

  it('names the file by its format, not its client extension', async () => {
    const result = await upload(
      'photo.png',
      await jpeg(10, 10)
    )
    expect(result).toMatchObject({
      src: '/images/trip/photo.jpg'
    })
  })

  it.each([
    ['Åre Sunset.JPG', 'are-sunset.jpg'],
    ['!!!.jpg', 'image.jpg'],
    ['', 'image.jpg'],
    ['noextension', 'noextension.jpg'],
    ['../../../../evil.jpg', 'evil.jpg'],
    ['a/b\\c.d.jpg', 'a-b-c-d.jpg'],
    ['admin.png', 'admin.jpg'],
    ['Straße.jpg', 'strasse.jpg'],
    [`${'y'.repeat(300)}.jpg`, `${'y'.repeat(80)}.jpg`]
  ])('names upload %j %s', async (name, file) => {
    const result = await upload(name, await jpeg(10, 10))
    expect(result).toMatchObject({
      src: `/images/trip/${file}`
    })
  })

  it('adds -2, -3 after a name collision', async () => {
    const bytes = await jpeg(10, 10)
    const srcs = []
    for (let i = 0; i < 3; i++) {
      srcs.push(
        (
          (await upload('Photo.jpg', bytes)) as {
            src: string
          }
        ).src
      )
    }
    expect(srcs).toEqual([
      '/images/trip/photo.jpg',
      '/images/trip/photo-2.jpg',
      '/images/trip/photo-3.jpg'
    ])
  })

  it('never overwrites an existing file', async () => {
    await mkdir(imagesDir(), { recursive: true })
    await writeFile(
      path.join(imagesDir(), 'photo.jpg'),
      'original'
    )
    await upload('photo.jpg', await jpeg(10, 10))
    expect(
      await readFile(
        path.join(imagesDir(), 'photo.jpg'),
        'utf8'
      )
    ).toBe('original')
  })

  it('writes nothing outside public/images/<slug>/', async () => {
    const bytes = await jpeg(10, 10)
    await upload('../../../../evil.jpg', bytes)
    await upload('..\\..\\evil2.png', bytes)
    expect(await filesUnder(root)).toEqual([
      'content/posts/trip.md',
      'public/images/trip/evil.jpg',
      'public/images/trip/evil2.jpg'
    ])
  })

  it.each([
    ['a GIF', () => blank(10, 10).gif().toBuffer()],
    ['a TIFF', () => blank(10, 10).tiff().toBuffer()],
    [
      'an SVG',
      async () =>
        Buffer.from(
          '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>'
        )
    ],
    [
      'random bytes',
      async () => Buffer.from('not an image')
    ],
    ['an empty file', async () => Buffer.alloc(0)]
  ])('rejects %s', async (_label, make) => {
    expect(await upload('x.jpg', await make())).toEqual({
      ok: false,
      error: 'unsupported'
    })
    expect(await filesUnder(publicDir)).toEqual([])
  })

  it.each(['missing', 'admin', '../trip', 'Trip'])(
    'rejects slug %j as not found',
    async (slug) => {
      expect(
        await upload('x.jpg', await jpeg(10, 10), slug)
      ).toEqual({ ok: false, error: 'not-found' })
      expect(await filesUnder(publicDir)).toEqual([])
    }
  )
})
