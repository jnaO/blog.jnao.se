import {
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest'
import { getPosts } from '@/posts/loader'
import type { PostMeta } from '@/posts/postFile'
import sitemap from './sitemap'

vi.mock('@/posts/loader', () => ({ getPosts: vi.fn() }))

const post = (slug: string, date: string): PostMeta => ({
  slug,
  title: slug,
  date,
  lang: 'en',
  draft: false
})

beforeEach(() => {
  vi.mocked(getPosts).mockReset()
})

describe('sitemap', () => {
  it('lists only the front page, without lastModified, when there are no posts', async () => {
    vi.mocked(getPosts).mockResolvedValue([])
    expect(await sitemap()).toStrictEqual([
      { url: 'https://blog.jnao.se/' }
    ])
  })

  it('lists the front page then each post, newest first, with dates', async () => {
    vi.mocked(getPosts).mockResolvedValue([
      post('newer', '2026-12-04'),
      post('older', '2026-01-02')
    ])
    expect(await sitemap()).toStrictEqual([
      {
        url: 'https://blog.jnao.se/',
        lastModified: '2026-12-04'
      },
      {
        url: 'https://blog.jnao.se/newer',
        lastModified: '2026-12-04'
      },
      {
        url: 'https://blog.jnao.se/older',
        lastModified: '2026-01-02'
      }
    ])
  })
})
