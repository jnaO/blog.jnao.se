import { describe, expect, it } from 'vitest'
import { SLUG_SOURCE } from '../posts/postFile'
import {
  markdownDestination,
  negotiationHeaders
} from './negotiation'

describe('negotiation', () => {
  it('sends Link and Vary headers on /', () => {
    expect(negotiationHeaders()).toStrictEqual([
      {
        source: '/',
        headers: [
          {
            key: 'Link',
            value:
              '</llms.txt>; rel="describedby"; type="text/plain", </sitemap.xml>; rel="describedby"; type="application/xml", </feed.xml>; rel="alternate"; type="application/rss+xml"'
          },
          { key: 'Vary', value: 'Accept' }
        ]
      },
      {
        source: `/:slug(${SLUG_SOURCE})`,
        headers: [{ key: 'Vary', value: 'Accept' }]
      }
    ])
  })
})

describe('markdownDestination', () => {
  const md = 'text/markdown'

  it('maps / and a post path to their index.md', () => {
    expect(markdownDestination('/', md)).toBe('/index.md')
    expect(markdownDestination('/a-post', md)).toBe(
      '/a-post/index.md'
    )
  })

  it('leaves a request that prefers HTML alone', () => {
    expect(
      markdownDestination('/', 'text/html')
    ).toBeUndefined()
    expect(
      markdownDestination(
        '/a-post',
        'text/html, text/markdown;q=0.1'
      )
    ).toBeUndefined()
    expect(
      markdownDestination(
        '/a-post',
        'text/markdown;q=0, text/html'
      )
    ).toBeUndefined()
    expect(markdownDestination('/', null)).toBeUndefined()
  })

  it.each(['/opengraph-image', '/admin'])(
    'leaves the non-post route %s alone',
    (path) => {
      expect(markdownDestination(path, md)).toBeUndefined()
    }
  )

  it('leaves a path that is not slug-shaped alone', () => {
    expect(
      markdownDestination('/robots.txt', md)
    ).toBeUndefined()
    expect(markdownDestination('/a/b', md)).toBeUndefined()
  })
})
