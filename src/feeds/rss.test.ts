import { describe, expect, it } from 'vitest'
import {
  FEED_PATH,
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_URL
} from '@/constants'
import type { PostSummary } from '@/posts/loader'
import type { PostMeta } from '@/posts/postFile'
import { rssFeed } from './rss'

const post = (
  slug: string,
  extra: Partial<PostMeta> = {},
  summary?: string
): PostSummary => ({
  meta: {
    slug,
    title: `Title ${slug}`,
    date: '2026-12-04',
    lang: 'en',
    draft: false,
    ...extra
  },
  summary
})

const items = (xml: string) =>
  [...xml.matchAll(/<item>[\s\S]*?<\/item>/g)].map(
    ([match]) => match
  )

describe('rssFeed', () => {
  it('is a complete channel with zero items', () => {
    const xml = rssFeed([])
    expect(
      xml.startsWith(
        '<?xml version="1.0" encoding="UTF-8"?>'
      )
    ).toBe(true)
    expect(xml).toContain('<rss version="2.0"')
    expect(xml).toContain(
      'xmlns:atom="http://www.w3.org/2005/Atom"'
    )
    expect(xml).toContain(
      'xmlns:dc="http://purl.org/dc/elements/1.1/"'
    )
    expect(xml).toContain(`<title>${SITE_NAME}</title>`)
    expect(xml).toContain(`<link>${SITE_URL}/</link>`)
    expect(xml).toContain(
      `<description>${SITE_DESCRIPTION}</description>`
    )
    expect(xml).toContain('<language>en</language>')
    expect(xml).toContain(
      `<atom:link href="${SITE_URL}${FEED_PATH}" rel="self" type="application/rss+xml"/>`
    )
    expect(xml).not.toContain('lastBuildDate')
    expect(items(xml)).toEqual([])
    expect(xml.trimEnd().endsWith('</rss>')).toBe(true)
  })

  it('lists items in input order with absolute URLs', () => {
    const xml = rssFeed([post('newer'), post('older')])
    const [first, second] = items(xml)
    expect(first).toContain(
      `<link>${SITE_URL}/newer</link>`
    )
    expect(first).toContain(
      `<guid isPermaLink="true">${SITE_URL}/newer</guid>`
    )
    expect(first).toContain('<title>Title newer</title>')
    expect(second).toContain(
      `<link>${SITE_URL}/older</link>`
    )
  })

  it('writes pubDate as midnight UTC of the post date', () => {
    expect(items(rssFeed([post('a')]))[0]).toContain(
      '<pubDate>Fri, 04 Dec 2026 00:00:00 GMT</pubDate>'
    )
  })

  it('writes the post language as dc:language', () => {
    const [item] = items(
      rssFeed([post('a', { lang: 'sv' })])
    )
    expect(item).toContain('<dc:language>sv</dc:language>')
  })

  it('escapes markup characters in titles and summaries', () => {
    const [item] = items(
      rssFeed([
        post(
          'a',
          { title: `Q&A <b> "x" 'y'` },
          'Fish & <chips> "salt" \'vinegar\''
        )
      ])
    )
    expect(item).toContain(
      '<title>Q&amp;A &lt;b&gt; &quot;x&quot; &apos;y&apos;</title>'
    )
    expect(item).toContain(
      '<description>Fish &amp; &lt;chips&gt; &quot;salt&quot; &apos;vinegar&apos;</description>'
    )
    expect(item).not.toContain('<b>')
  })

  it('has no description without a summary', () => {
    const [item] = items(rssFeed([post('a')]))
    expect(item).not.toContain('<description>')
  })

  it('drops characters XML 1.0 forbids and keeps tab and newline', () => {
    const [item] = items(
      rssFeed([
        post('a', {
          title:
            'a\u0000b\u0008c\u000bd\u000ce\u001ff\tg\nh'
        })
      ])
    )
    expect(item).toContain('<title>abcdef\tg\nh</title>')
  })
})
