import { describe, expect, it } from 'vitest'
import { postMarkdown } from './postMarkdown'

const meta = {
  slug: 'a-post',
  title: 'A post',
  date: '2026-12-04',
  lang: 'en',
  draft: false
}

describe('postMarkdown', () => {
  it('writes title, date line and body', () => {
    expect(postMarkdown(meta, 'Body text.\n')).toBe(
      '# A post\n\n2026-12-04 · https://blog.jnao.se/a-post\n\nBody text.\n'
    )
  })

  it('puts the standfirst in its own paragraph after the title', () => {
    expect(
      postMarkdown(
        { ...meta, standfirst: 'Why.' },
        'Body.\n'
      )
    ).toBe(
      '# A post\n\nWhy.\n\n2026-12-04 · https://blog.jnao.se/a-post\n\nBody.\n'
    )
  })

  it('passes the body through byte for byte', () => {
    const body =
      ':::figure wide\n![Alt](/images/a/b.jpg)\nCaption\n:::\n\n* * *\n\n  trailing  \n'
    expect(
      postMarkdown(meta, body).endsWith(`\n\n${body}`)
    ).toBe(true)
  })

  it('escapes Markdown in the title heading', () => {
    expect(
      postMarkdown(
        { ...meta, title: 'A [post] *x*' },
        'B\n'
      )
    ).toMatch(/^# A \\\[post\\\] \\\*x\\\*\n/)
  })

  it('trims the standfirst and omits a blank one', () => {
    expect(
      postMarkdown(
        { ...meta, standfirst: '  Why.  ' },
        'B\n'
      )
    ).toContain('# A post\n\nWhy.\n\n2026')
    expect(
      postMarkdown({ ...meta, standfirst: '   ' }, 'B\n')
    ).toBe(postMarkdown(meta, 'B\n'))
  })
})
