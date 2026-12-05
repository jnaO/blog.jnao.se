import {
  mkdir,
  mkdtemp,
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
  it,
  vi
} from 'vitest'
import { orientedSize } from './imageDimensions'
import {
  getPost,
  getPostSlugs,
  getPostSummaries,
  getPosts,
  newestFirst
} from './loader'

// Signature and IHDR chunk only; image-size reads no further.
const png = (width: number, height: number) => {
  const header = Buffer.alloc(33)
  Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a
  ]).copy(header, 0)
  header.writeUInt32BE(13, 8)
  header.write('IHDR', 12, 'ascii')
  header.writeUInt32BE(width, 16)
  header.writeUInt32BE(height, 20)
  header.writeUInt8(8, 24)
  header.writeUInt8(2, 25)
  return header
}

let root: string
let postsDir: string
let publicDir: string

const writePost = (
  slug: string,
  frontmatter: string,
  body = 'Body.'
) =>
  writeFile(
    path.join(postsDir, `${slug}.md`),
    `---\n${frontmatter}\n---\n\n${body}\n`
  )

const writeImage = async (
  src: string,
  width: number,
  height: number
) => {
  const file = path.join(publicDir, src)
  await mkdir(path.dirname(file), { recursive: true })
  await writeFile(file, png(width, height))
}

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'posts-'))
  postsDir = path.join(root, 'content', 'posts')
  publicDir = path.join(root, 'public')
  await mkdir(postsDir, { recursive: true })
  await mkdir(publicDir, { recursive: true })
})

afterEach(async () => {
  await rm(root, { recursive: true })
})

const VIDEO_SRC = 'https://media.jnao.se/videos/p/clip.mp4'

describe('getPosts', () => {
  beforeEach(async () => {
    await writePost(
      'older',
      'title: Older\ndate: 2026-01-01'
    )
    await writePost('b-same', 'title: B\ndate: 2026-06-01')
    await writePost('a-same', 'title: A\ndate: 2026-06-01')
    await writePost(
      'draft',
      'title: Draft\ndate: 2026-12-01\ndraft: true'
    )
    await writeFile(path.join(postsDir, 'notes.txt'), 'x')
  })

  it('lists newest first, ties by slug, without drafts', async () => {
    const posts = await getPosts({
      includeDrafts: false,
      postsDir
    })
    expect(posts.map((post) => post.slug)).toEqual([
      'a-same',
      'b-same',
      'older'
    ])
  })

  it('includes drafts when asked', async () => {
    const posts = await getPosts({
      includeDrafts: true,
      postsDir
    })
    expect(posts.map((post) => post.slug)).toEqual([
      'draft',
      'a-same',
      'b-same',
      'older'
    ])
  })

  it.each([
    ['development', true],
    ['production', false],
    ['test', false]
  ])(
    'includes drafts by default when NODE_ENV is %s: %s',
    async (env, included) => {
      vi.stubEnv('NODE_ENV', env)
      try {
        const slugs = (await getPosts({ postsDir })).map(
          (post) => post.slug
        )
        expect(slugs.includes('draft')).toBe(included)
      } finally {
        vi.unstubAllEnvs()
      }
    }
  )

  it('returns slugs for static params', async () => {
    expect(
      await getPostSlugs({ includeDrafts: false, postsDir })
    ).toEqual(['a-same', 'b-same', 'older'])
  })

  it('throws on an invalid file slug', async () => {
    await writePost(
      'Bad_Slug',
      'title: X\ndate: 2026-01-01'
    )
    await expect(
      getPosts({ includeDrafts: false, postsDir })
    ).rejects.toThrow(/Bad_Slug/)
  })
})

describe('getPostSummaries', () => {
  const options = () => ({
    includeDrafts: false,
    postsDir,
    publicDir
  })

  it('lists published posts newest first with a summary', async () => {
    await writePost(
      'old',
      'title: Old\ndate: 2026-01-01\nstandfirst: The standfirst.',
      'The first paragraph.'
    )
    await writePost(
      'new',
      'title: New\ndate: 2026-02-01',
      '## Heading\n\nThe *first* paragraph.\n\nThe second.'
    )
    await writePost(
      'draft',
      'title: Draft\ndate: 2026-03-01\ndraft: true'
    )
    const summaries = await getPostSummaries(options())
    expect(
      summaries.map(({ meta, summary }) => [
        meta.slug,
        summary
      ])
    ).toEqual([
      ['new', 'The first paragraph.'],
      ['old', 'The standfirst.']
    ])
  })

  it('falls back to the excerpt when the standfirst is blank', async () => {
    await writePost(
      'p',
      'title: P\ndate: 2026-01-01\nstandfirst: "  "',
      'The first paragraph.'
    )
    const [{ summary }] = await getPostSummaries(options())
    expect(summary).toBe('The first paragraph.')
  })

  it('has no summary without a standfirst or a paragraph', async () => {
    await writePost(
      'p',
      'title: P\ndate: 2026-01-01',
      '## Only'
    )
    const [{ summary }] = await getPostSummaries(options())
    expect(summary).toBeUndefined()
  })

  it('does not measure images', async () => {
    await writePost(
      'p',
      'title: P\ndate: 2026-01-01\nimage:\n  src: /images/p/none.png\n  alt: X',
      ':::figure\n![Fig](/images/p/none.png)\n:::\n\nText.'
    )
    const [{ meta, summary }] = await getPostSummaries(
      options()
    )
    expect(meta.image).toEqual({
      src: '/images/p/none.png',
      alt: 'X'
    })
    expect(summary).toBe('Text.')
  })

  it('names the post in an unsupported Markdown error', async () => {
    await writePost(
      'p',
      'title: P\ndate: 2026-01-01',
      '# Level one'
    )
    await expect(
      getPostSummaries(options())
    ).rejects.toThrow(/^Post "p": .*heading level 1/)
  })
})

describe('getPost', () => {
  const options = () => ({
    includeDrafts: false,
    postsDir,
    publicDir
  })

  it('returns undefined for an unknown slug', async () => {
    expect(
      await getPost('missing', options())
    ).toBeUndefined()
  })

  it('returns undefined for a slug that is not valid', async () => {
    expect(
      await getPost('../content/posts/x', options())
    ).toBeUndefined()
  })

  it('returns undefined for an excluded draft', async () => {
    await writePost(
      'draft',
      'title: Draft\ndate: 2026-12-01\ndraft: true'
    )
    expect(
      await getPost('draft', options())
    ).toBeUndefined()
    expect(
      (
        await getPost('draft', {
          ...options(),
          includeDrafts: true
        })
      )?.meta.title
    ).toBe('Draft')
  })

  it('fills figure and lead image dimensions', async () => {
    await writeImage('/images/p/lead.png', 40, 30)
    await writeImage('/images/p/fig.png', 12, 34)
    await writePost(
      'p',
      'title: P\ndate: 2026-01-01\nimage:\n  src: /images/p/lead.png\n  alt: Lead',
      'Intro.\n\n:::figure wide\n![Fig](/images/p/fig.png)\nCaption.\n:::'
    )
    const post = await getPost('p', options())
    expect(post?.meta.image).toEqual({
      src: '/images/p/lead.png',
      alt: 'Lead',
      width: 40,
      height: 30
    })
    expect(post?.markdown).toBe(
      'Intro.\n\n:::figure wide\n![Fig](/images/p/fig.png)\nCaption.\n:::'
    )
    expect(post?.doc.content?.[1].attrs).toMatchObject({
      src: '/images/p/fig.png',
      width: 12,
      height: 34
    })
  })

  it('measures a video poster into the video node', async () => {
    await writeImage('/images/p/clip.png', 16, 9)
    await writePost(
      'p',
      'title: P\ndate: 2026-01-01',
      `:::video\n${VIDEO_SRC}\n![Clip](/images/p/clip.png)\n:::`
    )
    const post = await getPost('p', options())
    expect(post?.doc.content?.[0].attrs).toMatchObject({
      poster: '/images/p/clip.png',
      width: 16,
      height: 9
    })
  })

  it.each([
    ['a missing poster', '/images/p/none.png'],
    ['a poster outside public/', '/../outside.png']
  ])(
    'throws on %s, naming slug and poster',
    async (_case, poster) => {
      await writeFile(
        path.join(root, 'outside.png'),
        png(1, 1)
      )
      await writePost(
        'p',
        'title: P\ndate: 2026-01-01',
        `:::video\n${VIDEO_SRC}\n![Clip](${poster})\n:::`
      )
      const load = getPost('p', options())
      await expect(load).rejects.toThrow(/"p"/)
      await expect(load).rejects.toThrow(poster)
    }
  )

  it.each([
    ['a missing image', '/images/p/none.png'],
    ['a ../ path', '/../outside.png'],
    ['a relative path', 'images/p/fig.png'],
    ['a protocol-relative URL', '//example.com/x.png']
  ])(
    'throws on %s, naming slug and src',
    async (_case, src) => {
      // Each rejected src names a file that exists.
      await writeFile(
        path.join(root, 'outside.png'),
        png(1, 1)
      )
      await writeImage('/images/p/fig.png', 1, 1)
      await writeImage('/example.com/x.png', 1, 1)
      await writePost(
        'p',
        'title: P\ndate: 2026-01-01',
        `:::figure\n![Fig](${src})\n:::`
      )
      const load = getPost('p', options())
      await expect(load).rejects.toThrow(/"p"/)
      await expect(load).rejects.toThrow(src)
    }
  )

  it('names the post in an unsupported Markdown error', async () => {
    await writePost(
      'p',
      'title: P\ndate: 2026-01-01',
      '# Level one'
    )
    const load = getPost('p', options())
    await expect(load).rejects.toThrow(/^Post "p": /)
    await expect(load).rejects.toThrow(/heading level 1/)
  })

  it.each([
    ['a percent-encoded space', '/images/p/a%20b.png'],
    [
      'angle brackets around a space',
      '</images/p/a b.png>'
    ],
    ,
    ['a query string', '/images/p/a%20b.png?v=2'],
    ['a fragment', '/images/p/a%20b.png#top']
  ])('measures a src with %s', async (_case, src) => {
    await writeImage('/images/p/a b.png', 7, 9)
    await writePost(
      'p',
      'title: P\ndate: 2026-01-01',
      `:::figure\n![Fig](${src})\n:::`
    )
    const post = await getPost('p', options())
    expect(post?.doc.content?.[0].attrs).toMatchObject({
      width: 7,
      height: 9
    })
  })

  it.each([
    ['an encoded ../', '/%2e%2e/outside.png'],
    ['malformed percent-encoding', '/images/p/100%.png']
  ])('throws on %s', async (_case, src) => {
    await writeFile(
      path.join(root, 'outside.png'),
      png(1, 1)
    )
    await writeImage('/images/p/100%.png', 1, 1)
    await writePost(
      'p',
      'title: P\ndate: 2026-01-01',
      `:::figure\n![Fig](${src})\n:::`
    )
    await expect(getPost('p', options())).rejects.toThrow(
      src
    )
  })

  it('throws on a lead image outside public', async () => {
    await writeFile(
      path.join(root, 'outside.png'),
      png(1, 1)
    )
    await writePost(
      'p',
      'title: P\ndate: 2026-01-01\nimage:\n  src: /../outside.png\n  alt: X'
    )
    await expect(getPost('p', options())).rejects.toThrow(
      '/../outside.png'
    )
  })
})

describe('newestFirst', () => {
  it('orders by date descending, then slug ascending', () => {
    const meta = (slug: string, date: string) => ({
      slug,
      title: slug,
      date,
      lang: 'en',
      draft: false
    })
    expect(
      [
        meta('b', '2026-06-01'),
        meta('old', '2026-01-01'),
        meta('a', '2026-06-01')
      ]
        .sort(newestFirst)
        .map((post) => post.slug)
    ).toEqual(['a', 'b', 'old'])
  })
})

describe('orientedSize', () => {
  it.each([undefined, 1, 2, 3, 4])(
    'keeps width and height for orientation %s',
    (orientation) => {
      expect(
        orientedSize({ width: 3, height: 2, orientation })
      ).toEqual({ width: 3, height: 2 })
    }
  )

  it.each([5, 6, 7, 8])(
    'swaps width and height for orientation %s',
    (orientation) => {
      expect(
        orientedSize({ width: 3, height: 2, orientation })
      ).toEqual({ width: 2, height: 3 })
    }
  )
})
