import Link from 'next/link'
import { SITE_DESCRIPTION, SITE_NAME } from '@/constants'
import { formatPostDate } from '@/posts/date'
import { getPosts } from '@/posts/loader'
import type { PostMeta } from '@/posts/postFile'
import styles from './page.module.scss'
import { pageMetadata } from './pageMetadata'

export const metadata = pageMetadata({
  path: '/',
  title: SITE_NAME,
  description: SITE_DESCRIPTION
})

function Story({
  meta,
  lead
}: {
  meta: PostMeta
  lead: boolean
}) {
  const { image } = meta
  const picture = image && (
    // biome-ignore lint/performance/noImgElement: plain <img> like the post page's lead image in src/app/[slug]/page.tsx
    <img
      className={styles.image}
      src={image.src}
      alt={image.alt}
      width={image.width}
      height={image.height}
      {...(lead
        ? { fetchPriority: 'high' as const }
        : { loading: 'lazy' as const })}
    />
  )
  return (
    <article
      className={lead ? styles.lead : styles.entry}
      lang={meta.lang}
    >
      {lead && picture}
      <div className={styles.text}>
        <h2 className={styles.headline}>
          <Link href={`/${meta.slug}`}>{meta.title}</Link>
        </h2>
        {meta.standfirst && (
          <p className={styles.standfirst}>
            {meta.standfirst}
          </p>
        )}
        <time
          className={styles.dateline}
          dateTime={meta.date}
        >
          {formatPostDate(meta.date, meta.lang)}
        </time>
      </div>
      {!lead && picture}
    </article>
  )
}

export default async function Home() {
  const posts = await getPosts()
  return (
    <main className={styles.front}>
      <header className={styles.nameplate}>
        <h1>{SITE_NAME}</h1>
        <p>{SITE_DESCRIPTION}</p>
      </header>
      {posts.length > 0 ? (
        <ol className={styles.index}>
          {posts.map((meta, i) => (
            <li key={meta.slug}>
              <Story meta={meta} lead={i === 0} />
            </li>
          ))}
        </ol>
      ) : (
        <p className={styles.empty}>
          No posts yet. Check back soon.
        </p>
      )}
    </main>
  )
}
