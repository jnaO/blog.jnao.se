import { describe, expect, it } from 'vitest'
import type { PostSummary } from '@/posts/loader'
import { siteSummary } from './siteSummary'

const post = (
  slug: string,
  summary?: string
): PostSummary => ({
  meta: {
    slug,
    title: `Title ${slug}`,
    date: '2026-12-04',
    lang: 'en',
    draft: false
  },
  summary
})

describe('siteSummary', () => {
  it('says there are no posts yet', () => {
    expect(siteSummary([])).toBe(
      [
        '# blog.jnao.se',
        '',
        '> A blog by jnaO',
        '',
        '## Posts',
        '',
        'No posts yet.',
        '',
        '## Elsewhere',
        '',
        '- [RSS feed](https://blog.jnao.se/feed.xml)',
        '- [jnaO](https://jnao.se)',
        ''
      ].join('\n')
    )
  })

  it('lists posts in order with absolute URLs, summaries and ISO dates', () => {
    const text = siteSummary([
      post('newer', 'About it.'),
      post('older')
    ])
    expect(text).toContain(
      '- [Title newer](https://blog.jnao.se/newer): About it. (2026-12-04)\n- [Title older](https://blog.jnao.se/older) (2026-12-04)\n'
    )
    expect(text).not.toContain('No posts yet.')
    expect(text.endsWith('jnao.se)\n')).toBe(true)
    expect(text.endsWith('\n\n')).toBe(false)
  })

  it('escapes Markdown in a title used as link text', () => {
    const text = siteSummary([
      {
        ...post('a'),
        meta: { ...post('a').meta, title: '[x](y) *z*' }
      }
    ])
    expect(text).toContain(
      '- [\\[x\\]\\(y\\) \\*z\\*](https://blog.jnao.se/a)'
    )
  })
})
