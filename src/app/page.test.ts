import { renderToStaticMarkup } from 'react-dom/server'
import {
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest'
import { SITE_DESCRIPTION, SITE_NAME } from '@/constants'
import {
  getPostSummaries,
  type PostSummary
} from '@/posts/loader'
import type { PostMeta } from '@/posts/postFile'
import Home, { metadata } from './page'

vi.mock('@/posts/loader', () => ({
  getPostSummaries: vi.fn()
}))

const post = (
  slug: string,
  extra: Partial<PostMeta> = {},
  summary?: string
): PostSummary => ({
  meta: {
    slug,
    title: `Title ${slug}`,
    date: '2026-03-04',
    lang: 'en',
    draft: false,
    ...extra
  },
  summary
})

const render = async (posts: PostSummary[]) => {
  vi.mocked(getPostSummaries).mockResolvedValue(posts)
  const html = renderToStaticMarkup(await Home())
  return {
    html,
    articles: () =>
      [
        ...html.matchAll(
          /<article\b[^>]*>[\s\S]*?<\/article>/g
        )
      ].map(([match]) => match),
    count: (pattern: RegExp) =>
      [...html.matchAll(pattern)].length
  }
}

beforeEach(() => {
  vi.mocked(getPostSummaries).mockReset()
})

describe('front page', () => {
  it('has one h1, the site name, and no visible description', async () => {
    const page = await render([post('a')])
    expect(page.count(/<h1\b/g)).toBe(1)
    const h1 = page.html.match(/<h1\b[^>]*>(.*?)<\/h1>/)
    expect(h1?.[1]).toBe(SITE_NAME)
    expect(page.html).not.toContain(SITE_DESCRIPTION)
  })

  it('shows the empty state without posts', async () => {
    const page = await render([])
    expect(page.html).toContain(
      'No posts yet. Check back soon.'
    )
    expect(page.html).not.toContain('<ol')
    expect(page.articles()).toEqual([])
  })

  it('has no empty state with posts', async () => {
    const page = await render([post('a')])
    expect(page.html).not.toContain('No posts yet')
  })

  it('lists every post in order, each with one h2 link', async () => {
    const slugs = ['newest', 'middle', 'oldest']
    const page = await render(
      slugs.map((slug) => post(slug))
    )
    expect(page.count(/<ol\b/g)).toBe(1)
    expect(page.count(/<li\b/g)).toBe(3)
    const articles = page.articles()
    expect(articles).toHaveLength(3)
    articles.forEach((article, i) => {
      const heading = article.match(
        /<h2\b[^>]*><a href="([^"]*)"[^>]*>([^<]*)<\/a><\/h2>/
      )
      expect(heading?.slice(1)).toEqual([
        `/${slugs[i]}`,
        `Title ${slugs[i]}`
      ])
      expect(article.match(/<a\b/g)).toHaveLength(1)
    })
  })

  it('puts each post language on its article', async () => {
    const page = await render([
      post('a'),
      post('b', { lang: 'sv' })
    ])
    const [first, second] = page.articles()
    expect(first).toMatch(/^<article[^>]* lang="en"/)
    expect(second).toMatch(/^<article[^>]* lang="sv"/)
  })

  it('shows the title, then the date, then the summary', async () => {
    const page = await render([
      post(
        'a',
        { date: '2026-03-04', lang: 'sv' },
        'Sammanfattning.'
      )
    ])
    const [article] = page.articles()
    const order = ['<h2', '<time', 'Sammanfattning.'].map(
      (part) => article.indexOf(part)
    )
    expect(order.every((at) => at >= 0)).toBe(true)
    expect(order).toEqual([...order].sort((a, b) => a - b))
    expect(article).toContain('dateTime="2026-03-04"')
    expect(article).toContain('>4 mars 2026</time>')
    expect(article).toMatch(
      /<p\b[^>]*>Sammanfattning\.<\/p>/
    )
  })

  it('has no summary paragraph without a summary', async () => {
    const page = await render([post('a')])
    expect(page.articles()[0]).not.toContain('<p')
  })

  it('shows no images', async () => {
    const image = {
      src: '/images/a/lead.jpg',
      alt: 'Alt',
      width: 10,
      height: 10
    }
    const page = await render([
      post('a', { image }),
      post('b', { image })
    ])
    expect(page.html).not.toContain('<img')
    expect(page.html).not.toContain('/images/a/lead.jpg')
  })

  it('exports website metadata for /', () => {
    expect(metadata).toMatchObject({
      title: SITE_NAME,
      description: SITE_DESCRIPTION,
      alternates: { canonical: '/' },
      openGraph: { type: 'website', url: '/' }
    })
  })
})
