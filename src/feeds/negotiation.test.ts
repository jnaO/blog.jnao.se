import { describe, expect, it } from 'vitest'
import { SLUG_SOURCE } from '../posts/postFile'
import {
  negotiationHeaders,
  negotiationRewrites
} from './negotiation'

const markdownRequest = [
  {
    type: 'header',
    key: 'accept',
    value: '.*text/markdown.*'
  }
]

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

  it('rewrites a Markdown request for / to /index.md before files', () => {
    expect(negotiationRewrites()).toStrictEqual({
      beforeFiles: [
        {
          source: '/',
          has: markdownRequest,
          destination: '/index.md'
        },
        {
          source: `/:slug(${SLUG_SOURCE})`,
          has: markdownRequest,
          destination: '/:slug/index.md'
        }
      ]
    })
  })
})
