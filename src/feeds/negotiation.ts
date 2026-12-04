import { FEED_PATH } from '../constants'
import { SLUG_SOURCE } from '../posts/postFile'
import { prefersMarkdown } from './accept'

const POST_SOURCE = `/:slug(${SLUG_SOURCE})`

// Slug-shaped top-level routes that are not posts.
const NON_POST_ROUTES = new Set([
  'opengraph-image',
  'admin'
])

const POST_PATH = new RegExp(`^/(${SLUG_SOURCE})$`)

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
  },
  {
    source: POST_SOURCE,
    headers: [{ key: 'Vary', value: 'Accept' }]
  }
]

export const markdownDestination = (
  pathname: string,
  accept: string | null
) => {
  if (!prefersMarkdown(accept)) return undefined
  if (pathname === '/') return '/index.md'
  const slug = POST_PATH.exec(pathname)?.[1]
  if (!slug || NON_POST_ROUTES.has(slug)) return undefined
  return `${pathname}/index.md`
}
