import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import { LightboxProvider } from '@/lightbox/LightboxProvider'
import { formatPostDate } from '@/posts/date'
import { getPost, getPostSlugs } from '@/posts/loader'
import { PostFigure } from '@/posts/PostFigure'
import { renderPostBody } from '@/posts/render'
import { pageMetadata } from '../pageMetadata'
import '@/styles/post.scss'

type Props = { params: Promise<{ slug: string }> }

const loadPost = cache(async (slug: string) => {
  const post = await getPost(slug)
  if (!post) notFound()
  return post
})

export const dynamicParams = false

export async function generateStaticParams() {
  return (await getPostSlugs()).map((slug) => ({ slug }))
}

export async function generateMetadata({
  params
}: Props): Promise<Metadata> {
  const { meta } = await loadPost((await params).slug)
  return pageMetadata({
    path: `/${meta.slug}`,
    title: meta.title,
    description: meta.standfirst,
    image: meta.image,
    type: 'article',
    publishedTime: meta.date
  })
}

export default async function PostPage({ params }: Props) {
  const { meta, doc } = await loadPost((await params).slug)
  const { image } = meta
  return (
    <main>
      <article className="post" lang={meta.lang}>
        <LightboxProvider>
          <header>
            <h1>{meta.title}</h1>
            {meta.standfirst && (
              <p className="standfirst">
                {meta.standfirst}
              </p>
            )}
            <time className="dateline" dateTime={meta.date}>
              {formatPostDate(meta.date, meta.lang)}
            </time>
          </header>
          {image && (
            <PostFigure
              lead
              src={image.src}
              alt={image.alt}
              width={image.width}
              height={image.height}
              fetchPriority="high"
              caption={image.caption}
            />
          )}
          <div className="post-body">
            {renderPostBody(doc)}
          </div>
        </LightboxProvider>
      </article>
    </main>
  )
}
