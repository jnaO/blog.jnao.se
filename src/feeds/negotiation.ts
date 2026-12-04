import { FEED_PATH } from '../constants'

const MARKDOWN_REQUEST = [
  {
    type: 'header' as const,
    key: 'accept',
    value: '.*text/markdown.*'
  }
]

const FRONT_PAGE_LINK = [
  '</llms.txt>; rel="describedby"; type="text/plain"',
  '</sitemap.xml>; rel="describedby"; type="application/xml"',
  `<${FEED_PATH}>; rel="alternate"; type="application/rss+xml"`
].join(', ')

export const negotiationHeaders = () => [
  {
    source: '/',
    headers: [
      { key: 'Link', value: FRONT_PAGE_LINK },
      { key: 'Vary', value: 'Accept' }
    ]
  }
]

export const negotiationRewrites = () => ({
  beforeFiles: [
    {
      source: '/',
      has: MARKDOWN_REQUEST,
      destination: '/index.md'
    }
  ]
})
