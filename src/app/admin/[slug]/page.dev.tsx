import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import { PostEditor } from '@/admin/editor/PostEditor'
import { guardAdminPage } from '@/admin/gate'
import { getPost } from '@/posts/loader'
import '@/styles/post.scss'

type Props = { params: Promise<{ slug: string }> }

const loadPost = cache(async (slug: string) => {
  await guardAdminPage()
  const post = await getPost(slug, { includeDrafts: true })
  if (!post) notFound()
  return post
})

export async function generateMetadata({
  params
}: Props): Promise<Metadata> {
  const { meta } = await loadPost((await params).slug)
  return {
    title: `Edit: ${meta.title}`,
    robots: { index: false, follow: false }
  }
}

export default async function EditPostPage({
  params
}: Props) {
  const { slug } = await params
  const { meta, doc } = await loadPost(slug)
  return <PostEditor slug={slug} meta={meta} doc={doc} />
}
