import { notFound } from 'next/navigation'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest'
import { guardAdminPage } from '@/admin/gate'
import { getPost } from '@/posts/loader'
import type { PostMeta } from '@/posts/postFile'
import EditPage, { generateMetadata } from './page.dev'

vi.mock('@/admin/gate', () => ({
  guardAdminPage: vi.fn()
}))
vi.mock('@/posts/loader', () => ({
  getPost: vi.fn()
}))
vi.mock('next/navigation', () => ({
  notFound: vi.fn(() => {
    throw new Error('NEXT_NOT_FOUND')
  })
}))
vi.mock('@/admin/editor/PostEditor', () => ({
  PostEditor: (props: unknown) => JSON.stringify(props)
}))

const meta: PostMeta = {
  slug: 'hello',
  title: 'Hello',
  date: '2026-03-04',
  lang: 'en',
  draft: true
}
const doc = {
  type: 'doc',
  content: [{ type: 'paragraph' }]
}

const params = (slug: string) => ({
  params: Promise.resolve({ slug })
})

beforeEach(() => {
  vi.mocked(guardAdminPage).mockReset()
  vi.mocked(getPost).mockReset()
  vi.mocked(notFound).mockClear()
})

describe('admin post editor page', () => {
  it('runs the gate before reading the post', async () => {
    vi.mocked(guardAdminPage).mockRejectedValue(
      new Error('NEXT_NOT_FOUND')
    )
    await expect(EditPage(params('hello'))).rejects.toThrow(
      'NEXT_NOT_FOUND'
    )
    await expect(
      generateMetadata(params('hello'))
    ).rejects.toThrow('NEXT_NOT_FOUND')
    expect(getPost).not.toHaveBeenCalled()
  })

  it('calls notFound for an unknown slug', async () => {
    vi.mocked(getPost).mockResolvedValue(undefined)
    await expect(EditPage(params('nope'))).rejects.toThrow(
      'NEXT_NOT_FOUND'
    )
    expect(notFound).toHaveBeenCalled()
  })

  it('reads the post with drafts included and passes it to the editor', async () => {
    vi.mocked(getPost).mockResolvedValue({
      meta,
      markdown: '',
      doc
    })
    const html = renderToStaticMarkup(
      await EditPage(params('hello'))
    )
    expect(getPost).toHaveBeenCalledWith('hello', {
      includeDrafts: true
    })
    expect(
      JSON.parse(html.replaceAll('&quot;', '"'))
    ).toEqual({ slug: 'hello', meta, doc })
  })

  it('titles the page after the post and asks robots not to index it', async () => {
    vi.mocked(getPost).mockResolvedValue({
      meta,
      markdown: '',
      doc
    })
    expect(await generateMetadata(params('hello'))).toEqual(
      {
        title: 'Edit: Hello',
        robots: { index: false, follow: false }
      }
    )
  })
})
