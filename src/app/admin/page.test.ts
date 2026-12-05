import { renderToStaticMarkup } from 'react-dom/server'
import {
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest'
import { guardAdminPage } from '@/admin/gate'
import { getPosts } from '@/posts/loader'
import type { PostMeta } from '@/posts/postFile'
import AdminPage, { metadata } from './page.dev'

vi.mock('@/admin/gate', () => ({
  guardAdminPage: vi.fn()
}))
vi.mock('@/posts/loader', () => ({
  getPosts: vi.fn()
}))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn() })
}))

const meta = (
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
  return renderToStaticMarkup(await AdminPage())
}

const items = (html: string) =>
  [...html.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/g)].map(
    ([, inner]) => inner
  )

beforeEach(() => {
  vi.mocked(getPosts).mockReset()
  vi.mocked(guardAdminPage).mockReset()
})

describe('admin index', () => {
  it('runs the gate before reading posts', async () => {
    vi.mocked(guardAdminPage).mockRejectedValue(
      new Error('NEXT_NOT_FOUND')
    )
    await expect(AdminPage()).rejects.toThrow(
      'NEXT_NOT_FOUND'
    )
    expect(getPosts).not.toHaveBeenCalled()
  })

  it('reads posts with drafts included', async () => {
    await render([])
    expect(getPosts).toHaveBeenCalledWith({
      includeDrafts: true
    })
  })

  it('lists posts in loader order, each title linking to its post', async () => {
    const html = await render([
      meta('newer'),
      meta('older')
    ])
    const [first, second] = items(html)
    expect(first).toMatch(
      /<a href="\/newer"[^>]*>Title newer<\/a>/
    )
    expect(second).toMatch(
      /<a href="\/older"[^>]*>Title older<\/a>/
    )
  })

  it('links each post to its editor', async () => {
    const html = await render([
      meta('newer'),
      meta('older')
    ])
    const [first, second] = items(html)
    expect(first).toMatch(
      /<a (?=[^>]*href="\/admin\/newer")(?=[^>]*aria-label="Edit Title newer")[^>]*>Edit<\/a>/
    )
    expect(second).toMatch(
      /<a (?=[^>]*href="\/admin\/older")(?=[^>]*aria-label="Edit Title older")[^>]*>Edit<\/a>/
    )
  })

  it('shows the date and marks drafts', async () => {
    const html = await render([
      meta('a', { draft: true }),
      meta('b', { date: '2026-01-02' })
    ])
    const [draft, published] = items(html)
    expect(draft).toContain('dateTime="2026-03-04"')
    expect(draft).toContain('Draft')
    expect(published).toContain('dateTime="2026-01-02"')
    expect(published).not.toContain('Draft')
  })

  it('has the New post form above the list', async () => {
    const html = await render([meta('a')])
    const button = html.indexOf('>New post</button>')
    expect(button).toBeGreaterThan(-1)
    expect(button).toBeLessThan(html.indexOf('<ol'))
  })

  it('shows an empty state without posts', async () => {
    const html = await render([])
    expect(html).toContain('No posts yet.')
    expect(html).not.toContain('<ol')
  })

  it('asks robots not to index it', () => {
    expect(metadata).toMatchObject({
      title: 'Admin',
      robots: { index: false, follow: false }
    })
  })
})
