import { describe, expect, it } from 'vitest'
import {
  isValidSlug,
  type PostMeta,
  parsePostFile,
  serializePostFile
} from './postFile'

const minimal: PostMeta = {
  slug: 'hello',
  title: 'Hello',
  date: '2026-12-04',
  lang: 'en',
  draft: false
}

const full: PostMeta = {
  slug: 'full-post',
  title: 'A "quoted": title',
  standfirst: 'Short: and "sweet".',
  date: '2026-01-31',
  lang: 'sv-SE',
  draft: true,
  image: {
    src: '/images/full-post/lead.jpg',
    alt: 'Lead: "image"',
    caption: 'Caption: with "quotes"'
  }
}

const file = (frontmatter: string, body = 'Body.') =>
  `---\n${frontmatter}\n---\n\n${body}\n`

describe('parsePostFile', () => {
  it('applies defaults for lang and draft', () => {
    expect(
      parsePostFile(
        file('title: Hello\ndate: 2026-12-04'),
        'hello'
      )
    ).toEqual({ meta: minimal, markdown: 'Body.' })
  })

  it('normalises CRLF line endings', () => {
    expect(
      parsePostFile(
        '---\r\ntitle: Hello\r\ndate: 2026-12-04\r\n---\r\n\r\nOne\r\ntwo\r\n',
        'hello'
      )
    ).toEqual({ meta: minimal, markdown: 'One\ntwo' })
  })

  it('strips a leading byte order mark', () => {
    expect(
      parsePostFile(
        `﻿${file('title: Hello\ndate: 2026-12-04')}`,
        'hello'
      )
    ).toEqual({ meta: minimal, markdown: 'Body.' })
  })

  it('allows trailing spaces and tabs on both fences', () => {
    expect(
      parsePostFile(
        '--- \t\ntitle: Hello\ndate: 2026-12-04\n---  \n\nBody.\n',
        'hello'
      )
    ).toEqual({ meta: minimal, markdown: 'Body.' })
  })

  it.each([
    ['missing frontmatter', 'Body only.', /frontmatter/],
    [
      'invalid YAML',
      file('title: [unclosed\ndate: 2026-12-04'),
      /frontmatter is not valid YAML/
    ],
    [
      'a duplicate key',
      file('title: A\ntitle: B\ndate: 2026-12-04'),
      /frontmatter is not valid YAML/
    ],
    ['missing title', file('date: 2026-12-04'), /title/],
    [
      'empty title',
      file("title: ''\ndate: 2026-12-04"),
      /title/
    ],
    ['missing date', file('title: Hello'), /date/],
    [
      'malformed date',
      file('title: Hello\ndate: 4 Dec 2026'),
      /date/
    ],
    [
      'impossible date',
      file('title: Hello\ndate: 2026-02-30'),
      /date/
    ],
    [
      'invalid lang',
      file(
        'title: Hello\ndate: 2026-12-04\nlang: not_a_tag'
      ),
      /lang/
    ],
    [
      'non-boolean draft',
      file('title: Hello\ndate: 2026-12-04\ndraft: yes'),
      /draft/
    ],
    [
      'image without src',
      file(
        'title: Hello\ndate: 2026-12-04\nimage:\n  alt: A'
      ),
      /image\.src/
    ],
    [
      'image without alt',
      file(
        'title: Hello\ndate: 2026-12-04\nimage:\n  src: /a.jpg'
      ),
      /image\.alt/
    ]
  ])(
    'throws on %s, naming the slug',
    (_case, source, field) => {
      expect(() =>
        parsePostFile(source, 'my-post')
      ).toThrow(/my-post/)
      expect(() =>
        parsePostFile(source, 'my-post')
      ).toThrow(field)
    }
  )
})

describe('serializePostFile', () => {
  it('omits defaults and writes the date unquoted', () => {
    expect(serializePostFile(minimal, 'Body.')).toBe(
      file('title: Hello\ndate: 2026-12-04')
    )
  })

  it('writes keys in order', () => {
    const source = serializePostFile(full, 'Body.')
    const keys = source
      .split('\n')
      .filter((line) => /^[a-z]+:/.test(line))
      .map((line) => line.split(':')[0])
    expect(keys).toEqual([
      'title',
      'standfirst',
      'date',
      'lang',
      'draft',
      'image'
    ])
  })

  it('does not fold long values', () => {
    const title = 'word '.repeat(40).trim()
    expect(
      serializePostFile({ ...minimal, title }, 'Body.')
    ).toContain(`title: ${title}\n`)
  })

  it.each([
    ['minimal', minimal],
    ['full', full]
  ])('round-trips a %s post', (_case, meta) => {
    const markdown = 'First.\n\nSecond.'
    expect(
      parsePostFile(
        serializePostFile(meta, markdown),
        meta.slug
      )
    ).toEqual({ meta, markdown })
  })

  it('never writes measured image dimensions', () => {
    const image = full.image as NonNullable<
      PostMeta['image']
    >
    const source = serializePostFile(
      {
        ...full,
        image: { ...image, width: 10, height: 20 }
      },
      'Body.'
    )
    expect(source).not.toMatch(/width|height/)
  })
})

describe('isValidSlug', () => {
  it.each(['a', 'hello-world', 'post-2026', '2026'])(
    'accepts %s',
    (slug) => {
      expect(isValidSlug(slug)).toBe(true)
    }
  )

  it.each([
    'Admin',
    'a--b',
    '-a',
    'a-',
    'a.b',
    'a b',
    '',
    'admin'
  ])('rejects %j', (slug) => {
    expect(isValidSlug(slug)).toBe(false)
  })
})
