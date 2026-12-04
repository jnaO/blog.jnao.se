import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { formatPostDate } from '@/posts/date'
import { getPostSlugs } from '@/posts/loader'
import { renderPostBody } from '@/posts/render'
import { pageMetadata } from '../pageMetadata'
import { loadPost } from './loadPost'
import '@/styles/post.scss'

type Props = { params: Promise<{ slug: string }> }

const loadPostOr404 = async (slug: string) => {
  const post = await loadPost(slug)
  if (!post) notFound()
  return post
}

export const dynamicParams = false

export async function generateStaticParams() {
  return (await getPostSlugs()).map((slug) => ({ slug }))
}

export async function generateMetadata({
  params
}: Props): Promise<Metadata> {
  const { meta } = await loadPostOr404((await params).slug)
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
  const { meta, doc } = await loadPostOr404(
    (await params).slug
  )
  const { image } = meta
  return (
    <main>
      <article className="post" lang={meta.lang}>
        <header>
          <h1>{meta.title}</h1>
          {meta.standfirst && (
            <p className="standfirst">{meta.standfirst}</p>
          )}
          <time className="dateline" dateTime={meta.date}>
            {formatPostDate(meta.date, meta.lang)}
          </time>
        </header>
        {image && (
          <figure className="figure lead" data-size="wide">
            {/* biome-ignore lint/performance/noImgElement: same <img> markup as the Figure node's renderHTML in src/posts/nodes/figure.ts */}
            <img
              src={image.src}
              alt={image.alt}
              width={image.width}
              height={image.height}
              fetchPriority="high"
            />
            {image.caption && (
              <figcaption>{image.caption}</figcaption>
            )}
          </figure>
        )}
        <div className="post-body">
          {renderPostBody(doc)}
        </div>
      </article>
    </main>
  )
}
