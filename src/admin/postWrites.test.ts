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
import { getPost } from '@/posts/loader'
import { serializePostFile } from '@/posts/postFile'
import {
  createPost,
  localDate,
  MAX_SLUG_LENGTH,
  savePost,
  slugFromTitle,
  slugify
} from './postWrites'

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

const postFile = (slug: string) =>
  path.join(postsDir, `${slug}.md`)

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'admin-'))
  postsDir = path.join(root, 'content', 'posts')
  publicDir = path.join(root, 'public')
  await mkdir(postsDir, { recursive: true })
  await mkdir(path.join(publicDir, 'images', 'trip'), {
    recursive: true
  })
  await writeFile(
    path.join(publicDir, 'images', 'trip', 'a.png'),
    png(40, 30)
  )
})

afterEach(async () => {
  await rm(root, { recursive: true })
})

describe('slugFromTitle', () => {
  it.each([
    ['Åre i maj!', 'are-i-maj'],
    ['  Hello,   World  ', 'hello-world'],
    ['Café Crème 2026', 'cafe-creme-2026'],
    ['ﬁne', 'fine'],
    ['Straße', 'strasse'],
    ['STRAẞE', 'strasse'],
    ['Smørrebrød på Ærø', 'smorrebrod-pa-aero'],
    ['Łódź', 'lodz'],
    ['Đakovo', 'dakovo'],
    ['Þórsmörk', 'thorsmork'],
    ['þ Ø Ł Đ æ', 'th-o-l-d-ae']
  ])('turns %j into %j', (title, slug) => {
    expect(slugFromTitle(title)).toBe(slug)
  })

  it.each(['Admin', '!!!', '', '   ', '日本語'])(
    'gives no slug for %j',
    (title) => {
      expect(slugFromTitle(title)).toBeUndefined()
    }
  )
})

describe('slug length', () => {
  it('is capped at MAX_SLUG_LENGTH', () => {
    expect(MAX_SLUG_LENGTH).toBe(80)
    const slug = slugFromTitle('word '.repeat(100))
    expect(slug?.length).toBeLessThanOrEqual(
      MAX_SLUG_LENGTH
    )
  })

  it('cuts at the last hyphen within the cap', () => {
    const title = `${'a'.repeat(70)} ${'b'.repeat(20)}`
    expect(slugFromTitle(title)).toBe('a'.repeat(70))
  })

  it('cuts a single long word at the cap', () => {
    expect(slugFromTitle('x'.repeat(300))).toBe(
      'x'.repeat(80)
    )
  })

  it('keeps a slug of exactly the cap', () => {
    const title = `${'a'.repeat(39)} ${'b'.repeat(40)}`
    expect(slugFromTitle(title)).toBe(
      `${'a'.repeat(39)}-${'b'.repeat(40)}`
    )
  })
})

describe('slugify', () => {
  it('does not reserve admin', () => {
    expect(slugify('Admin')).toBe('admin')
    expect(slugFromTitle('Admin')).toBeUndefined()
  })

  it('gives an empty string for no letters or numbers', () => {
    expect(slugify('!!!')).toBe('')
  })
})

describe('localDate', () => {
  it('formats the local calendar date', () => {
    expect(localDate(new Date(2026, 0, 5, 23, 59))).toBe(
      '2026-01-05'
    )
  })
})

describe('createPost', () => {
  const options = () => ({ postsDir, today: '2026-12-05' })

  it('writes a draft dated today with an empty body', async () => {
    expect(
      await createPost('Åre i maj', options())
    ).toEqual({ ok: true, slug: 'are-i-maj' })
    expect(
      await readFile(postFile('are-i-maj'), 'utf8')
    ).toBe(
      '---\ntitle: Åre i maj\ndate: 2026-12-05\ndraft: true\n---\n\n\n'
    )
  })

  it('creates a post the loader reads with drafts included', async () => {
    await createPost('New one', options())
    const post = await getPost('new-one', {
      includeDrafts: true,
      postsDir,
      publicDir
    })
    expect(post?.meta).toEqual({
      slug: 'new-one',
      title: 'New one',
      date: '2026-12-05',
      lang: 'en',
      draft: true
    })
  })

  it('trims the title', async () => {
    await createPost('  Spaced  ', options())
    expect(
      await readFile(postFile('spaced'), 'utf8')
    ).toContain('title: Spaced\n')
  })

  it('never overwrites an existing post', async () => {
    await writeFile(postFile('taken'), 'original')
    expect(await createPost('Taken', options())).toEqual({
      ok: false,
      error: 'exists',
      slug: 'taken'
    })
    expect(await readFile(postFile('taken'), 'utf8')).toBe(
      'original'
    )
  })

  it('creates and saves a post with a very long title', async () => {
    const title = `${'Long words here '.repeat(40)}end`
    const created = await createPost(title, options())
    expect(created.ok).toBe(true)
    const { slug } = created as { slug: string }
    expect(slug.length).toBeLessThanOrEqual(80)
    expect(
      await savePost(
        slug,
        {
          meta: { title, date: '2026-12-05', draft: true },
          markdown: 'Body.'
        },
        { postsDir, publicDir }
      )
    ).toEqual({ ok: true })
  })

  it.each(['Admin', '!!!'])(
    'rejects %j without writing',
    async (title) => {
      expect(await createPost(title, options())).toEqual({
        ok: false,
        error: 'invalid-title'
      })
      expect(await readdir(postsDir)).toEqual([])
    }
  )
})

describe('savePost', () => {
  const options = () => ({ postsDir, publicDir })
  const meta = {
    title: 'Trip',
    date: '2026-12-01',
    lang: 'en',
    draft: true
  }

  beforeEach(async () => {
    await writeFile(
      postFile('trip'),
      '---\ntitle: Old\ndate: 2026-11-01\ndraft: true\n---\n\nOld body.\n'
    )
  })

  const save = (input: unknown, slug = 'trip') =>
    savePost(slug, input, options())

  const expectInvalid = async (
    input: unknown,
    message: RegExp
  ) => {
    const before = await readFile(postFile('trip'), 'utf8')
    const result = await save(input)
    expect(result).toEqual({
      ok: false,
      error: 'invalid',
      message: expect.stringMatching(message)
    })
    expect(await readFile(postFile('trip'), 'utf8')).toBe(
      before
    )
  }

  it('writes the canonical form and round-trips', async () => {
    const markdown =
      'Hello *there*.\r\n\r\n:::figure wide\n![Alt](/images/trip/a.png)\nCaption.\n:::\n\n\n'
    expect(
      await save({
        meta: {
          ...meta,
          slug: 'ignored',
          standfirst: 'Short.',
          image: { src: '/images/trip/a.png', alt: 'Lead' },
          extra: 'dropped'
        },
        markdown
      })
    ).toEqual({ ok: true })
    const written = await readFile(postFile('trip'), 'utf8')
    expect(written).toBe(
      serializePostFile(
        {
          slug: 'trip',
          title: 'Trip',
          standfirst: 'Short.',
          date: '2026-12-01',
          lang: 'en',
          draft: true,
          image: { src: '/images/trip/a.png', alt: 'Lead' }
        },
        'Hello *there*.\n\n:::figure wide\n![Alt](/images/trip/a.png)\nCaption.\n:::'
      )
    )
    expect(written).not.toContain('extra')
    const post = await getPost('trip', {
      includeDrafts: true,
      postsDir,
      publicDir
    })
    expect(post?.meta.title).toBe('Trip')
    expect(post?.meta.image?.width).toBe(40)
  })

  it('leaves no temporary file behind', async () => {
    await save({ meta, markdown: 'Body.' })
    await save({ meta, markdown: '```\ncode\n```' })
    expect(await readdir(postsDir)).toEqual(['trip.md'])
  })

  it('rejects unsupported Markdown', async () => {
    await expectInvalid(
      { meta, markdown: '```\ncode\n```' },
      /^Post "trip": .*code block/i
    )
  })

  it('rejects a broken footnote', async () => {
    await expectInvalid(
      { meta, markdown: 'Text.[^1]' },
      /^Post "trip": .*1/
    )
  })

  it('rejects a bad date', async () => {
    await expectInvalid(
      {
        meta: { ...meta, date: '2026-02-30' },
        markdown: ''
      },
      /^Post "trip": date must be a YYYY-MM-DD date$/
    )
  })

  it('rejects a missing title', async () => {
    await expectInvalid(
      { meta: { ...meta, title: ' ' }, markdown: '' },
      /^Post "trip": title is required$/
    )
  })

  it('rejects a draft flag that is not a boolean', async () => {
    await expectInvalid(
      { meta: { ...meta, draft: 'false' }, markdown: '' },
      /^Post "trip": draft must be true or false$/
    )
  })

  it('rejects a missing image', async () => {
    await expectInvalid(
      {
        meta,
        markdown:
          ':::figure\n![Alt](/images/trip/missing.png)\n:::'
      },
      /^Post "trip": image \/images\/trip\/missing\.png/
    )
  })

  it('rejects an image outside public', async () => {
    await expectInvalid(
      {
        meta: {
          ...meta,
          image: { src: '/../../etc/passwd', alt: '' }
        },
        markdown: ''
      },
      /^Post "trip": image /
    )
  })

  it.each([
    null,
    'text',
    [],
    {},
    { meta: null, markdown: '' },
    { meta: [], markdown: '' },
    { meta, markdown: 5 },
    { meta }
  ])('rejects the malformed input %j', async (input) => {
    await expectInvalid(input, /./)
  })

  it('never writes through a slug that leaves the posts directory', async () => {
    const outside = path.join(root, 'content', 'outside.md')
    await writeFile(outside, 'original')
    expect(
      await save({ meta, markdown: 'Body.' }, '../outside')
    ).toEqual({ ok: false, error: 'not-found' })
    expect(await readFile(outside, 'utf8')).toBe('original')
  })

  it.each([
    'missing',
    'a'.repeat(300),
    'admin',
    '../trip',
    'Trip',
    'trip.md'
  ])('treats slug %j as not found', async (slug) => {
    expect(
      await save({ meta, markdown: 'Body.' }, slug)
    ).toEqual({ ok: false, error: 'not-found' })
    expect(await readdir(postsDir)).toEqual(['trip.md'])
  })
})
