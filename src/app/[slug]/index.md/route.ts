import { postMarkdown } from '@/feeds/postMarkdown'
import { getPost, getPostSlugs } from '@/posts/loader'

export const dynamicParams = false
export const dynamic = 'force-static'

export async function generateStaticParams() {
  return (await getPostSlugs()).map((slug) => ({ slug }))
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const post = await getPost((await params).slug)
  if (!post) return new Response('Not found', { status: 404 })
  return new Response(postMarkdown(post.meta, post.markdown), {
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8'
    }
  })
}
