import { renderToStaticMarkup } from 'react-dom/server'
import {
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest'
import { SITE_DESCRIPTION, SITE_NAME } from '@/constants'
import { getPosts } from '@/posts/loader'
import type { PostMeta } from '@/posts/postFile'
import Home, { metadata } from './page'

vi.mock('@/posts/loader', () => ({ getPosts: vi.fn() }))

const post = (
  slug: string,
  extra: Partial<PostMeta> = {}
): PostMeta => ({
  slug,
  title: `Title ${slug}`,
  date: '2026-03-04',
  lang: 'en',
  draft: false,
  ...extra
})

const render = async (posts: PostMeta[]) => {
  vi.mocked(getPosts).mockResolvedValue(posts)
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
  vi.mocked(getPosts).mockReset()
})

describe('front page', () => {
  it('shows the nameplate as the only h1', async () => {
    const page = await render([post('a')])
    expect(page.count(/<h1\b/g)).toBe(1)
    expect(page.html).toMatch(
      new RegExp(`<h1[^>]*>${SITE_NAME}</h1>`)
    )
    expect(page.html).toContain(SITE_DESCRIPTION)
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

  it('lists every post in order inside one ol, each with an h2 link', async () => {
    const page = await render([
      post('newest'),
      post('middle'),
      post('oldest')
    ])
    expect(page.count(/<ol\b/g)).toBe(1)
    expect(page.count(/<li\b/g)).toBe(3)
    const articles = page.articles()
    expect(articles).toHaveLength(3)
    articles.forEach((article, i) => {
      const slug = ['newest', 'middle', 'oldest'][i]
      expect(article).toMatch(
        new RegExp(
          `<h2[^>]*><a href="/${slug}"[^>]*>Title ${slug}</a></h2>`
        )
      )
      expect(article.match(/<a\b/g)).toHaveLength(1)
    })
  })

  it('puts each post language on its article', async () => {
    const page = await render([
      post('a'),
      post('b', { lang: 'sv' })
    ])
    const [lead, entry] = page.articles()
    expect(lead).toMatch(/^<article[^>]* lang="en"/)
    expect(entry).toMatch(/^<article[^>]* lang="sv"/)
  })

  it('renders the standfirst only when set', async () => {
    const page = await render([
      post('a', { standfirst: 'Lead standfirst' }),
      post('b')
    ])
    const [lead, entry] = page.articles()
    expect(lead).toMatch(/<p[^>]*>Lead standfirst<\/p>/)
    expect(entry).not.toContain('<p')
  })

  it('renders a dateline in the post language', async () => {
    const page = await render([
      post('a', { date: '2026-03-04', lang: 'sv' })
    ])
    expect(page.articles()[0]).toMatch(
      /<time[^>]* dateTime="2026-03-04"[^>]*>4 mars 2026<\/time>/
    )
  })

  it('loads the lead image eagerly with high priority and sized', async () => {
    const page = await render([
      post('a', {
        image: {
          src: '/images/a/lead.jpg',
          alt: 'Lead alt',
          caption: 'Not shown',
          width: 1600,
          height: 900
        }
      })
    ])
    const [lead] = page.articles()
    const img = lead.match(/<img\b[^>]*>/)?.[0]
    expect(img).toContain('src="/images/a/lead.jpg"')
    expect(img).toContain('alt="Lead alt"')
    expect(img).toContain('width="1600"')
    expect(img).toContain('height="900"')
    expect(img).toContain('fetchPriority="high"')
    expect(img).not.toContain('loading=')
    expect(lead).not.toContain('Not shown')
  })

  it('lazy-loads entry images, sized', async () => {
    const image = {
      src: '/images/b/thumb.jpg',
      alt: 'Thumb alt',
      width: 600,
      height: 800
    }
    const page = await render([
      post('a'),
      post('b', { image })
    ])
    const [lead, entry] = page.articles()
    expect(lead).not.toContain('<img')
    const img = entry.match(/<img\b[^>]*>/)?.[0]
    expect(img).toContain('src="/images/b/thumb.jpg"')
    expect(img).toContain('width="600"')
    expect(img).toContain('height="800"')
    expect(img).toContain('loading="lazy"')
    expect(img).not.toContain('fetchPriority')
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
